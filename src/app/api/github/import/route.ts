import { handle, ok } from "@/lib/api-response";
import { requireUser } from "@/lib/auth/session";
import { importReposSchema } from "@/lib/validations";
import { importReposAsProjects } from "@/lib/github/import";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/github/import — bulk-import selected GitHub repositories as projects
 * (features A1 + A2). Body: { repos: ["owner/repo", ...] }. Each selected repo
 * becomes a project, is linked to its GitHub repository, and has its commits +
 * pull requests synced. Already-imported repos are skipped (idempotent).
 */
export async function POST(req: Request) {
  return handle(async () => {
    const user = await requireUser();
    const { repos } = importReposSchema.parse(await req.json());
    const result = await importReposAsProjects(user.id, repos);
    return ok(result);
  });
}
