import { prisma } from "@/lib/prisma";
import { handle, ok } from "@/lib/api-response";
import { requireUser } from "@/lib/auth/session";
import { tryGetOctokitForUser } from "@/lib/github/client";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/github/repos — list the connected account's repositories so the user
 * can pick which ones to link to projects or bulk-import (feature A1).
 *
 * Each repo carries an `imported` flag — true when its fullName is already
 * linked to one of the user's projects — so the import dialog can show it as
 * already added and avoid duplicates.
 */
export async function GET() {
  return handle(async () => {
    const user = await requireUser();
    const octokit = await tryGetOctokitForUser(user.id);
    if (!octokit) return ok({ connected: false, repos: [] });

    const { data } = await octokit.repos.listForAuthenticatedUser({
      per_page: 100,
      sort: "updated",
      affiliation: "owner,collaborator,organization_member",
    });

    // Which of these repos are already projects? One query, then a set lookup.
    const linked = await prisma.repository.findMany({
      where: { project: { userId: user.id } },
      select: { fullName: true },
    });
    const importedSet = new Set(linked.map((r) => r.fullName.toLowerCase()));

    const repos = data.map((r) => ({
      fullName: r.full_name,
      name: r.name,
      description: r.description,
      language: r.language,
      stars: r.stargazers_count,
      forks: r.forks_count,
      isPrivate: r.private,
      htmlUrl: r.html_url,
      updatedAt: r.updated_at,
      imported: importedSet.has(r.full_name.toLowerCase()),
    }));
    return ok({ connected: true, repos });
  });
}
