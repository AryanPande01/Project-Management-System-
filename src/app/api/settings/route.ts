import { prisma } from "@/lib/prisma";
import { handle, ok } from "@/lib/api-response";
import { requireUser } from "@/lib/auth/session";
import { updateSettingsSchema } from "@/lib/validations";
import { publicFeatures } from "@/lib/env";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/settings — user profile + settings + feature availability. */
export async function GET() {
  return handle(async () => {
    const user = await requireUser();
    const settings = await prisma.userSettings.upsert({
      where: { userId: user.id },
      create: { userId: user.id },
      update: {},
    });
    return ok({
      profile: { name: user.name, email: user.email, avatarUrl: user.avatarUrl, isDemo: user.isDemo },
      settings,
      features: publicFeatures,
    });
  });
}

/** PATCH /api/settings — update profile name + monitoring/notification prefs. */
export async function PATCH(req: Request) {
  return handle(async () => {
    const user = await requireUser();
    const body = updateSettingsSchema.parse(await req.json());

    if (body.name) {
      await prisma.user.update({ where: { id: user.id }, data: { name: body.name } });
    }

    const { name, ...settingsFields } = body;
    const settings = await prisma.userSettings.upsert({
      where: { userId: user.id },
      create: { userId: user.id, ...settingsFields },
      update: settingsFields,
    });
    return ok(settings);
  });
}
