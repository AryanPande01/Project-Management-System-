import { handle, ok } from "@/lib/api-response";
import { requireUser } from "@/lib/auth/session";
import { getProjectAnalytics } from "@/lib/modules/projects";
import { prisma } from "@/lib/prisma";
import { getServiceUptime, getResponseTimeSeries } from "@/lib/modules/uptime";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Params = { params: { id: string } };

/** GET /api/projects/:id/analytics — development + reliability metrics. */
export async function GET(_req: Request, { params }: Params) {
  return handle(async () => {
    const user = await requireUser();
    const analytics = await getProjectAnalytics(user.id, params.id);

    // Attach per-service uptime + a response-time series for the first service.
    const services = await prisma.service.findMany({
      where: { projectId: params.id },
      select: { id: true, name: true },
    });
    const uptime = await Promise.all(
      services.map(async (s) => ({
        service: s.name,
        ...(await getServiceUptime(s.id)),
      })),
    );
    const responseSeries = services[0]
      ? await getResponseTimeSeries(services[0].id, 24)
      : [];

    return ok({ ...analytics, uptime, responseSeries });
  });
}
