import { env, features } from "@/lib/env";

/**
 * GitHub OAuth helpers (Authorization Code flow).
 *
 * Flow:
 *   1. User clicks "Connect with GitHub" -> we redirect to `buildAuthorizeUrl`.
 *   2. GitHub redirects back to /api/github/oauth/callback?code=...&state=...
 *   3. We exchange the code for an access token via `exchangeCodeForToken`.
 *   4. Token is stored server-side in GithubConnection (never sent to browser).
 *
 * A signed `state` value protects against CSRF.
 */

const AUTHORIZE_URL = "https://github.com/login/oauth/authorize";
const TOKEN_URL = "https://github.com/login/oauth/access_token";
// Scopes: read repo metadata + create issues on connected repos.
const SCOPES = ["read:user", "repo"];

export function isOAuthConfigured() {
  return features.githubOAuth;
}

export function buildAuthorizeUrl(state: string): string {
  const params = new URLSearchParams({
    client_id: env.GITHUB_CLIENT_ID,
    redirect_uri: `${env.APP_URL}/api/github/oauth/callback`,
    scope: SCOPES.join(" "),
    state,
    allow_signup: "false",
  });
  return `${AUTHORIZE_URL}?${params.toString()}`;
}

export async function exchangeCodeForToken(code: string): Promise<{
  accessToken: string;
  scope: string;
  tokenType: string;
}> {
  const res = await fetch(TOKEN_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({
      client_id: env.GITHUB_CLIENT_ID,
      client_secret: env.GITHUB_CLIENT_SECRET,
      code,
      redirect_uri: `${env.APP_URL}/api/github/oauth/callback`,
    }),
  });
  const data = (await res.json()) as {
    access_token?: string;
    scope?: string;
    token_type?: string;
    error?: string;
    error_description?: string;
  };
  if (!data.access_token) {
    throw new Error(data.error_description || "Failed to obtain access token");
  }
  return {
    accessToken: data.access_token,
    scope: data.scope ?? "",
    tokenType: data.token_type ?? "bearer",
  };
}
