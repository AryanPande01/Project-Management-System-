import { prisma } from "@/lib/prisma";
import { getOctokitForUser, parseRepoFullName } from "./client";
import { connectRepository } from "./sync";
import { generateUniqueSlug } from "@/lib/modules/projects";
import { logActivity } from "@/lib/modules/activity";
import type { ProjectStatus } from "@prisma/client";

/**
 * ============================================================================
 * GITHUB → PROJECTS IMPORT  (features A1 + A2)
 * ----------------------------------------------------------------------------
 * Turns selected GitHub repositories into DevHub projects in one action, then
 * immediately links and syncs each repo (commits + PRs) by reusing the existing
 * `connectRepository()` pipeline. This removes the manual "create a project,
 * then paste its repo URL, then sync" loop a developer would otherwise repeat
 * per repo.
 *
 * Design decisions:
 *  - IDEMPOTENT / de-duplicated: a repo whose fullName is already linked to one
 *    of the user's projects is skipped, never duplicated. Safe to re-run.
 *  - DERIVES sensible project fields from repo metadata (language -> techStack,
 *    homepage -> frontendUrl + DEPLOYED status) so imported projects are useful
 *    immediately and — because frontendUrl is set — get a live status on the
 *    next monitoring pass with zero extra configuration (feeds feature B1).
 *  - REUSES connectRepository() for the actual GitHub fetch + cache, so there is
 *    exactly one code path that writes Repository/Commit/PullRequest rows.
 * ============================================================================
 */

const COLORS = [
  "#6366f1", "#8b5cf6", "#ec4899", "#ef4444",
  "#f59e0b", "#10b981", "#06b6d4", "#3b82f6",
];

export interface ImportResultItem {
  fullName: string;
  status: "created" | "skipped" | "failed";
  projectSlug?: string;
  reason?: string;
}

/**
 * Import a set of "owner/repo" repositories as projects for the user.
 * Returns a per-repo result so the UI can report exactly what happened.
 */
export async function importReposAsProjects(
  userId: string,
  fullNames: string[],
): Promise<{ created: number; skipped: number; failed: number; items: ImportResultItem[] }> {
  const octokit = await getOctokitForUser(userId);

  // Pre-load every repo fullName already linked to this user's projects so we
  // can skip duplicates without a query per repo.
  const existing = await prisma.repository.findMany({
    where: { project: { userId } },
    select: { fullName: true },
  });
  const alreadyLinked = new Set(existing.map((r) => r.fullName.toLowerCase()));

  const items: ImportResultItem[] = [];
  let created = 0;
  let skipped = 0;
  let failed = 0;

  // Sequential: keeps GitHub API usage gentle and ordering deterministic.
  for (let i = 0; i < fullNames.length; i++) {
    const fullName = fullNames[i];
    const parsed = parseRepoFullName(fullName);
    if (!parsed) {
      failed++;
      items.push({ fullName, status: "failed", reason: "Invalid owner/repo" });
      continue;
    }

    const key = `${parsed.owner}/${parsed.repo}`.toLowerCase();
    if (alreadyLinked.has(key)) {
      skipped++;
      items.push({ fullName, status: "skipped", reason: "Already imported" });
      continue;
    }

    try {
      // Fetch repo metadata to derive project fields.
      const { data: repo } = await octokit.repos.get({
        owner: parsed.owner,
        repo: parsed.repo,
      });

      // G5 — full tech-stack detection: GitHub's languages API returns every
      // language with its byte count, not just the single primary one. We take
      // the languages ordered by prevalence (capped) so the project's tech stack
      // reflects the real codebase. Falls back to the primary language if the
      // languages call fails for any reason.
      let techStack: string[] = repo.language ? [repo.language] : [];
      try {
        const { data: langs } = await octokit.repos.listLanguages({
          owner: parsed.owner,
          repo: parsed.repo,
        });
        const ranked = Object.entries(langs)
          .sort((a, b) => b[1] - a[1])
          .map(([name]) => name)
          .slice(0, 8);
        if (ranked.length) techStack = ranked;
      } catch {
        /* keep the primary-language fallback */
      }
      const homepage = repo.homepage && repo.homepage.trim() ? repo.homepage.trim() : null;
      const status: ProjectStatus = homepage ? "DEPLOYED" : "DEVELOPMENT";
      const slug = await generateUniqueSlug(userId, repo.name);

      const project = await prisma.project.create({
        data: {
          userId,
          name: repo.name,
          slug,
          description: repo.description ?? "",
          status,
          techStack,
          color: COLORS[i % COLORS.length],
          githubRepoUrl: repo.html_url,
          // A homepage set on the repo becomes the project's frontend URL, which
          // means the live-status engine (B1) can probe it immediately.
          frontendUrl: homepage,
        },
      });

      // Reuse the canonical connect+sync pipeline: links the Repository row and
      // pulls commits + pull requests into the cache.
      await connectRepository(userId, project.id, key);

      await logActivity({
        userId,
        projectId: project.id,
        type: "SYSTEM",
        title: `Imported ${repo.full_name} from GitHub`,
        meta: { fullName: repo.full_name, imported: true },
      });

      // Remember within this run so a duplicate selection can't double-create.
      alreadyLinked.add(key);
      created++;
      items.push({ fullName, status: "created", projectSlug: project.slug });
    } catch (err) {
      failed++;
      const reason =
        err instanceof Error ? err.message.slice(0, 160) : "Import failed";
      items.push({ fullName, status: "failed", reason });
    }
  }

  return { created, skipped, failed, items };
}
