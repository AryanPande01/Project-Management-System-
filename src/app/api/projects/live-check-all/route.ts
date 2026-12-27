import { handle, ok } from "@/lib/api-response";
import { requireUser } from "@/lib/auth/session";
import { runAllProjectLiveChecks } from "@/lib/modules/live";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * POST /api/projects/live-check-all — probe the live URL of every project the
 * current user owns that has one, and return a summary (feature B1/B2). Powers
 * the "Check all" button on the Deployments page so a user can refresh every
 * project's live status on demand without waiting for the monitoring cron.
 */
export async function POST() {
  return handle(async () => {
    const user = await requireUser();
    const result = await runAllProjectLiveChecks({ userId: user.id });
    return ok(result);
  });
}
