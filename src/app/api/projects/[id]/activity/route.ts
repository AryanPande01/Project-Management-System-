import { prisma } from "@/lib/prisma";
import { handle, ok } from "@/lib/api-response";
import { requireUser } from "@/lib/auth/session";
import { getOwnedProject } from "@/lib/modules/projects";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Params = { params: { id: string } };

/** GET /api/projects/:id/activity — unified project activity timeline. */
export async function GET(req: Request, { params }: Params) {
  return handle(async () => {
    const user = await requireUser();
    await getOwnedProject(user.id, params.id);
    const { searchParams } = new URL(req.url);
    const limit = Math.min(Number(searchParams.get("limit") ?? 50), 100);

    const activities = await prisma.activityEvent.findMany({
      where: { projectId: params.id },
      orderBy: { createdAt: "desc" },
      take: limit,
    });
    return ok(activities);
  });
}
