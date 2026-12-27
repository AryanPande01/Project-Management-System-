import { prisma } from "@/lib/prisma";
import { handle, ok, notFound } from "@/lib/api-response";
import { requireUser } from "@/lib/auth/session";
import { updateIncidentSchema } from "@/lib/validations";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Params = { params: { id: string } };

/** GET /api/incidents/:id — incident detail with full timeline. */
export async function GET(_req: Request, { params }: Params) {
  return handle(async () => {
    const user = await requireUser();
    const incident = await prisma.incident.findFirst({
      where: { id: params.id, userId: user.id },
      include: {
        service: true,
        project: { select: { name: true, slug: true, color: true } },
        events: { orderBy: { createdAt: "asc" } },
      },
    });
    if (!incident) return notFound("Incident not found");
    return ok(incident);
  });
}

/** PATCH /api/incidents/:id — update status + append a timeline event. */
export async function PATCH(req: Request, { params }: Params) {
  return handle(async () => {
    const user = await requireUser();
    const incident = await prisma.incident.findFirst({
      where: { id: params.id, userId: user.id },
    });
    if (!incident) return notFound("Incident not found");
    const body = updateIncidentSchema.parse(await req.json());

    const isResolving = body.status === "RESOLVED" && incident.status !== "RESOLVED";
    const resolvedAt = isResolving ? new Date() : incident.resolvedAt;
    const durationSec = isResolving
      ? Math.round((Date.now() - incident.startedAt.getTime()) / 1000)
      : incident.durationSec;

    const updated = await prisma.incident.update({
      where: { id: params.id },
      data: {
        status: body.status,
        resolvedAt,
        durationSec,
        events: {
          create: {
            status: body.status,
            message:
              body.message ??
              `Status changed to ${body.status.toLowerCase()}.`,
          },
        },
      },
      include: { events: { orderBy: { createdAt: "asc" } } },
    });
    return ok(updated);
  });
}
