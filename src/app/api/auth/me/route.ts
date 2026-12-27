import { handle, ok, unauthorized } from "@/lib/api-response";
import { getCurrentUser } from "@/lib/auth/session";
import { publicFeatures } from "@/lib/env";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/auth/me — return the current user + public feature flags. */
export async function GET() {
  return handle(async () => {
    const user = await getCurrentUser();
    if (!user) return unauthorized();
    return ok({
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        avatarUrl: user.avatarUrl,
        isDemo: user.isDemo,
      },
      features: publicFeatures,
    });
  });
}
