import { NextResponse } from "next/server";
import crypto from "node:crypto";
import { runAllHealthChecks } from "@/lib/modules/monitoring";
import { runAllProjectLiveChecks } from "@/lib/modules/live";
import { env } from "@/lib/env";

/** Constant-time string compare (avoids leaking the secret via timing). */
function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  if (ab.length !== bb.length) return false;
  return crypto.timingSafeEqual(ab, bb);
}

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * /api/cron/health-checks — the background monitoring job.
 *
 * Triggered by:
 *  - Vercel Cron — automatically sends `Authorization: Bearer <CRON_SECRET>`
 *    when CRON_SECRET is set in the project.
 *  - GitHub Actions / cron-job.org — every 5 minutes with the same Bearer secret.
 *  - The in-app "Run checks now" button (authenticated separately).
 *
 * Security: the request MUST present the correct Bearer secret. We do NOT trust
 * the `x-vercel-cron` header, because any client can forge it. Fails closed: if
 * CRON_SECRET is unset the endpoint is locked (401) for everyone.
 */
async function runGuarded(req: Request) {
  const auth = req.headers.get("authorization");
  const expected = env.CRON_SECRET ? `Bearer ${env.CRON_SECRET}` : null;
  const secretOk = expected !== null && auth !== null && safeEqual(auth, expected);

  if (!secretOk) {
    return NextResponse.json(
      { success: false, message: "Unauthorized" },
      { status: 401 },
    );
  }

  const started = Date.now();
  // Run both passes in parallel: registered-service health checks (which open/
  // resolve incidents) and project live-URL checks (feature B1, informational).
  const [result, live] = await Promise.all([
    runAllHealthChecks(),
    runAllProjectLiveChecks(),
  ]);
  return NextResponse.json({
    success: true,
    data: {
      ...result,
      projectsChecked: live.checked,
      projectsLive: live.live,
      projectsDown: live.down,
      tookMs: Date.now() - started,
      at: new Date().toISOString(),
    },
  });
}

export async function GET(req: Request) {
  return runGuarded(req);
}

export async function POST(req: Request) {
  return runGuarded(req);
}
