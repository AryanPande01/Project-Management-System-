import { prisma } from "@/lib/prisma";
import { handle, ok, fail } from "@/lib/api-response";
import { requireUser } from "@/lib/auth/session";
import { getOwnedProject } from "@/lib/modules/projects";
import { detectPlatform } from "@/lib/platform";
import { logActivity } from "@/lib/modules/activity";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Params = { params: { id: string } };

/**
 * POST /api/projects/:id/monitor — one-click "Monitor this URL" (feature L1).
 *
 * Turns a project's public URL(s) into registered Service(s), which the existing
 * monitoring engine then health-checks on schedule — giving response-time
 * history and automatic incident detection for free, with zero manual service
 * setup. Idempotent: a URL already registered as a service is skipped, so the
 * button can be pressed repeatedly without creating duplicates.
 */
export async function POST(_req: Request, { params }: Params) {
  return handle(async () => {
    const user = await requireUser();
    const project = await getOwnedProject(user.id, params.id);

    const targets: { url: string; type: "FRONTEND" | "BACKEND" }[] = [];
    if (project.frontendUrl) targets.push({ url: project.frontendUrl, type: "FRONTEND" });
    if (project.backendUrl) targets.push({ url: project.backendUrl, type: "BACKEND" });
    if (targets.length === 0) {
      return fail("This project has no frontend or backend URL to monitor.", 400);
    }

    // Skip URLs already registered as a service for this project.
    const existing = await prisma.service.findMany({
      where: { projectId: project.id },
      select: { url: true },
    });
    const existingUrls = new Set(existing.map((s) => s.url));

    let created = 0;
    for (const t of targets) {
      if (existingUrls.has(t.url)) continue;
      const provider = detectPlatform(t.url)?.name ?? null;
      await prisma.service.create({
        data: {
          userId: user.id,
          projectId: project.id,
          name: `${project.name} ${t.type === "FRONTEND" ? "Frontend" : "Backend"}`,
          type: t.type,
          url: t.url,
          provider,
          enabled: true,
        },
      });
      created++;
    }

    if (created > 0) {
      await logActivity({
        userId: user.id,
        projectId: project.id,
        type: "SERVICE",
        title: `Enabled monitoring for ${project.name}`,
        detail: `${created} service(s) now health-checked on schedule.`,
      });
    }

    return ok({ created, alreadyMonitored: targets.length - created });
  });
}
