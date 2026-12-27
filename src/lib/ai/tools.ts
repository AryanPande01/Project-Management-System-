import { prisma } from "@/lib/prisma";
import { getServiceUptime } from "@/lib/modules/uptime";

/**
 * AI CONTEXT TOOLS
 * ----------------------------------------------------------------------------
 * Controlled, read-only functions that expose *structured* project data to the
 * assistant. This is the key safety design from the spec: we never dump the
 * whole database into the LLM. Instead the assistant is given the output of
 * these scoped tools, all filtered by userId so a user can only ever see their
 * own data. Each returns compact JSON-friendly objects.
 */

async function assertOwnership(userId: string, projectId: string) {
  const project = await prisma.project.findFirst({
    where: { id: projectId, userId },
    select: { id: true },
  });
  if (!project) throw new Error("Project not found");
}

export async function get_project(userId: string, projectId: string) {
  await assertOwnership(userId, projectId);
  const p = await prisma.project.findUnique({
    where: { id: projectId },
    include: {
      repository: true,
      _count: { select: { features: true, issues: true, services: true } },
    },
  });
  if (!p) return null;
  return {
    name: p.name,
    description: p.description,
    status: p.status,
    techStack: p.techStack,
    frontendUrl: p.frontendUrl,
    backendUrl: p.backendUrl,
    githubRepoUrl: p.githubRepoUrl,
    repository: p.repository
      ? {
          fullName: p.repository.fullName,
          language: p.repository.language,
          stars: p.repository.stars,
          openIssues: p.repository.openIssues,
        }
      : null,
    counts: p._count,
    updatedAt: p.updatedAt,
  };
}

export async function get_recent_commits(userId: string, projectId: string, limit = 10) {
  await assertOwnership(userId, projectId);
  const repo = await prisma.repository.findUnique({ where: { projectId } });
  if (!repo) return [];
  const commits = await prisma.commit.findMany({
    where: { repositoryId: repo.id },
    orderBy: { authorDate: "desc" },
    take: limit,
  });
  return commits.map((c) => ({
    shortSha: c.shortSha,
    message: c.message,
    author: c.authorName,
    date: c.authorDate,
  }));
}

export async function get_open_issues(userId: string, projectId: string) {
  await assertOwnership(userId, projectId);
  const issues = await prisma.issue.findMany({
    where: { projectId, status: { in: ["OPEN", "IN_PROGRESS", "BLOCKED"] } },
    orderBy: [{ priority: "desc" }, { createdAt: "desc" }],
    take: 30,
  });
  return issues.map((i) => ({
    title: i.title,
    type: i.type,
    priority: i.priority,
    status: i.status,
    assignee: i.assignee,
  }));
}

export async function get_features(userId: string, projectId: string) {
  await assertOwnership(userId, projectId);
  const features = await prisma.feature.findMany({
    where: { projectId },
    orderBy: [{ status: "asc" }, { priority: "desc" }],
  });
  return features.map((f) => ({
    title: f.title,
    status: f.status,
    priority: f.priority,
  }));
}

export async function get_deployments(userId: string, projectId: string, limit = 10) {
  await assertOwnership(userId, projectId);
  const deployments = await prisma.deployment.findMany({
    where: { projectId },
    orderBy: { startedAt: "desc" },
    take: limit,
  });
  return deployments.map((d) => ({
    serviceName: d.serviceName,
    status: d.status,
    environment: d.environment,
    commitSha: d.commitSha,
    startedAt: d.startedAt,
    durationSec: d.durationSec,
  }));
}

export async function get_service_status(userId: string, projectId: string) {
  await assertOwnership(userId, projectId);
  const services = await prisma.service.findMany({ where: { projectId } });
  const withUptime = await Promise.all(
    services.map(async (s) => {
      const { windows } = await getServiceUptime(s.id);
      return {
        name: s.name,
        type: s.type,
        health: s.currentHealth,
        url: s.url,
        lastResponseMs: s.lastResponseTimeMs,
        uptime24h: windows[0]?.uptimePercent ?? 100,
      };
    }),
  );
  return withUptime;
}

export async function get_incidents(userId: string, projectId: string, limit = 10) {
  await assertOwnership(userId, projectId);
  const incidents = await prisma.incident.findMany({
    where: { projectId },
    orderBy: { startedAt: "desc" },
    take: limit,
    include: { service: { select: { name: true } }, events: { orderBy: { createdAt: "asc" } } },
  });
  return incidents.map((i) => ({
    title: i.title,
    service: i.service.name,
    status: i.status,
    severity: i.severity,
    startedAt: i.startedAt,
    resolvedAt: i.resolvedAt,
    durationSec: i.durationSec,
    timeline: i.events.map((e) => ({ at: e.createdAt, message: e.message })),
  }));
}

export async function get_roadmap(userId: string, projectId: string) {
  await assertOwnership(userId, projectId);
  const milestones = await prisma.milestone.findMany({
    where: { projectId },
    orderBy: { order: "asc" },
    include: { features: true, issues: true },
  });
  return milestones.map((m) => ({
    title: m.title,
    status: m.status,
    features: m.features.map((f) => ({ title: f.title, status: f.status })),
    issues: m.issues.map((i) => ({ title: i.title, status: i.status })),
  }));
}

/** Aggregate snapshot for a single incident (used by AI incident analysis). */
export async function get_incident_context(userId: string, incidentId: string) {
  const incident = await prisma.incident.findFirst({
    where: { id: incidentId, userId },
    include: {
      service: true,
      project: true,
      events: { orderBy: { createdAt: "asc" } },
    },
  });
  if (!incident) return null;

  const recentCommits = await get_recent_commits(userId, incident.projectId, 5);
  const recentDeployments = await get_deployments(userId, incident.projectId, 5);
  const recentChecks = await prisma.healthCheck.findMany({
    where: { serviceId: incident.serviceId },
    orderBy: { checkedAt: "desc" },
    take: 15,
    select: { checkedAt: true, success: true, statusCode: true, error: true, responseTimeMs: true },
  });

  return {
    incident: {
      title: incident.title,
      status: incident.status,
      severity: incident.severity,
      startedAt: incident.startedAt,
      resolvedAt: incident.resolvedAt,
      service: incident.service.name,
      serviceType: incident.service.type,
      lastSuccessfulCheckAt: incident.lastSuccessfulCheckAt,
    },
    recentCommits,
    recentDeployments,
    recentHealthChecks: recentChecks,
    project: { name: incident.project.name, techStack: incident.project.techStack },
  };
}

/**
 * List the user's projects (id + name + status + stack). Used by the agentic
 * assistant to discover which project a free-text question refers to, and to
 * resolve a project *name* to its id before calling the scoped tools above.
 */
export async function list_projects(userId: string) {
  const projects = await prisma.project.findMany({
    where: { userId },
    select: { id: true, name: true, status: true, techStack: true, updatedAt: true },
    orderBy: { updatedAt: "desc" },
  });
  return projects.map((p) => ({
    id: p.id,
    name: p.name,
    status: p.status,
    techStack: p.techStack,
  }));
}

/**
 * Resolve a user-supplied project reference (id or name) to a project id the
 * user owns. Tries exact id, then case-insensitive exact name, then a
 * case-insensitive partial name match. Returns null if nothing matches.
 */
export async function resolveProjectId(
  userId: string,
  nameOrId: string,
): Promise<string | null> {
  const needle = nameOrId.trim();
  if (!needle) return null;

  const byId = await prisma.project.findFirst({
    where: { id: needle, userId },
    select: { id: true },
  });
  if (byId) return byId.id;

  const byExactName = await prisma.project.findFirst({
    where: { userId, name: { equals: needle, mode: "insensitive" } },
    select: { id: true },
  });
  if (byExactName) return byExactName.id;

  const byPartial = await prisma.project.findFirst({
    where: { userId, name: { contains: needle, mode: "insensitive" } },
    select: { id: true },
    orderBy: { updatedAt: "desc" },
  });
  return byPartial?.id ?? null;
}

/** Cross-project overview snapshot for the global assistant. */
export async function get_cross_project_overview(userId: string) {
  const projects = await prisma.project.findMany({
    where: { userId },
    include: {
      services: { select: { currentHealth: true } },
      _count: { select: { issues: true, incidents: true } },
    },
  });

  const weekAgo = new Date(Date.now() - 7 * 86400 * 1000);
  const summaries = await Promise.all(
    projects.map(async (p) => {
      const repo = await prisma.repository.findUnique({ where: { projectId: p.id } });
      const commitsThisWeek = repo
        ? await prisma.commit.count({
            where: { repositoryId: repo.id, authorDate: { gte: weekAgo } },
          })
        : 0;
      const openIssues = await prisma.issue.count({
        where: { projectId: p.id, status: { in: ["OPEN", "IN_PROGRESS", "BLOCKED"] } },
      });
      const activeIncidents = await prisma.incident.count({
        where: { projectId: p.id, status: { not: "RESOLVED" } },
      });
      const down = p.services.filter((s) => s.currentHealth === "DOWN").length;
      return {
        name: p.name,
        status: p.status,
        commitsThisWeek,
        openIssues,
        activeIncidents,
        servicesDown: down,
        totalServices: p.services.length,
      };
    }),
  );
  return summaries;
}
