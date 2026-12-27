import { handle, ok } from "@/lib/api-response";
import { requireUser } from "@/lib/auth/session";
import { markNotificationRead } from "@/lib/modules/notifications";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Params = { params: { id: string } };

/** POST /api/notifications/:id/read — mark a single notification read. */
export async function POST(_req: Request, { params }: Params) {
  return handle(async () => {
    const user = await requireUser();
    await markNotificationRead(user.id, params.id);
    return ok({ read: true });
  });
}
