import { handle, ok, fail } from "@/lib/api-response";
import { requireUser } from "@/lib/auth/session";
import { getOwnedProject } from "@/lib/modules/projects";
import { checkProjectLive, isDeployable } from "@/lib/modules/live";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Params = { params: { id: string } };

/**
 * POST /api/projects/:id/live-check — probe this project's public URL now and
 * return the fresh live status (feature B1). Powers the on-demand "Check live"
 * button so the user doesn't have to wait for the monitoring cron.
 */
export async function POST(_req: Request, { params }: Params) {
  return handle(async () => {
    const user = await requireUser();
    const project = await getOwnedProject(user.id, params.id);
    if (!isDeployable(project)) {
      return fail("This project has no frontend or backend URL to check.", 400);
    }
    const health = await checkProjectLive(project);
    const updated = await getOwnedProject(user.id, project.id);
    return ok({
      liveStatus: health,
      liveCheckedAt: updated.liveCheckedAt,
      liveResponseTimeMs: updated.liveResponseTimeMs,
    });
  });
}
