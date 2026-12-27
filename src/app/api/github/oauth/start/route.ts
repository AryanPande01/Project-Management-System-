import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { requireUser } from "@/lib/auth/session";
import { buildAuthorizeUrl, isOAuthConfigured } from "@/lib/github/oauth";
import { env, isProd } from "@/lib/env";
import { fail } from "@/lib/api-response";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/github/oauth/start — begin the GitHub OAuth flow.
 * Sets a random `state` cookie (CSRF protection) then redirects to GitHub.
 */
export async function GET() {
  const user = await requireUser().catch(() => null);
  if (!user) return NextResponse.redirect(`${env.APP_URL}/login`);
  if (!isOAuthConfigured()) {
    return fail("GitHub OAuth is not configured on this deployment. Use a Personal Access Token instead.", 400);
  }

  const state = crypto.randomUUID();
  cookies().set("gh_oauth_state", state, {
    httpOnly: true,
    secure: isProd(),
    sameSite: "lax",
    path: "/",
    maxAge: 600, // 10 minutes
  });

  return NextResponse.redirect(buildAuthorizeUrl(state));
}
