import { Octokit } from "@octokit/rest";
import { prisma } from "@/lib/prisma";
import { HttpError } from "@/lib/api-response";
import { decryptSecret } from "@/lib/security/crypto";

/**
 * GitHub client factory. Builds an authenticated Octokit instance from the
 * user's stored token (OAuth access token or Personal Access Token). Tokens are
 * read only on the server and never returned to the browser.
 */

export async function getOctokitForUser(userId: string): Promise<Octokit> {
  const connection = await prisma.githubConnection.findUnique({
    where: { userId },
  });
  if (!connection) {
    throw new HttpError(400, "GitHub is not connected. Connect it in Settings.");
  }
  return new Octokit({
    auth: decryptSecret(connection.accessToken),
    userAgent: "DevHub/1.0",
  });
}

/** Try to build a client; returns null instead of throwing if not connected. */
export async function tryGetOctokitForUser(
  userId: string,
): Promise<Octokit | null> {
  const connection = await prisma.githubConnection.findUnique({
    where: { userId },
  });
  if (!connection) return null;
  return new Octokit({ auth: decryptSecret(connection.accessToken), userAgent: "DevHub/1.0" });
}

/** Parse an "owner/repo" pair out of a GitHub URL or shorthand string. */
export function parseRepoFullName(input: string): { owner: string; repo: string } | null {
  const cleaned = input.trim();
  // https://github.com/owner/repo(.git)?(/...)?
  const urlMatch = cleaned.match(
    /github\.com[/:]([^/]+)\/([^/#?.]+)(?:\.git)?/i,
  );
  if (urlMatch) return { owner: urlMatch[1], repo: urlMatch[2] };
  // owner/repo shorthand
  const shortMatch = cleaned.match(/^([\w.-]+)\/([\w.-]+)$/);
  if (shortMatch) return { owner: shortMatch[1], repo: shortMatch[2] };
  return null;
}

/** Validate a token by calling the authenticated-user endpoint. */
export async function validateToken(token: string) {
  const octokit = new Octokit({ auth: token, userAgent: "DevHub/1.0" });
  const { data } = await octokit.users.getAuthenticated();
  return {
    login: data.login,
    id: String(data.id),
    avatarUrl: data.avatar_url,
    name: data.name ?? data.login,
  };
}
