import { prisma } from "@/lib/prisma";
import { handle, ok, notFound } from "@/lib/api-response";
import { requireUser } from "@/lib/auth/session";
import { analyzeIncident } from "@/lib/ai/assistant";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Params = { params: { id: string } };

/**
 * POST /api/incidents/:id/analyze — AI (or rule-based) root-cause analysis.
 * Correlates the incident with recent commits, deployments, and health history.
 * The result is cached on the incident for repeat views.
 */
export async function POST(_req: Request, { params }: Params) {
  return handle(async () => {
    const user = await requireUser();
    const incident = await prisma.incident.findFirst({
      where: { id: params.id, userId: user.id },
    });
    if (!incident) return notFound("Incident not found");

    const result = await analyzeIncident(user.id, params.id);
    await prisma.incident.update({
      where: { id: params.id },
      data: { aiAnalysis: result.answer },
    });
    return ok(result);
  });
}
