import { handle, ok } from "@/lib/api-response";
import { requireUser } from "@/lib/auth/session";
import { markAllNotificationsRead } from "@/lib/modules/notifications";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** POST /api/notifications/read-all — mark every notification read. */
export async function POST() {
  return handle(async () => {
    const user = await requireUser();
    await markAllNotificationsRead(user.id);
    return ok({ read: true });
  });
}
