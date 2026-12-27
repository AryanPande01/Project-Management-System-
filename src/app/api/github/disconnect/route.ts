import { prisma } from "@/lib/prisma";
import { handle, ok } from "@/lib/api-response";
import { requireUser } from "@/lib/auth/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** POST /api/github/disconnect — remove the stored GitHub connection. */
export async function POST() {
  return handle(async () => {
    const user = await requireUser();
    await prisma.githubConnection.deleteMany({ where: { userId: user.id } });
    return ok({ disconnected: true });
  });
}
