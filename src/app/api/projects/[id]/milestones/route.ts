import { prisma } from "@/lib/prisma";
import { handle, ok, created } from "@/lib/api-response";
import { requireUser } from "@/lib/auth/session";
import { getOwnedProject } from "@/lib/modules/projects";
import { createMilestoneSchema } from "@/lib/validations";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Params = { params: { id: string } };

/** GET /api/projects/:id/milestones — the roadmap (ordered milestones). */
export async function GET(_req: Request, { params }: Params) {
  return handle(async () => {
    const user = await requireUser();
    await getOwnedProject(user.id, params.id);
    const milestones = await prisma.milestone.findMany({
      where: { projectId: params.id },
      orderBy: { order: "asc" },
      include: {
        features: { orderBy: { order: "asc" } },
        issues: true,
      },
    });
    return ok(milestones);
  });
}

/** POST /api/projects/:id/milestones */
export async function POST(req: Request, { params }: Params) {
  return handle(async () => {
    const user = await requireUser();
    await getOwnedProject(user.id, params.id);
    const body = createMilestoneSchema.parse(await req.json());

    const count = await prisma.milestone.count({ where: { projectId: params.id } });
    const milestone = await prisma.milestone.create({
      data: {
        projectId: params.id,
        title: body.title,
        description: body.description ?? "",
        status: body.status ?? "UPCOMING",
        dueDate: body.dueDate ? new Date(body.dueDate) : null,
        order: count,
      },
    });
    return created(milestone);
  });
}
