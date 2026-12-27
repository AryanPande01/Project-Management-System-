import { prisma } from "@/lib/prisma";
import { handle, ok, created } from "@/lib/api-response";
import { requireUser } from "@/lib/auth/session";
import { getOwnedProject } from "@/lib/modules/projects";
import { createServiceSchema } from "@/lib/validations";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/services — all services for the user (optionally by projectId). */
export async function GET(req: Request) {
  return handle(async () => {
    const user = await requireUser();
    const { searchParams } = new URL(req.url);
    const projectId = searchParams.get("projectId") || undefined;

    const services = await prisma.service.findMany({
      where: { userId: user.id, ...(projectId ? { projectId } : {}) },
      orderBy: { createdAt: "asc" },
      include: { project: { select: { name: true, color: true, slug: true } } },
    });
    return ok(services);
  });
}

/** POST /api/services — register a service for monitoring. */
export async function POST(req: Request) {
  return handle(async () => {
    const user = await requireUser();
    const body = createServiceSchema.parse(await req.json());
    await getOwnedProject(user.id, body.projectId);

    const service = await prisma.service.create({
      data: {
        userId: user.id,
        projectId: body.projectId,
        name: body.name,
        type: body.type ?? "BACKEND",
        url: body.url,
        healthCheckUrl: body.healthCheckUrl || null,
        environment: body.environment ?? "production",
        provider: body.provider ?? null,
        enabled: body.enabled ?? true,
      },
    });
    return created(service);
  });
}
