import { prisma } from "@/lib/prisma";
import { handle, ok } from "@/lib/api-response";
import { requireUser } from "@/lib/auth/session";
import { getOwnedProject } from "@/lib/modules/projects";
import { updateProjectSchema } from "@/lib/validations";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Params = { params: { id: string } };

/** GET /api/projects/:id — full project detail with related entities. */
export async function GET(_req: Request, { params }: Params) {
  return handle(async () => {
    const user = await requireUser();
    const owned = await getOwnedProject(user.id, params.id);

    const project = await prisma.project.findUnique({
      where: { id: owned.id },
      include: {
        repository: true,
        services: true,
        milestones: {
          orderBy: { order: "asc" },
          include: { features: true, issues: true },
        },
        _count: {
          select: {
            features: true,
            issues: true,
            services: true,
            incidents: true,
            deployments: true,
          },
        },
      },
    });

    return ok(project);
  });
}

/** PATCH /api/projects/:id — update editable fields. */
export async function PATCH(req: Request, { params }: Params) {
  return handle(async () => {
    const user = await requireUser();
    await getOwnedProject(user.id, params.id);
    const body = updateProjectSchema.parse(await req.json());

    const project = await prisma.project.update({
      where: { id: params.id },
      data: {
        ...(body.name !== undefined ? { name: body.name } : {}),
        ...(body.description !== undefined ? { description: body.description } : {}),
        ...(body.status !== undefined ? { status: body.status } : {}),
        ...(body.techStack !== undefined ? { techStack: body.techStack } : {}),
        ...(body.color !== undefined ? { color: body.color } : {}),
        ...(body.githubRepoUrl !== undefined ? { githubRepoUrl: body.githubRepoUrl || null } : {}),
        ...(body.frontendUrl !== undefined ? { frontendUrl: body.frontendUrl || null } : {}),
        ...(body.backendUrl !== undefined ? { backendUrl: body.backendUrl || null } : {}),
        ...(body.documentationUrl !== undefined
          ? { documentationUrl: body.documentationUrl || null }
          : {}),
      },
    });

    return ok(project);
  });
}

/** DELETE /api/projects/:id — remove a project and all its data (cascade). */
export async function DELETE(_req: Request, { params }: Params) {
  return handle(async () => {
    const user = await requireUser();
    await getOwnedProject(user.id, params.id);
    await prisma.project.delete({ where: { id: params.id } });
    return ok({ deleted: true });
  });
}
