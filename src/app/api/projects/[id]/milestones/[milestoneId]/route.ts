import { prisma } from "@/lib/prisma";
import { handle, ok } from "@/lib/api-response";
import { requireUser } from "@/lib/auth/session";
import { getOwnedProject } from "@/lib/modules/projects";
import { updateMilestoneSchema } from "@/lib/validations";
import { logActivity } from "@/lib/modules/activity";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Params = { params: { id: string; milestoneId: string } };

/** PATCH /api/projects/:id/milestones/:milestoneId */
export async function PATCH(req: Request, { params }: Params) {
  return handle(async () => {
    const user = await requireUser();
    await getOwnedProject(user.id, params.id);
    const body = updateMilestoneSchema.parse(await req.json());

    const existing = await prisma.milestone.findFirst({
      where: { id: params.milestoneId, projectId: params.id },
    });
    if (!existing) return ok(null, 404);

    const milestone = await prisma.milestone.update({
      where: { id: params.milestoneId },
      data: {
        ...(body.title !== undefined ? { title: body.title } : {}),
        ...(body.description !== undefined ? { description: body.description } : {}),
        ...(body.status !== undefined ? { status: body.status } : {}),
        ...(body.dueDate !== undefined
          ? { dueDate: body.dueDate ? new Date(body.dueDate) : null }
          : {}),
      },
    });

    if (body.status === "COMPLETED" && existing.status !== "COMPLETED") {
      await logActivity({
        userId: user.id,
        projectId: params.id,
        type: "MILESTONE",
        title: `Milestone completed: ${milestone.title}`,
      });
    }
    return ok(milestone);
  });
}

/** DELETE /api/projects/:id/milestones/:milestoneId */
export async function DELETE(_req: Request, { params }: Params) {
  return handle(async () => {
    const user = await requireUser();
    await getOwnedProject(user.id, params.id);
    await prisma.milestone.deleteMany({
      where: { id: params.milestoneId, projectId: params.id },
    });
    return ok({ deleted: true });
  });
}
