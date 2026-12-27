import { prisma } from "@/lib/prisma";
import { handle, ok } from "@/lib/api-response";
import { requireUser } from "@/lib/auth/session";
import { getOwnedProject } from "@/lib/modules/projects";
import { updateFeatureSchema } from "@/lib/validations";
import { logActivity } from "@/lib/modules/activity";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Params = { params: { id: string; featureId: string } };

/** PATCH /api/projects/:id/features/:featureId */
export async function PATCH(req: Request, { params }: Params) {
  return handle(async () => {
    const user = await requireUser();
    await getOwnedProject(user.id, params.id);
    const body = updateFeatureSchema.parse(await req.json());

    const existing = await prisma.feature.findFirst({
      where: { id: params.featureId, projectId: params.id },
    });
    if (!existing) return ok(null, 404);

    const becomingCompleted =
      body.status === "COMPLETED" && existing.status !== "COMPLETED";

    const feature = await prisma.feature.update({
      where: { id: params.featureId },
      data: {
        ...(body.title !== undefined ? { title: body.title } : {}),
        ...(body.description !== undefined ? { description: body.description } : {}),
        ...(body.priority !== undefined ? { priority: body.priority } : {}),
        ...(body.status !== undefined ? { status: body.status } : {}),
        ...(body.milestoneId !== undefined ? { milestoneId: body.milestoneId } : {}),
        ...(becomingCompleted ? { completedAt: new Date() } : {}),
        ...(body.status && body.status !== "COMPLETED" ? { completedAt: null } : {}),
      },
    });

    if (becomingCompleted) {
      await logActivity({
        userId: user.id,
        projectId: params.id,
        type: "FEATURE",
        title: `Feature completed: ${feature.title}`,
      });
    }

    return ok(feature);
  });
}

/** DELETE /api/projects/:id/features/:featureId */
export async function DELETE(_req: Request, { params }: Params) {
  return handle(async () => {
    const user = await requireUser();
    await getOwnedProject(user.id, params.id);
    await prisma.feature.deleteMany({
      where: { id: params.featureId, projectId: params.id },
    });
    return ok({ deleted: true });
  });
}
