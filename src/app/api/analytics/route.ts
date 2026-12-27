import { prisma } from "@/lib/prisma";
import { handle, ok } from "@/lib/api-response";
import { requireUser } from "@/lib/auth/session";
import { getOverallUptime } from "@/lib/modules/uptime";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/analytics — cross-project analytics for the global Analytics page:
 * development velocity, deployment stats, and reliability aggregated per user.
 */
export async function GET() {
  return handle(async () => {
    const user = await requireUser();
    const uid = user.id;
    const now = Date.now();

    // Commits per week (last 8 weeks) across all repos.
    const eightWeeksAgo = new Date(now - 8 * 7 * 86400 * 1000);
    const commits = await prisma.commit.findMany({
      where: { repository: { project: { userId: uid } }, authorDate: { gte: eightWeeksAgo } },
      select: { authorDate: true },
    });
    const commitsByWeek = bucketByWeek(commits.map((c) => c.authorDate));

    const [issuesOpened, issuesClosed, deployments, incidents, projects] =
      await Promise.all([
        prisma.issue.count({ where: { project: { userId: uid }, status: "OPEN" } }),
        prisma.issue.count({
          where: { project: { userId: uid }, status: { in: ["RESOLVED", "CLOSED"] } },
        }),
        prisma.deployment.findMany({
          where: { userId: uid },
          select: { status: true, durationSec: true, startedAt: true },
        }),
        prisma.incident.findMany({
          where: { userId: uid },
          select: { durationSec: true, startedAt: true },
        }),
        prisma.project.findMany({
          where: { userId: uid },
          select: {
            name: true,
            _count: { select: { issues: true, incidents: true, deployments: true } },
          },
        }),
      ]);

    const deploySuccess = deployments.filter((d) => d.status === "SUCCESSFUL").length;
    const deployFailed = deployments.filter((d) => d.status === "FAILED").length;
    const durations = deployments.map((d) => d.durationSec).filter((n): n is number => n != null);
    const avgDeployDuration = durations.length
      ? Math.round(durations.reduce((a, b) => a + b, 0) / durations.length)
      : null;
    const totalDowntime = incidents.reduce((s, i) => s + (i.durationSec ?? 0), 0);
    const overallUptime = await getOverallUptime(uid, 24 * 30);

    return ok({
      development: {
        commitsByWeek,
        issuesOpened,
        issuesClosed,
        totalCommits8w: commits.length,
      },
      deployment: {
        total: deployments.length,
        successful: deploySuccess,
        failed: deployFailed,
        successRate: deployments.length ? (deploySuccess / deployments.length) * 100 : 0,
        avgDurationSec: avgDeployDuration,
      },
      reliability: {
        incidents: incidents.length,
        totalDowntimeSec: totalDowntime,
        uptime30d: overallUptime,
      },
      perProject: projects.map((p) => ({
        name: p.name,
        issues: p._count.issues,
        incidents: p._count.incidents,
        deployments: p._count.deployments,
      })),
    });
  });
}

function bucketByWeek(dates: Date[]): { week: string; count: number }[] {
  const buckets = new Map<string, number>();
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
  const start = new Date(date);
  start.setUTCDate(date.getUTCDate() - day);
  return `${start.getUTCMonth() + 1}/${start.getUTCDate()}`;
}
