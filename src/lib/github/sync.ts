import { Octokit } from "@octokit/rest";
import { prisma } from "@/lib/prisma";
import { getOctokitForUser, parseRepoFullName } from "./client";
import { logActivity } from "@/lib/modules/activity";
import { createNotification } from "@/lib/modules/notifications";

/**
 * GitHub synchronization service.
 *
 * Fetches repository metadata, recent commits, and pull requests from the
 * GitHub REST API and caches them in the DB. Data is cached (not fetched on
 * every page load) to respect rate limits — sync happens on connect, on manual
 * "Sync now", and via webhooks. Matches the spec's "cache appropriate data".
 */

const COMMIT_LIMIT = 30;
const PR_LIMIT = 30;

/**
 * Connect a repository to a project and perform an initial sync.
 */
export async function connectRepository(
  userId: string,
  projectId: string,
  fullName: string,
) {
  const parsed = parseRepoFullName(fullName);
  if (!parsed) throw new Error("Invalid repository name. Use owner/repo.");

  const octokit = await getOctokitForUser(userId);
  const { data: repo } = await octokit.repos.get({
    owner: parsed.owner,
    repo: parsed.repo,
  });

  const repository = await prisma.repository.upsert({
    where: { projectId },
    create: {
      projectId,
      githubId: BigInt(repo.id),
      fullName: repo.full_name,
      name: repo.name,
      owner: repo.owner.login,
      description: repo.description ?? "",
      defaultBranch: repo.default_branch,
      htmlUrl: repo.html_url,
      language: repo.language,
      stars: repo.stargazers_count,
      forks: repo.forks_count,
      openIssues: repo.open_issues_count,
      watchers: repo.watchers_count,
      isPrivate: repo.private,
      githubCreatedAt: repo.created_at ? new Date(repo.created_at) : null,
      githubUpdatedAt: repo.updated_at ? new Date(repo.updated_at) : null,
      lastSyncedAt: new Date(),
    },
    update: {
      fullName: repo.full_name,
      description: repo.description ?? "",
      defaultBranch: repo.default_branch,
      language: repo.language,
      stars: repo.stargazers_count,
      forks: repo.forks_count,
      openIssues: repo.open_issues_count,
      watchers: repo.watchers_count,
      lastSyncedAt: new Date(),
    },
  });

  // Keep the project's repo URL in sync.
  await prisma.project.update({
    where: { id: projectId },
    data: { githubRepoUrl: repo.html_url },
  });

  await syncCommits(octokit, repository.id, parsed.owner, parsed.repo, repo.default_branch, userId, projectId);
  await syncPullRequests(octokit, repository.id, parsed.owner, parsed.repo);

  await logActivity({
    userId,
    projectId,
    type: "SYSTEM",
    title: `Connected repository ${repo.full_name}`,
    meta: { fullName: repo.full_name },
  });

  return repository;
}

/** Re-sync an already-connected repository. */
export async function syncRepository(userId: string, projectId: string) {
  const repository = await prisma.repository.findUnique({ where: { projectId } });
  if (!repository) throw new Error("No repository connected to this project.");
  return connectRepository(userId, projectId, repository.fullName);
}

/**
 * Manual "Sync all" (replaces an automatic background sync). Re-syncs every
 * repository linked to the user's projects, on demand only — so GitHub API usage
 * happens only when the user explicitly asks, keeping free-tier rate limits and
 * serverless time safe. Errors on one repo never abort the rest.
 */
export async function syncAllRepositories(
  userId: string,
): Promise<{ synced: number; failed: number }> {
  const repos = await prisma.repository.findMany({
    where: { project: { userId } },
    select: { projectId: true, fullName: true },
  });

  let synced = 0;
  let failed = 0;
  for (const r of repos) {
    try {
      await syncRepository(userId, r.projectId);
      synced++;
    } catch {
      failed++;
    }
  }
  return { synced, failed };
}

async function syncCommits(
  octokit: Octokit,
  repositoryId: string,
  owner: string,
  repo: string,
  branch: string,
  userId?: string,
  projectId?: string,
) {
  const { data: commits } = await octokit.repos.listCommits({
    owner,
    repo,
    sha: branch,
    per_page: COMMIT_LIMIT,
  });

  // Load the SHAs we already have in ONE query (not one per commit) so an import
  // doesn't make 30 extra round-trips to the database — this is what made the
  // first import slow. The set tells us which commits are brand-new.
  const existing = await prisma.commit.findMany({
    where: { repositoryId, sha: { in: commits.map((c) => c.sha) } },
    select: { sha: true },
  });
  const knownShas = new Set(existing.map((e) => e.sha));

  for (const c of commits) {
    const sha = c.sha;
    const fullMessage = c.commit.message;
    // Only act on commits we haven't stored before, so issue auto-close runs
    // exactly once per commit (and never re-closes an issue reopened later).
    const already = knownShas.has(sha);

    await prisma.commit.upsert({
      where: { repositoryId_sha: { repositoryId, sha } },
      create: {
        repositoryId,
        sha,
        shortSha: sha.slice(0, 7),
        message: fullMessage.split("\n")[0].slice(0, 300),
        authorName: c.commit.author?.name ?? c.author?.login ?? "unknown",
        authorDate: c.commit.author?.date
          ? new Date(c.commit.author.date)
          : new Date(),
        htmlUrl: c.html_url,
        branch,
      },
      update: {},
    });

    // G2 — commit → issue auto-linking. For brand-new commits only.
    if (!already && userId && projectId) {
      await linkCommitToIssues(userId, projectId, fullMessage, c.html_url, sha);
    }
  }
}

// Matches "fixes #12", "closed #3", "resolve #9", etc. (GitHub's own keywords).
const CLOSE_PATTERN =
  /\b(close[sd]?|fix(e[sd])?|resolve[sd]?)\b\s+#(\d+)/gi;
// Any bare "#12" reference (for linking without closing).
const REF_PATTERN = /(?:^|[^\w&])#(\d+)\b/g;

/**
 * Parse a commit message for issue references and act on them:
 *  - a closing keyword ("fixes #12") resolves the matching DevHub issue;
 *  - a bare reference ("#12") is logged to the activity feed as a link.
 * Matching is by `githubIssueNumber`, so it targets DevHub issues that were
 * pushed to / imported from GitHub. Safe no-op when nothing matches.
 */
async function linkCommitToIssues(
  userId: string,
  projectId: string,
  message: string,
  commitUrl: string,
  sha: string,
) {
  const closeNums = new Set<number>();
  for (const m of message.matchAll(CLOSE_PATTERN)) closeNums.add(Number(m[3]));

  const refNums = new Set<number>();
  for (const m of message.matchAll(REF_PATTERN)) refNums.add(Number(m[1]));

  const allNums = new Set<number>([...closeNums, ...refNums]);
  if (allNums.size === 0) return;

  const issues = await prisma.issue.findMany({
    where: { projectId, githubIssueNumber: { in: Array.from(allNums) } },
    select: { id: true, title: true, status: true, githubIssueNumber: true },
  });

  for (const issue of issues) {
    const num = issue.githubIssueNumber!;
    const shouldClose = closeNums.has(num);
    const isOpen = ["OPEN", "IN_PROGRESS", "BLOCKED"].includes(issue.status);

    if (shouldClose && isOpen) {
      await prisma.issue.update({
        where: { id: issue.id },
        data: { status: "RESOLVED" },
      });
      await logActivity({
        userId,
        projectId,
        type: "ISSUE",
        title: `Issue resolved by commit ${sha.slice(0, 7)}: ${issue.title}`,
        detail: message.split("\n")[0].slice(0, 200),
        meta: { issueId: issue.id, sha, commitUrl, autoClosed: true },
      });
      await createNotification({
        userId,
        type: "GITHUB",
        title: `Issue auto-resolved: ${issue.title}`,
        message: `Closed by commit ${sha.slice(0, 7)}.`,
        projectId,
        link: `/dashboard/projects`,
      });
    } else {
      // Referenced but not closed — record the linkage in the activity feed.
      await logActivity({
        userId,
        projectId,
        type: "COMMIT",
        title: `Commit ${sha.slice(0, 7)} references issue: ${issue.title}`,
        detail: message.split("\n")[0].slice(0, 200),
        meta: { issueId: issue.id, sha, commitUrl },
      });
    }
  }
}

async function syncPullRequests(
  octokit: Octokit,
  repositoryId: string,
  owner: string,
  repo: string,
) {
  const { data: prs } = await octokit.pulls.list({
    owner,
    repo,
    state: "all",
    per_page: PR_LIMIT,
    sort: "updated",
    direction: "desc",
  });

  for (const pr of prs) {
    await prisma.pullRequest.upsert({
      where: { repositoryId_number: { repositoryId, number: pr.number } },
      create: {
        repositoryId,
        number: pr.number,
        title: pr.title.slice(0, 300),
        state: pr.state,
        merged: Boolean(pr.merged_at),
        author: pr.user?.login ?? "unknown",
        htmlUrl: pr.html_url,
        headRef: pr.head?.ref,
        baseRef: pr.base?.ref,
        createdAt: new Date(pr.created_at),
        updatedAt: new Date(pr.updated_at),
        mergedAt: pr.merged_at ? new Date(pr.merged_at) : null,
        closedAt: pr.closed_at ? new Date(pr.closed_at) : null,
      },
      update: {
        title: pr.title.slice(0, 300),
        state: pr.state,
        merged: Boolean(pr.merged_at),
        updatedAt: new Date(pr.updated_at),
        mergedAt: pr.merged_at ? new Date(pr.merged_at) : null,
        closedAt: pr.closed_at ? new Date(pr.closed_at) : null,
      },
    });
  }
}

/**
 * Create a GitHub issue from a DevHub issue and link them (one-way sync).
 * Prevents duplicates by checking the stored githubIssueNumber first.
 */
export async function pushIssueToGithub(userId: string, issueId: string) {
  const issue = await prisma.issue.findFirst({
    where: { id: issueId, project: { userId } },
    include: { project: { include: { repository: true } } },
  });
  if (!issue) throw new Error("Issue not found");
  if (issue.githubIssueNumber) return issue; // already synced — no duplicate
  const repo = issue.project.repository;
  if (!repo) throw new Error("Connect a GitHub repository to sync issues.");

  const octokit = await getOctokitForUser(userId);
  const [owner, repoName] = repo.fullName.split("/");
  const { data: gh } = await octokit.issues.create({
    owner,
    repo: repoName,
    title: issue.title,
    body: issue.description || undefined,
    labels: issue.labels.length ? issue.labels : undefined,
  });

  const updated = await prisma.issue.update({
    where: { id: issue.id },
    data: {
      githubIssueNumber: gh.number,
      githubIssueUrl: gh.html_url,
      githubNodeId: gh.node_id,
      syncedAt: new Date(),
    },
  });

  await createNotification({
    userId,
    type: "GITHUB",
    title: "Issue synced to GitHub",
    message: `"${issue.title}" was created as GitHub issue #${gh.number}.`,
    projectId: issue.projectId,
    link: gh.html_url,
  });

  return updated;
}
