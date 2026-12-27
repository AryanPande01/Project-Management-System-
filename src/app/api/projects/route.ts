import { prisma } from "@/lib/prisma";
import { handle, ok, created } from "@/lib/api-response";
import { requireUser } from "@/lib/auth/session";
import { createProjectSchema } from "@/lib/validations";
import { generateUniqueSlug } from "@/lib/modules/projects";
import { logActivity } from "@/lib/modules/activity";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/projects — list the current user's projects with summary counts. */
export async function GET() {
  return handle(async () => {
    const user = await requireUser();
    const projects = await prisma.project.findMany({
      where: { userId: user.id },
      orderBy: { updatedAt: "desc" },
      include: {
        repository: { select: { language: true, stars: true, fullName: true } },
        services: { select: { currentHealth: true } },
        _count: {
          select: { issues: true, features: true, services: true, incidents: true },
        },
      },
    });

    // Derive a headline health per project for the card badges.
    const withHealth = projects.map((p) => {
      const healths = p.services.map((s) => s.currentHealth);
      const headline = healths.includes("DOWN")
        ? "DOWN"
        : healths.includes("DEGRADED")
          ? "DEGRADED"
          : healths.length
            ? "HEALTHY"
            : "UNKNOWN";
      const { services, ...rest } = p;
      // `hasLiveUrl` tells the UI whether a live badge / "deployed" filter
      // applies; the live* fields carry the last probe result (feature B1).
      const hasLiveUrl = Boolean(p.frontendUrl || p.backendUrl);
      return { ...rest, headlineHealth: headline, hasLiveUrl };
    });

    return ok(withHealth);
  });
}

/** POST /api/projects — create a project. */
export async function POST(req: Request) {
  return handle(async () => {
    const user = await requireUser();
    const body = createProjectSchema.parse(await req.json());
    const slug = await generateUniqueSlug(user.id, body.name);

    const project = await prisma.project.create({
      data: {
        userId: user.id,
        name: body.name,
        slug,
        description: body.description ?? "",
        status: body.status ?? "PLANNING",
        techStack: body.techStack ?? [],
        color: body.color ?? "#6366f1",
        githubRepoUrl: body.githubRepoUrl || null,
        frontendUrl: body.frontendUrl || null,
        backendUrl: body.backendUrl || null,
        documentationUrl: body.documentationUrl || null,
      },
    });

    await logActivity({
      userId: user.id,
      projectId: project.id,
      type: "SYSTEM",
      title: `Created project ${project.name}`,
    });

    return created(project);
  });
}
