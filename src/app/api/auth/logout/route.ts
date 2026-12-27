import { handle, ok } from "@/lib/api-response";
import { destroySession } from "@/lib/auth/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** POST /api/auth/logout — clear the session cookie. */
export async function POST() {
  return handle(async () => {
    destroySession();
    return ok({ loggedOut: true });
  });
}
