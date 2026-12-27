import { prisma } from "@/lib/prisma";
import { handle, ok } from "@/lib/api-response";
import { requireUser } from "@/lib/auth/session";
import { getUnreadCount } from "@/lib/modules/notifications";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/notifications?filter=unread — list notifications + unread count. */
export async function GET(req: Request) {
  return handle(async () => {
    const user = await requireUser();
    const { searchParams } = new URL(req.url);
    const filter = searchParams.get("filter");
    const type = searchParams.get("type") || undefined;

    const [items, unread] = await Promise.all([
      prisma.notification.findMany({
        where: {
          userId: user.id,
          ...(filter === "unread" ? { read: false } : {}),
          ...(type ? { type: type as any } : {}),
        },
        orderBy: { createdAt: "desc" },
        take: 100,
      }),
      getUnreadCount(user.id),
    ]);
    return ok({ items, unread });
  });
}
