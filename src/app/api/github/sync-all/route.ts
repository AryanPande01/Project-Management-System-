import { handle, ok } from "@/lib/api-response";
import { requireUser } from "@/lib/auth/session";
import { syncAllRepositories } from "@/lib/github/sync";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * POST /api/github/sync-all — manually re-sync every linked repository's commits
 * and pull requests (and run commit→issue auto-linking). On-demand only: nothing
 * runs in the background, so this never consumes the GitHub API rate limit
 * unless the user explicitly triggers it. Free-tier friendly by design.
 */
export async function POST() {
  return handle(async () => {
    const user = await requireUser();
    const result = await syncAllRepositories(user.id);
    return ok(result);
  });
}
