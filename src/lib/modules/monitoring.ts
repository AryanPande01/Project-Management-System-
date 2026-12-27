import { prisma } from "@/lib/prisma";
import { createNotification } from "./notifications";
import { logActivity } from "./activity";
import { assertPublicUrl, SsrfError } from "@/lib/security/ssrf";
import type { Service, UserSettings, ServiceHealth } from "@prisma/client";

/**
 * ============================================================================
 * MONITORING ENGINE
 * ----------------------------------------------------------------------------
 * The core reliability feature of DevHub. For each enabled service it:
 *   1. Performs an HTTP health check (with timeout + latency measurement).
 *   2. Persists a HealthCheck row (the raw time-series data).
 *   3. Updates the service's denormalized state (health, failure/success runs).
 *   4. Applies configurable thresholds to open or resolve incidents.
 *   5. Emits notifications + activity events on state transitions.
 *
 * Health classification:
 *   - reachable & fast          -> HEALTHY
 *   - reachable & slow          -> DEGRADED  (counts as "up", no incident)
 *   - unreachable / bad status  -> DOWN      (increments failure run)
 *
 * Incident lifecycle (thresholds are per-user configurable):
 *   consecutiveFailures  >= failureThreshold  -> open incident (if none open)
 *   consecutiveSuccesses >= recoveryThreshold -> resolve open incident
 *
 * This deliberately avoids creating a new incident per failed request, matching
 * the product spec ("Do not create a new incident for every failed request").
 * ============================================================================
 */

const DEFAULT_TIMEOUT_MS = 10_000;
const MAX_REDIRECTS = 4;

export interface HealthProbeResult {
  success: boolean;
  statusCode: number | null;
  responseTimeMs: number | null;
  error: string | null;
}

/** Perform a single HTTP probe. Never throws — failures are captured. */
export async function probe(
  url: string,
  timeoutMs = DEFAULT_TIMEOUT_MS,
): Promise<HealthProbeResult> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const start = Date.now();
  try {
    // Follow redirects manually and re-validate every hop against SSRF, so a
    // public URL can't 302 into the internal network.
    let current = url;
    for (let hop = 0; ; hop++) {
      await assertPublicUrl(current);
      const res = await fetch(current, {
        method: "GET",
        signal: controller.signal,
        redirect: "manual",
        headers: { "User-Agent": "DevHub-Monitor/1.0" },
        cache: "no-store",
      });

      const location = res.headers.get("location");
      if (res.status >= 300 && res.status < 400 && location && hop < MAX_REDIRECTS) {
        current = new URL(location, current).toString();
        continue;
      }

      const responseTimeMs = Date.now() - start;
      // 2xx and 3xx are considered "up". 4xx/5xx are failures.
      const success = res.status >= 200 && res.status < 400;
      return {
        success,
        statusCode: res.status,
        responseTimeMs,
        error: success ? null : `HTTP ${res.status}`,
      };
    }
  } catch (err) {
    const responseTimeMs = Date.now() - start;
    if (err instanceof SsrfError) {
      return { success: false, statusCode: null, responseTimeMs, error: `Blocked target (${err.message})` };
    }
    const isAbort = err instanceof Error && err.name === "AbortError";
    return {
      success: false,
      statusCode: null,
      responseTimeMs,
      error: isAbort ? `Timeout after ${timeoutMs}ms` : errorMessage(err),
    };
  } finally {
    clearTimeout(timer);
  }
}

function errorMessage(err: unknown): string {
  if (err instanceof Error) {
    // Normalize common fetch/DNS errors to something human-friendly.
    if (err.message.includes("ENOTFOUND")) return "DNS lookup failed";
    if (err.message.includes("ECONNREFUSED")) return "Connection refused";
    if (err.message.includes("certificate")) return "TLS certificate error";
    return err.message.slice(0, 200);
  }
  return "Unknown error";
}

/**
 * Run a health check for a single service and apply all state transitions.
 * Returns the resulting service health for convenience.
 */
export async function checkService(
  service: Service,
  settings: Pick<
    UserSettings,
    "failureThreshold" | "recoveryThreshold" | "degradedLatencyMs"
  >,
): Promise<{ health: ServiceHealth; result: HealthProbeResult }> {
  const targetUrl = service.healthCheckUrl || service.url;
  const result = await probe(targetUrl);

  // Record the raw check.
  await prisma.healthCheck.create({
    data: {
      serviceId: service.id,
      success: result.success,
      statusCode: result.statusCode,
      responseTimeMs: result.responseTimeMs,
      error: result.error,
    },
  });

  // Classify health.
  let health: ServiceHealth;
  if (!result.success) {
    health = "DOWN";
  } else if (
    result.responseTimeMs != null &&
    result.responseTimeMs > settings.degradedLatencyMs
  ) {
    health = "DEGRADED";
  } else {
    health = "HEALTHY";
  }

  // Update run counters. Only DOWN breaks the "up" streak.
  const isUp = health !== "DOWN";
  const consecutiveFailures = isUp ? 0 : service.consecutiveFailures + 1;
  const consecutiveSuccesses = isUp ? service.consecutiveSuccesses + 1 : 0;

  await prisma.service.update({
    where: { id: service.id },
    data: {
      currentHealth: health,
      lastCheckedAt: new Date(),
      lastResponseTimeMs: result.responseTimeMs,
      consecutiveFailures,
      consecutiveSuccesses,
    },
  });

  // Apply incident thresholds.
  if (!isUp && consecutiveFailures >= settings.failureThreshold) {
    await maybeOpenIncident(service, result);
  } else if (isUp && consecutiveSuccesses >= settings.recoveryThreshold) {
    await maybeResolveIncident(service);
  } else if (!isUp) {
    // Failing but below threshold — append a warning event to any open incident.
    await appendFailureEventToOpenIncident(service, result);
  }

  return { health, result };
}

/** Open a new incident if the service has no active (unresolved) incident. */
async function maybeOpenIncident(service: Service, result: HealthProbeResult) {
  const existing = await prisma.incident.findFirst({
    where: { serviceId: service.id, status: { not: "RESOLVED" } },
  });
  if (existing) return;

  const lastSuccess = await prisma.healthCheck.findFirst({
    where: { serviceId: service.id, success: true },
    orderBy: { checkedAt: "desc" },
    select: { checkedAt: true },
  });

  const incident = await prisma.incident.create({
    data: {
      userId: service.userId,
      serviceId: service.id,
      projectId: service.projectId,
      title: `${service.name} is down`,
      status: "INVESTIGATING",
      severity: service.type === "BACKEND" ? "CRITICAL" : "MAJOR",
      startedAt: new Date(),
      lastSuccessfulCheckAt: lastSuccess?.checkedAt ?? null,
      events: {
        create: [
          {
            status: "INVESTIGATING",
            message: `Incident opened after ${service.consecutiveFailures + 1} consecutive failed checks (${result.error ?? "no response"}).`,
          },
        ],
      },
    },
  });

  await createNotification({
    userId: service.userId,
    type: "INCIDENT",
    title: `${service.name} is down`,
    message: `${service.name} failed health checks and an incident was opened.`,
    projectId: service.projectId,
    link: `/dashboard/incidents/${incident.id}`,
  });

  await logActivity({
    userId: service.userId,
    projectId: service.projectId,
    type: "INCIDENT",
    title: `Incident opened: ${service.name} went down`,
    detail: result.error ?? undefined,
    meta: { incidentId: incident.id, serviceId: service.id },
  });
}

/** Resolve the active incident for a service once it has recovered. */
async function maybeResolveIncident(service: Service) {
  const incident = await prisma.incident.findFirst({
    where: { serviceId: service.id, status: { not: "RESOLVED" } },
    orderBy: { startedAt: "desc" },
  });
  if (!incident) return;

  const resolvedAt = new Date();
  const durationSec = Math.max(
    0,
    Math.round((resolvedAt.getTime() - incident.startedAt.getTime()) / 1000),
  );

  await prisma.incident.update({
    where: { id: incident.id },
    data: {
      status: "RESOLVED",
      resolvedAt,
      durationSec,
      events: {
        create: [
          {
            status: "RESOLVED",
            message: `Service recovered after ${service.consecutiveSuccesses} successful checks. Incident resolved (duration ${Math.round(durationSec / 60)}m).`,
          },
        ],
      },
    },
  });

  await createNotification({
    userId: service.userId,
    type: "INCIDENT",
    title: `${service.name} recovered`,
    message: `${service.name} is healthy again. Incident resolved.`,
    projectId: service.projectId,
    link: `/dashboard/incidents/${incident.id}`,
  });

  await logActivity({
    userId: service.userId,
    projectId: service.projectId,
    type: "INCIDENT",
    title: `Incident resolved: ${service.name} recovered`,
    meta: { incidentId: incident.id, serviceId: service.id, durationSec },
  });
}

/** Append a timeline event to an open incident for an ongoing failure. */
async function appendFailureEventToOpenIncident(
  service: Service,
  result: HealthProbeResult,
) {
  const incident = await prisma.incident.findFirst({
    where: { serviceId: service.id, status: { not: "RESOLVED" } },
    select: { id: true },
  });
  if (!incident) return;
  await prisma.incidentEvent.create({
    data: {
      incidentId: incident.id,
      message: `Health check failed (${result.error ?? "no response"}).`,
    },
  });
}

/**
 * Batch entry point used by the cron endpoint and the manual "Run checks now"
 * button. Loads all enabled services, groups per-user settings, and checks each
 * service sequentially in small concurrent batches to avoid overwhelming the
 * serverless runtime.
 */
export async function runAllHealthChecks(options?: {
  userId?: string;
}): Promise<{ checked: number; healthy: number; down: number }> {
  const services = await prisma.service.findMany({
    where: {
      enabled: true,
      ...(options?.userId ? { userId: options.userId } : {}),
    },
  });

  if (services.length === 0) return { checked: 0, healthy: 0, down: 0 };

  // Cache settings per user to avoid N queries.
  const settingsCache = new Map<
    string,
    Pick<UserSettings, "failureThreshold" | "recoveryThreshold" | "degradedLatencyMs">
  >();

  async function settingsFor(userId: string) {
    if (settingsCache.has(userId)) return settingsCache.get(userId)!;
    const s = await prisma.userSettings.findUnique({ where: { userId } });
    const resolved = {
      failureThreshold: s?.failureThreshold ?? 3,
      recoveryThreshold: s?.recoveryThreshold ?? 2,
      degradedLatencyMs: s?.degradedLatencyMs ?? 1500,
    };
    settingsCache.set(userId, resolved);
    return resolved;
  }

  let healthy = 0;
  let down = 0;
  const CONCURRENCY = 5;
  for (let i = 0; i < services.length; i += CONCURRENCY) {
    const batch = services.slice(i, i + CONCURRENCY);
    const results = await Promise.all(
      batch.map(async (service) => {
        const settings = await settingsFor(service.userId);
        return checkService(service, settings);
      }),
    );
    for (const r of results) {
      if (r.health === "DOWN") down++;
      else healthy++;
    }
  }

  return { checked: services.length, healthy, down };
}
