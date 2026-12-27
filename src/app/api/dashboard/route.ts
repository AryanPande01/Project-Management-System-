import { prisma } from "@/lib/prisma";
import { handle, ok } from "@/lib/api-response";
import { requireUser } from "@/lib/auth/session";
import { getOverallUptime } from "@/lib/modules/uptime";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/dashboard — the overview payload powering the main dashboard:
 * headline stat cards + recent activity, commits, deployments, incidents, and
 * upcoming features.
 *
 * PERFORMANCE: every query below is independent, so they ALL run in a single
 * Promise.all (one parallel batch) instead of a serial waterfall. On a hosted
 * Postgres like Neon each query is a network round-trip, so parallelizing turns
 * ~15 sequential round-trips into one — the single biggest latency win here.
 */
export async function GET() {
  return handle(async () => {
    const user = await requireUser();
    const uid = user.id;
    const weekAgo = new Date(Date.now() - 7 * 86400 * 1000);

    const [
      totalProjects,
      connectedRepos,
      services,
      activeIncidents,
      openIssues,
      recentDeployments,
      recentActivity,
      overallUptime,
      deployableProjects,
      recentCommitsRaw,
      commitsThisWeek,
      incidents,
      projectHealthRaw,
      upcomingFeatures,
      downProjects,
      criticalBugs,
    ] = await Promise.all([
      prisma.project.count({ where: { userId: uid } }),
      prisma.repository.count({ where: { project: { userId: uid } } }),
      prisma.service.findMany({ where: { userId: uid }, select: { currentHealth: true } }),
      prisma.incident.count({ where: { userId: uid, status: { not: "RESOLVED" } } }),
      prisma.issue.count({
        where: { project: { userId: uid }, status: { in: ["OPEN", "IN_PROGRESS", "BLOCKED"] } },
      }),
      prisma.deployment.findMany({
        where: { userId: uid },
        orderBy: { startedAt: "desc" },
        take: 5,
        include: { project: { select: { name: true, slug: true, color: true } } },
      }),
      prisma.activityEvent.findMany({
        where: { userId: uid },
        orderBy: { createdAt: "desc" },
        take: 12,
        include: { project: { select: { name: true, slug: true, color: true } } },
      }),
      getOverallUptime(uid, 24),
      // Projects that have a public URL to probe, with their last live result.
      prisma.project.findMany({
        where: {
          userId: uid,
          OR: [{ frontendUrl: { not: null } }, { backendUrl: { not: null } }],
        },
        select: { liveStatus: true },
      }),
      // Recent commits across all repos.
      prisma.commit.findMany({
        where: { repository: { project: { userId: uid } } },
        orderBy: { authorDate: "desc" },
        take: 8,
        include: {
          repository: { select: { fullName: true, project: { select: { name: true, slug: true } } } },
        },
      }),
      // Commits in the last 7 days (headline number).
      prisma.commit.count({
        where: { repository: { project: { userId: uid } }, authorDate: { gte: weekAgo } },
      }),
      // Active incidents detail.
      prisma.incident.findMany({
        where: { userId: uid, status: { not: "RESOLVED" } },
        orderBy: { startedAt: "desc" },
        take: 5,
        include: { service: { select: { name: true } }, project: { select: { name: true, slug: true } } },
      }),
      // Project health list.
      prisma.project.findMany({
        where: { userId: uid },
        select: {
          id: true, name: true, slug: true, status: true, color: true,
          services: { select: { currentHealth: true } },
          _count: { select: { issues: true } },
        },
        orderBy: { updatedAt: "desc" },
        take: 8,
      }),
      prisma.feature.findMany({
        where: { project: { userId: uid }, status: { in: ["PLANNED", "IN_PROGRESS"] } },
        orderBy: [{ priority: "desc" }],
        take: 6,
        include: { project: { select: { name: true, slug: true } } },
      }),
      // "Needs attention" inputs.
      prisma.project.findMany({
        where: { userId: uid, liveStatus: "DOWN" },
        select: { name: true, slug: true },
        take: 5,
      }),
      prisma.issue.findMany({
        where: {
          project: { userId: uid },
          type: "BUG",
          priority: { in: ["HIGH", "CRITICAL"] },
          status: { in: ["OPEN", "IN_PROGRESS", "BLOCKED"] },
        },
        orderBy: [{ priority: "desc" }, { createdAt: "asc" }],
        take: 5,
        include: { project: { select: { name: true, slug: true } } },
      }),
    ]);

    const healthyServices = services.filter((s) => s.currentHealth === "HEALTHY").length;
    const downServices = services.filter((s) => s.currentHealth === "DOWN").length;

    // Live rollup: a project counts as "live" when its last probe was HEALTHY or
    // DEGRADED (reachable). UNKNOWN (never checked yet) and DOWN do not count.
    const totalDeployable = deployableProjects.length;
    const liveProjects = deployableProjects.filter(
      (p) => p.liveStatus === "HEALTHY" || p.liveStatus === "DEGRADED",
    ).length;

    const needsAttention = [
      ...incidents.map((i) => ({
        kind: "incident" as const,
        severity: "danger" as const,
        title: i.title,
        detail: i.project?.name ?? "",
        link: `/dashboard/incidents/${i.id}`,
      })),
      ...downProjects.map((p) => ({
        kind: "down" as const,
        severity: "danger" as const,
        title: `${p.name} is down`,
        detail: "Live URL not responding",
        link: `/dashboard/projects/${p.slug}`,
      })),
      ...criticalBugs.map((b) => ({
        kind: "bug" as const,
        severity: b.priority === "CRITICAL" ? ("danger" as const) : ("warning" as const),
        title: b.title,
        detail: `${b.priority === "CRITICAL" ? "Critical" : "High"} bug · ${b.project.name}`,
        link: `/dashboard/projects/${b.project.slug}`,
      })),
    ].slice(0, 8);

    return ok({
      stats: {
        totalProjects,
        connectedRepos,
        healthyServices,
        totalServices: services.length,
        downServices,
        activeIncidents,
        openIssues,
        recentDeployments: recentDeployments.length,
        commitsThisWeek,
        overallUptime,
        liveProjects,
        totalDeployable,
      },
      recentActivity,
      recentCommits: recentCommitsRaw.map((c) => ({
        shortSha: c.shortSha,
        message: c.message,
        author: c.authorName,
        date: c.authorDate,
        htmlUrl: c.htmlUrl,
        repo: c.repository.fullName,
        project: c.repository.project.name,
        projectSlug: c.repository.project.slug,
      })),
      recentDeployments,
      activeIncidents: incidents,
      projectHealth: projectHealthRaw.map((p) => {
        const healths = p.services.map((s) => s.currentHealth);
        const headline = healths.includes("DOWN")
          ? "DOWN"
          : healths.includes("DEGRADED")
            ? "DEGRADED"
            : healths.length
              ? "HEALTHY"
              : "UNKNOWN";
        return {
          id: p.id, name: p.name, slug: p.slug, status: p.status, color: p.color,
          health: headline, openIssues: p._count.issues,
        };
      }),
      upcomingFeatures,
      needsAttention,
    });
  });
}
