import { prisma } from "@/lib/prisma";
import { probe } from "./monitoring";
import type { Project, ServiceHealth, UserSettings } from "@prisma/client";

/**
 * ============================================================================
 * PROJECT LIVE-STATUS ENGINE  (feature B1)
 * ----------------------------------------------------------------------------
 * Answers the question "is this project actually live right now?" by probing
 * its public URL. This deliberately REUSES the service-monitoring `probe()`
 * helper (src/lib/modules/monitoring.ts) rather than re-implementing HTTP
 * checking — the same timeout/latency/classification logic that powers the
 * Services feature now also powers project-level live badges.
 *
 * Where a Service is a user-registered, incident-generating monitor, a
 * project's live status is a lightweight, zero-config read derived from the
 * URLs the user already typed into the project form (frontendUrl / backendUrl).
 * It does NOT open incidents — it is purely informational for the dashboard,
 * the projects list, and the deployments page.
 *
 * Classification (mirrors the service engine):
 *   reachable & fast  -> HEALTHY   (shown as "Live")
 *   reachable & slow  -> DEGRADED  (shown as "Slow")
 *   unreachable / 4xx+/5xx -> DOWN (shown as "Down")
 *   no URL to probe   -> UNKNOWN   (shown as "No URL")
 * ============================================================================
 */

const DEGRADED_LATENCY_MS = 1500;

/** The URL we treat as the project's "live" endpoint, or null if none set. */
export function projectLiveUrl(
  project: Pick<Project, "frontendUrl" | "backendUrl">,
): string | null {
  return project.frontendUrl || project.backendUrl || null;
}

/** True when the project has any URL we can probe for live status. */
export function isDeployable(
  project: Pick<Project, "frontendUrl" | "backendUrl">,
): boolean {
  return projectLiveUrl(project) != null;
}

/**
 * Probe a single project's live URL and persist the denormalized result on the
 * Project row. Returns the resulting health. Never throws — a project with no
 * URL simply resolves to UNKNOWN.
 */
export async function checkProjectLive(
  project: Pick<Project, "id" | "frontendUrl" | "backendUrl">,
  degradedLatencyMs = DEGRADED_LATENCY_MS,
): Promise<ServiceHealth> {
  const url = projectLiveUrl(project);
  if (!url) {
    await prisma.project.update({
      where: { id: project.id },
      data: { liveStatus: "UNKNOWN", liveCheckedAt: new Date(), liveResponseTimeMs: null },
    });
    return "UNKNOWN";
  }

  const result = await probe(url);

  let health: ServiceHealth;
  if (!result.success) {
    health = "DOWN";
  } else if (result.responseTimeMs != null && result.responseTimeMs > degradedLatencyMs) {
    health = "DEGRADED";
  } else {
    health = "HEALTHY";
  }

  await prisma.project.update({
    where: { id: project.id },
    data: {
      liveStatus: health,
      liveCheckedAt: new Date(),
      liveResponseTimeMs: result.responseTimeMs,
    },
  });

  return health;
}

/**
 * Batch entry point used by the cron endpoint. Probes the live URL of every
 * project that has one (optionally scoped to a single user). Runs in small
 * concurrent batches to stay friendly to the serverless runtime, exactly like
 * the service monitoring batch.
 */
export async function runAllProjectLiveChecks(options?: {
  userId?: string;
}): Promise<{ checked: number; live: number; down: number }> {
  const projects = await prisma.project.findMany({
    where: {
      ...(options?.userId ? { userId: options.userId } : {}),
      OR: [{ frontendUrl: { not: null } }, { backendUrl: { not: null } }],
    },
    select: { id: true, frontendUrl: true, backendUrl: true, userId: true },
  });

  if (projects.length === 0) return { checked: 0, live: 0, down: 0 };

  // Cache per-user degraded-latency threshold so classification matches the
  // user's own monitoring settings.
  const latencyCache = new Map<string, number>();
  async function latencyFor(userId: string) {
    if (latencyCache.has(userId)) return latencyCache.get(userId)!;
    const s = await prisma.userSettings.findUnique({
      where: { userId },
      select: { degradedLatencyMs: true },
    });
    const v = s?.degradedLatencyMs ?? DEGRADED_LATENCY_MS;
    latencyCache.set(userId, v);
    return v;
  }

  let live = 0;
  let down = 0;
  const CONCURRENCY = 5;
  for (let i = 0; i < projects.length; i += CONCURRENCY) {
    const batch = projects.slice(i, i + CONCURRENCY);
    const results = await Promise.all(
      batch.map(async (p) => checkProjectLive(p, await latencyFor(p.userId))),
    );
    for (const health of results) {
      if (health === "DOWN") down++;
      else if (health === "HEALTHY" || health === "DEGRADED") live++;
    }
  }

  return { checked: projects.length, live, down };
}

export type { UserSettings };
