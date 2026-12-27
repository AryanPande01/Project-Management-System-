import { prisma } from "@/lib/prisma";
import { handle, ok } from "@/lib/api-response";
import { requireUser } from "@/lib/auth/session";
import { features } from "@/lib/env";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/github/status — connection state + available connect methods. */
export async function GET() {
  return handle(async () => {
    const user = await requireUser();
    const connection = await prisma.githubConnection.findUnique({
      where: { userId: user.id },
      select: {
        githubLogin: true,
        avatarUrl: true,
        tokenType: true,
        connectedAt: true,
        scope: true,
      },
    });
    return ok({
      connected: Boolean(connection),
      connection,
      oauthAvailable: features.githubOAuth,
    });
  });
}
