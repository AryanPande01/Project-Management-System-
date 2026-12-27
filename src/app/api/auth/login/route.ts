import { prisma } from "@/lib/prisma";
import { handle, ok, fail } from "@/lib/api-response";
import { loginSchema } from "@/lib/validations";
import { verifyPassword } from "@/lib/auth/password";
import { createSession } from "@/lib/auth/session";
import { rateLimit, clientIp } from "@/lib/security/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** POST /api/auth/login — verify credentials and start a session. */
export async function POST(req: Request) {
  return handle(async () => {
    // Throttle brute-force attempts per client IP.
    const rl = rateLimit(`login:${clientIp(req)}`, 10, 5 * 60_000);
    if (!rl.ok) {
      return fail(`Too many attempts. Please wait ${rl.retryAfterSec}s and try again.`, 429);
    }

    const body = loginSchema.parse(await req.json());
    const email = body.email.toLowerCase();

    const user = await prisma.user.findUnique({ where: { email } });
    // Constant-ish response to avoid leaking which emails exist.
    if (!user || !(await verifyPassword(body.password, user.passwordHash))) {
      return fail("Invalid email or password", 401);
    }

    await createSession({
      sub: user.id,
      email: user.email,
      name: user.name,
      isDemo: user.isDemo,
    });

    return ok({
      id: user.id,
      email: user.email,
      name: user.name,
      isDemo: user.isDemo,
    });
  });
}
