import { prisma } from "@/lib/prisma";
import { handle, ok } from "@/lib/api-response";
import { requireUser } from "@/lib/auth/session";
import { getOwnedProject } from "@/lib/modules/projects";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Params = { params: { id: string } };

/**
 * GET /api/projects/:id/github — cached GitHub data for the project:
 * repository metadata, recent commits, and pull requests.
 */
export async function GET(_req: Request, { params }: Params) {
  return handle(async () => {
    const user = await requireUser();
    await getOwnedProject(user.id, params.id);

    const repository = await prisma.repository.findUnique({
      where: { projectId: params.id },
    });

    if (!repository) {
      return ok({ connected: false, repository: null, commits: [], pullRequests: [] });
    }

    const [commits, pullRequests] = await Promise.all([
      prisma.commit.findMany({
        where: { repositoryId: repository.id },
        orderBy: { authorDate: "desc" },
        take: 20,
      }),
      prisma.pullRequest.findMany({
        where: { repositoryId: repository.id },
        orderBy: { updatedAt: "desc" },
        take: 20,
      }),
    ]);

    // BigInt is not JSON-serializable — coerce to string for the response.
    const repo = { ...repository, githubId: repository.githubId?.toString() ?? null };
    return ok({ connected: true, repository: repo, commits, pullRequests });
  });
}
