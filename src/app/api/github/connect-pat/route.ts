import { prisma } from "@/lib/prisma";
import { handle, ok, fail } from "@/lib/api-response";
import { requireUser } from "@/lib/auth/session";
import { githubPatSchema } from "@/lib/validations";
import { validateToken } from "@/lib/github/client";
import { encryptSecret } from "@/lib/security/crypto";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/github/connect-pat — connect GitHub using a Personal Access Token.
 * The token is validated against the GitHub API, then stored server-side only.
 * This path lets users connect instantly without an OAuth app (great locally).
 */
export async function POST(req: Request) {
  return handle(async () => {
    const user = await requireUser();
    const body = githubPatSchema.parse(await req.json());

    let profile;
    try {
      profile = await validateToken(body.token);
    } catch {
      return fail("That token is invalid or lacks the required scopes.", 400);
    }

    const encryptedToken = encryptSecret(body.token);
    await prisma.githubConnection.upsert({
      where: { userId: user.id },
      create: {
        userId: user.id,
        accessToken: encryptedToken,
        tokenType: "pat",
        githubLogin: profile.login,
        githubUserId: profile.id,
        avatarUrl: profile.avatarUrl,
        scope: "pat",
      },
      update: {
        accessToken: encryptedToken,
        tokenType: "pat",
        githubLogin: profile.login,
        githubUserId: profile.id,
        avatarUrl: profile.avatarUrl,
      },
    });

    return ok({ connected: true, login: profile.login });
  });
}
