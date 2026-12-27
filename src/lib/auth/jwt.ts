import { SignJWT, jwtVerify } from "jose";
import { env } from "@/lib/env";

/**
 * Stateless JWT sessions signed with HS256 using `jose`.
 *
 * `jose` is chosen over `jsonwebtoken` because it runs in the Edge runtime,
 * allowing token verification inside Next.js middleware (which cannot use
 * Node-only crypto).
 */

const secret = new TextEncoder().encode(env.JWT_SECRET);
const ISSUER = "devhub";
const AUDIENCE = "devhub-app";
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7; // 7 days

export interface SessionPayload {
  sub: string; // user id
  email: string;
  name: string;
  isDemo: boolean;
}

export async function signSession(payload: SessionPayload): Promise<string> {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(payload.sub)
    .setIssuedAt()
    .setIssuer(ISSUER)
    .setAudience(AUDIENCE)
    .setExpirationTime(`${SESSION_MAX_AGE_SECONDS}s`)
    .sign(secret);
}

export async function verifySession(
  token: string,
): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, secret, {
      issuer: ISSUER,
      audience: AUDIENCE,
    });
    if (!payload.sub) return null;
    return {
      sub: payload.sub,
      email: String(payload.email ?? ""),
      name: String(payload.name ?? ""),
      isDemo: Boolean(payload.isDemo),
    };
  } catch {
    return null;
  }
}
