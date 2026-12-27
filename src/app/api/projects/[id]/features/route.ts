import { prisma } from "@/lib/prisma";
import { handle, ok, created } from "@/lib/api-response";
import { requireUser } from "@/lib/auth/session";
import { getOwnedProject } from "@/lib/modules/projects";
import { createFeatureSchema } from "@/lib/validations";
import { logActivity } from "@/lib/modules/activity";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Params = { params: { id: string } };

/** GET /api/projects/:id/features */
export async function GET(_req: Request, { params }: Params) {
  return handle(async () => {
    const user = await requireUser();
    await getOwnedProject(user.id, params.id);
    const features = await prisma.feature.findMany({
      where: { projectId: params.id },
      orderBy: [{ order: "asc" }, { createdAt: "desc" }],
    });
    return ok(features);
  });
}

/** POST /api/projects/:id/features */
export async function POST(req: Request, { params }: Params) {
  return handle(async () => {
    const user = await requireUser();
    await getOwnedProject(user.id, params.id);
    const body = createFeatureSchema.parse(await req.json());

    const feature = await prisma.feature.create({
      data: {
        projectId: params.id,
        title: body.title,
        description: body.description ?? "",
        priority: body.priority ?? "MEDIUM",
        status: body.status ?? "PLANNED",
        milestoneId: body.milestoneId ?? null,
        completedAt: body.status === "COMPLETED" ? new Date() : null,
      },
    });
    return created(feature);
  });
}
