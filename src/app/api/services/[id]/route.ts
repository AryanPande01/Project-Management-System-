import { prisma } from "@/lib/prisma";
import { handle, ok, notFound } from "@/lib/api-response";
import { requireUser } from "@/lib/auth/session";
import { updateServiceSchema } from "@/lib/validations";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Params = { params: { id: string } };

async function getOwnedService(userId: string, id: string) {
  return prisma.service.findFirst({ where: { id, userId } });
}

/** GET /api/services/:id */
export async function GET(_req: Request, { params }: Params) {
  return handle(async () => {
    const user = await requireUser();
    const service = await getOwnedService(user.id, params.id);
    if (!service) return notFound("Service not found");
    return ok(service);
  });
}

/** PATCH /api/services/:id */
export async function PATCH(req: Request, { params }: Params) {
  return handle(async () => {
    const user = await requireUser();
    const service = await getOwnedService(user.id, params.id);
    if (!service) return notFound("Service not found");
    const body = updateServiceSchema.parse(await req.json());

    const updated = await prisma.service.update({
      where: { id: params.id },
      data: {
        ...(body.name !== undefined ? { name: body.name } : {}),
        ...(body.type !== undefined ? { type: body.type } : {}),
        ...(body.url !== undefined ? { url: body.url } : {}),
        ...(body.healthCheckUrl !== undefined
          ? { healthCheckUrl: body.healthCheckUrl || null }
          : {}),
        ...(body.environment !== undefined ? { environment: body.environment } : {}),
        ...(body.provider !== undefined ? { provider: body.provider } : {}),
        ...(body.enabled !== undefined ? { enabled: body.enabled } : {}),
      },
    });
    return ok(updated);
  });
}

/** DELETE /api/services/:id */
export async function DELETE(_req: Request, { params }: Params) {
  return handle(async () => {
    const user = await requireUser();
    const service = await getOwnedService(user.id, params.id);
    if (!service) return notFound("Service not found");
    await prisma.service.delete({ where: { id: params.id } });
    return ok({ deleted: true });
  });
}
