import { handle, ok, fail } from "@/lib/api-response";
import { requireUser } from "@/lib/auth/session";
import { getOwnedProject } from "@/lib/modules/projects";
import { connectRepository, syncRepository } from "@/lib/github/sync";
import { connectRepoSchema } from "@/lib/validations";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Params = { params: { id: string } };

/**
 * POST /api/projects/:id/github/sync
 * Body { fullName } -> connect a new repo. No body -> re-sync existing repo.
 */
export async function POST(req: Request, { params }: Params) {
  return handle(async () => {
    const user = await requireUser();
    await getOwnedProject(user.id, params.id);

    const raw = await req.text();
    if (raw) {
      const body = connectRepoSchema.partial({ projectId: true }).parse(JSON.parse(raw));
      if (body.fullName) {
        const repo = await connectRepository(user.id, params.id, body.fullName);
        return ok({ ...repo, githubId: repo.githubId?.toString() ?? null });
      }
    }

    const existing = await prisma.repository.findUnique({ where: { projectId: params.id } });
    if (!existing) return fail("No repository connected. Provide a fullName to connect one.", 400);
    const repo = await syncRepository(user.id, params.id);
    return ok({ ...repo, githubId: repo.githubId?.toString() ?? null });
  });
}
