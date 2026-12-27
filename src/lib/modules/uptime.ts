import { prisma } from "@/lib/prisma";

/**
 * Uptime & reliability analytics derived from the HealthCheck time series.
 *
 * Uptime % is computed as (successful checks / total checks) over the window —
 * a simple, honest availability metric for evenly-spaced probes. We also expose
 * average/slowest response time, incident counts, and recent failures.
 */

export interface UptimeWindow {
  windowLabel: string;
  totalChecks: number;
  successfulChecks: number;
  uptimePercent: number;
  avgResponseMs: number | null;
  slowestResponseMs: number | null;
  downtimeChecks: number;
}

const WINDOWS: { label: string; hours: number }[] = [
  { label: "24h", hours: 24 },
  { label: "7d", hours: 24 * 7 },
  { label: "30d", hours: 24 * 30 },
];

export async function getServiceUptime(serviceId: string) {
  const now = Date.now();
  const windows: UptimeWindow[] = [];

  for (const w of WINDOWS) {
    const since = new Date(now - w.hours * 3600 * 1000);
    const checks = await prisma.healthCheck.findMany({
      where: { serviceId, checkedAt: { gte: since } },
      select: { success: true, responseTimeMs: true },
    });
    const total = checks.length;
    const successful = checks.filter((c) => c.success).length;
    const responseTimes = checks
      .map((c) => c.responseTimeMs)
      .filter((n): n is number => n != null);
    windows.push({
      windowLabel: w.label,
      totalChecks: total,
      successfulChecks: successful,
      uptimePercent: total === 0 ? 100 : (successful / total) * 100,
      avgResponseMs:
        responseTimes.length === 0
          ? null
          : Math.round(
              responseTimes.reduce((a, b) => a + b, 0) / responseTimes.length,
            ),
      slowestResponseMs:
        responseTimes.length === 0 ? null : Math.max(...responseTimes),
      downtimeChecks: total - successful,
    });
  }

  const incidentCount = await prisma.incident.count({ where: { serviceId } });
  const recentFailures = await prisma.healthCheck.findMany({
    where: { serviceId, success: false },
    orderBy: { checkedAt: "desc" },
    take: 10,
    select: { checkedAt: true, statusCode: true, error: true, responseTimeMs: true },
  });

  return { windows, incidentCount, recentFailures };
}

/**
 * Response-time series for charts (last N hours, bucketed points).
 */
export async function getResponseTimeSeries(serviceId: string, hours = 24) {
  const since = new Date(Date.now() - hours * 3600 * 1000);
  const checks = await prisma.healthCheck.findMany({
    where: { serviceId, checkedAt: { gte: since } },
    orderBy: { checkedAt: "asc" },
    select: { checkedAt: true, responseTimeMs: true, success: true },
    take: 500,
  });
  return checks.map((c) => ({
    t: c.checkedAt.toISOString(),
    responseMs: c.responseTimeMs,
    up: c.success ? 1 : 0,
  }));
}

/** Aggregate uptime across all of a user's services (for the dashboard). */
export async function getOverallUptime(userId: string, hours = 24) {
  const since = new Date(Date.now() - hours * 3600 * 1000);
  const checks = await prisma.healthCheck.findMany({
    where: { service: { userId }, checkedAt: { gte: since } },
    select: { success: true },
  });
  const total = checks.length;
  const successful = checks.filter((c) => c.success).length;
  return total === 0 ? 100 : (successful / total) * 100;
}
