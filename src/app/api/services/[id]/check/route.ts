import { prisma } from "@/lib/prisma";
import { handle, ok, notFound } from "@/lib/api-response";
import { requireUser } from "@/lib/auth/session";
import { checkService } from "@/lib/modules/monitoring";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Params = { params: { id: string } };

/**
 * POST /api/services/:id/check — run an on-demand health check ("Check now").
 * Allowed for the demo account too so recruiters can watch monitoring live.
 */
export async function POST(_req: Request, { params }: Params) {
  return handle(async () => {
    const user = await requireUser();
    const service = await prisma.service.findFirst({
      where: { id: params.id, userId: user.id },
    });
    if (!service) return notFound("Service not found");

    const settings = await prisma.userSettings.findUnique({
      where: { userId: user.id },
    });
    const result = await checkService(service, {
      failureThreshold: settings?.failureThreshold ?? 3,
      recoveryThreshold: settings?.recoveryThreshold ?? 2,
      degradedLatencyMs: settings?.degradedLatencyMs ?? 1500,
    });
    return ok(result);
  });
}
