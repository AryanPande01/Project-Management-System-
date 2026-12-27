import { handle, ok } from "@/lib/api-response";
import { requireUser } from "@/lib/auth/session";
import { askProjectAssistant, askGlobalAssistant } from "@/lib/ai/assistant";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/ai/weekly-report — generate a weekly progress report.
 * Body: { projectId?: string }. Without projectId, produces a cross-project report.
 */
export async function POST(req: Request) {
  return handle(async () => {
    const user = await requireUser();
    const body = (await req.json().catch(() => ({}))) as { projectId?: string };

    const prompt =
      "Generate a weekly progress report covering commits, completed and opened issues, deployments, incidents and downtime, and features completed. End with next recommended work.";

    const result = body.projectId
      ? await askProjectAssistant(user.id, body.projectId, prompt)
      : await askGlobalAssistant(user.id, prompt);

    return ok(result);
  });
}
