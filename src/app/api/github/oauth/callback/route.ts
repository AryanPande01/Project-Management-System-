import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth/session";
import { exchangeCodeForToken } from "@/lib/github/oauth";
import { validateToken } from "@/lib/github/client";
import { encryptSecret } from "@/lib/security/crypto";
import { env } from "@/lib/env";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/github/oauth/callback — GitHub redirects here with ?code&state.
 * Verifies the state cookie, exchanges the code for a token, stores it
 * server-side, and redirects back to Settings.
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const settingsUrl = `${env.APP_URL}/dashboard/settings`;

  const user = await requireUser().catch(() => null);
  if (!user) return NextResponse.redirect(`${env.APP_URL}/login`);

  const savedState = cookies().get("gh_oauth_state")?.value;
  cookies().set("gh_oauth_state", "", { path: "/", maxAge: 0 });

  if (!code || !state || !savedState || state !== savedState) {
    return NextResponse.redirect(`${settingsUrl}?github=error`);
  }

  try {
    const { accessToken, scope, tokenType } = await exchangeCodeForToken(code);
    const profile = await validateToken(accessToken);
    const encryptedToken = encryptSecret(accessToken);

    await prisma.githubConnection.upsert({
      where: { userId: user.id },
      create: {
        userId: user.id,
        accessToken: encryptedToken,
        tokenType: "oauth",
        scope,
        githubLogin: profile.login,
        githubUserId: profile.id,
        avatarUrl: profile.avatarUrl,
      },
      update: {
        accessToken: encryptedToken,
        tokenType: "oauth",
        scope,
        githubLogin: profile.login,
        githubUserId: profile.id,
        avatarUrl: profile.avatarUrl,
      },
    });

    return NextResponse.redirect(`${settingsUrl}?github=connected`);
  } catch (err) {
    console.error("[GITHUB_OAUTH_CALLBACK]", err);
    return NextResponse.redirect(`${settingsUrl}?github=error`);
  }
}
