import { prisma } from "@/lib/prisma";
import { handle, ok } from "@/lib/api-response";
import { requireUser } from "@/lib/auth/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/incidents?status=active|all&projectId= */
export async function GET(req: Request) {
  return handle(async () => {
    const user = await requireUser();
    const { searchParams } = new URL(req.url);
    const status = searchParams.get("status");
    const projectId = searchParams.get("projectId") || undefined;

    const incidents = await prisma.incident.findMany({
      where: {
        userId: user.id,
        ...(projectId ? { projectId } : {}),
        ...(status === "active" ? { status: { not: "RESOLVED" } } : {}),
      },
      orderBy: { startedAt: "desc" },
      include: {
        service: { select: { name: true, type: true } },
        project: { select: { name: true, slug: true, color: true } },
        _count: { select: { events: true } },
      },
    });
    return ok(incidents);
  });
}
