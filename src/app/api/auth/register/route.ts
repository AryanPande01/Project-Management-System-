import { prisma } from "@/lib/prisma";
import { handle, created, fail } from "@/lib/api-response";
import { registerSchema } from "@/lib/validations";
import { hashPassword } from "@/lib/auth/password";
import { createSession } from "@/lib/auth/session";
import { rateLimit, clientIp } from "@/lib/security/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** POST /api/auth/register — create an account and start a session. */
export async function POST(req: Request) {
  return handle(async () => {
    const rl = rateLimit(`register:${clientIp(req)}`, 5, 10 * 60_000);
    if (!rl.ok) {
      return fail(`Too many attempts. Please wait ${rl.retryAfterSec}s and try again.`, 429);
    }

    const body = registerSchema.parse(await req.json());
    const email = body.email.toLowerCase();

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) return fail("An account with this email already exists", 409);

    const passwordHash = await hashPassword(body.password);
    const user = await prisma.user.create({
      data: {
        email,
        name: body.name,
        passwordHash,
        settings: { create: {} }, // defaults from schema
      },
    });

    await createSession({
      sub: user.id,
      email: user.email,
      name: user.name,
      isDemo: user.isDemo,
    });

    return created({
      id: user.id,
      email: user.email,
      name: user.name,
      isDemo: user.isDemo,
    });
  });
}
