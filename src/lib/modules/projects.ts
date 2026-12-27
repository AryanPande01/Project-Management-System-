import { prisma } from "@/lib/prisma";
import { HttpError } from "@/lib/api-response";
import { slugify } from "@/lib/utils";

/**
 * Project service helpers: ownership guards, slug generation, and the analytics
 * aggregation used by the analytics page and dashboard.
 */

/**
 * Fetch a project scoped to the user or throw 404. Accepts either the project
 * id (cuid) or its slug, so pretty `/projects/:slug` URLs resolve without an
 * extra lookup while internal calls can keep passing the id.
 */
export async function getOwnedProject(userId: string, idOrSlug: string) {
  const project = await prisma.project.findFirst({
    where: { userId, OR: [{ id: idOrSlug }, { slug: idOrSlug }] },
  });
  if (!project) throw new HttpError(404, "Project not found");
  return project;
}

/** Generate a unique slug for a user's project. */
export async function generateUniqueSlug(
  userId: string,
  name: string,
): Promise<string> {
  const base = slugify(name) || "project";
  let slug = base;
  let n = 1;
  // Loop until we find a free slug for this user.
  while (
    await prisma.project.findFirst({
      where: { userId, slug },
      select: { id: true },
    })
  ) {
    slug = `${base}-${n++}`;
  }
  return slug;
}

/** Per-project analytics used by the analytics page. */
export async function getProjectAnalytics(userId: string, projectId: string) {
  await getOwnedProject(userId, projectId);
  const repo = await prisma.repository.findUnique({ where: { projectId } });

  // Commits per week (last 8 weeks).
  const eightWeeksAgo = new Date(Date.now() - 8 * 7 * 86400 * 1000);
  const commits = repo
    ? await prisma.commit.findMany({
        where: { repositoryId: repo.id, authorDate: { gte: eightWeeksAgo } },
        select: { authorDate: true },
      })
    : [];
  const commitsByWeek = bucketByWeek(commits.map((c) => c.authorDate));

  const [issuesOpen, issuesClosed, features, deployments, incidents] =
    await Promise.all([
      prisma.issue.count({
        where: { projectId, status: { in: ["OPEN", "IN_PROGRESS", "BLOCKED"] } },
      }),
      prisma.issue.count({
        where: { projectId, status: { in: ["RESOLVED", "CLOSED"] } },
      }),
      prisma.feature.groupBy({
        by: ["status"],
        where: { projectId },
        _count: true,
      }),
      prisma.deployment.findMany({
        where: { projectId },
        select: { status: true, durationSec: true },
      }),
      prisma.incident.findMany({
        where: { projectId },
        select: { durationSec: true, status: true },
      }),
    ]);

  const deploySuccess = deployments.filter((d) => d.status === "SUCCESSFUL").length;
  const deployFailed = deployments.filter((d) => d.status === "FAILED").length;
  const avgDeployDuration =
    deployments.filter((d) => d.durationSec != null).length > 0
      ? Math.round(
          deployments.reduce((s, d) => s + (d.durationSec ?? 0), 0) /
            deployments.filter((d) => d.durationSec != null).length,
        )
      : null;
  const totalDowntime = incidents.reduce((s, i) => s + (i.durationSec ?? 0), 0);

  return {
    commitsByWeek,
    issues: { open: issuesOpen, closed: issuesClosed },
    features: features.map((f) => ({ status: f.status, count: f._count })),
    deployments: {
      total: deployments.length,
      successful: deploySuccess,
      failed: deployFailed,
      avgDurationSec: avgDeployDuration,
    },
    reliability: {
      incidents: incidents.length,
      totalDowntimeSec: totalDowntime,
    },
  };
}

function bucketByWeek(dates: Date[]): { week: string; count: number }[] {
  const buckets = new Map<string, number>();
  // Seed 8 weeks so the chart always has a full axis.
  for (let i = 7; i >= 0; i--) {
    const d = new Date(Date.now() - i * 7 * 86400 * 1000);
    buckets.set(weekKey(d), 0);
  }
  for (const d of dates) {
    const key = weekKey(d);
    if (buckets.has(key)) buckets.set(key, (buckets.get(key) ?? 0) + 1);
  }
  return Array.from(buckets.entries()).map(([week, count]) => ({ week, count }));
}

function weekKey(d: Date): string {
  const date = new Date(d);
  const day = date.getUTCDay();
  const diff = date.getUTCDate() - day; // start of week (Sunday)
  const start = new Date(date);
  start.setUTCDate(diff);
  return `${start.getUTCMonth() + 1}/${start.getUTCDate()}`;
}
