import { prisma } from "@/lib/prisma";
import { handle, ok, notFound } from "@/lib/api-response";
import { requireUser } from "@/lib/auth/session";
import { getServiceUptime, getResponseTimeSeries } from "@/lib/modules/uptime";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Params = { params: { id: string } };

/** GET /api/services/:id/uptime — uptime windows + response-time series. */
export async function GET(_req: Request, { params }: Params) {
  return handle(async () => {
    const user = await requireUser();
    const service = await prisma.service.findFirst({
      where: { id: params.id, userId: user.id },
    });
    if (!service) return notFound("Service not found");

    const [uptime, series] = await Promise.all([
      getServiceUptime(service.id),
      getResponseTimeSeries(service.id, 24),
    ]);
    return ok({ service: { id: service.id, name: service.name, currentHealth: service.currentHealth }, ...uptime, responseSeries: series });
  });
}
