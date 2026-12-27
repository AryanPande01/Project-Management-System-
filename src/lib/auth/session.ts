import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import { isProd } from "@/lib/env";
import {
  SESSION_MAX_AGE_SECONDS,
  SessionPayload,
  signSession,
  verifySession,
} from "./jwt";
import { HttpError } from "@/lib/api-response";
import type { User } from "@prisma/client";

export const SESSION_COOKIE = "devhub_session";

/** Write the session cookie (httpOnly, secure in prod, SameSite=Lax). */
export async function createSession(payload: SessionPayload): Promise<void> {
  const token = await signSession(payload);
  cookies().set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: isProd(),
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
}

/** Clear the session cookie (logout). */
export function destroySession(): void {
  cookies().set(SESSION_COOKIE, "", {
    httpOnly: true,
    secure: isProd(),
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
}

/** Read + verify the session token from cookies. Returns the payload or null. */
export async function getSession(): Promise<SessionPayload | null> {
  const token = cookies().get(SESSION_COOKIE)?.value;
  if (!token) return null;
  return verifySession(token);
}

/**
 * Resolve the full authenticated user from the DB. Returns null if the session
 * is missing/invalid or the user no longer exists.
 */
export async function getCurrentUser(): Promise<User | null> {
  const session = await getSession();
  if (!session) return null;
  const user = await prisma.user.findUnique({ where: { id: session.sub } });
  return user;
}

/**
 * Like getCurrentUser but throws a 401 if unauthenticated. Use inside API
 * route handlers wrapped by `handle()`.
 */
export async function requireUser(): Promise<User> {
  const user = await getCurrentUser();
  if (!user) throw new HttpError(401, "Authentication required");
  return user;
}
