import { prisma } from "@/lib/prisma";
import { handle, ok, created } from "@/lib/api-response";
import { requireUser } from "@/lib/auth/session";
import { getOwnedProject } from "@/lib/modules/projects";
import { createDeploymentSchema } from "@/lib/validations";
import { logActivity } from "@/lib/modules/activity";
import { createNotification } from "@/lib/modules/notifications";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/deployments?projectId= — deployment history. */
export async function GET(req: Request) {
  return handle(async () => {
    const user = await requireUser();
    const { searchParams } = new URL(req.url);
    const projectId = searchParams.get("projectId") || undefined;

    const deployments = await prisma.deployment.findMany({
      where: { userId: user.id, ...(projectId ? { projectId } : {}) },
      orderBy: { startedAt: "desc" },
      take: 100,
      include: { project: { select: { name: true, slug: true, color: true } } },
    });
    return ok(deployments);
  });
}

/**
 * POST /api/deployments — record a deployment. In production this is typically
 * called by a CI/CD webhook, but the UI also allows manual entry for the demo.
 */
export async function POST(req: Request) {
  return handle(async () => {
    const user = await requireUser();
    const body = createDeploymentSchema.parse(await req.json());
    await getOwnedProject(user.id, body.projectId);

    const isTerminal = ["SUCCESSFUL", "FAILED", "CANCELLED"].includes(
      body.status ?? "QUEUED",
    );
    const deployment = await prisma.deployment.create({
      data: {
        userId: user.id,
        projectId: body.projectId,
        serviceName: body.serviceName,
        environment: body.environment ?? "production",
        status: body.status ?? "QUEUED",
        commitSha: body.commitSha ?? null,
        commitMessage: body.commitMessage ?? null,
        branch: body.branch ?? null,
        provider: body.provider ?? null,
        completedAt: isTerminal ? new Date() : null,
      },
    });

    await logActivity({
      userId: user.id,
      projectId: body.projectId,
      type: "DEPLOYMENT",
      title: `Deployment ${deployment.status.toLowerCase()}: ${deployment.serviceName}`,
      meta: { deploymentId: deployment.id, status: deployment.status },
    });

    if (deployment.status === "SUCCESSFUL" || deployment.status === "FAILED") {
      await createNotification({
        userId: user.id,
        type: "DEPLOYMENT",
        title:
          deployment.status === "SUCCESSFUL"
            ? `Deployment successful`
            : `Deployment failed`,
        message: `${deployment.serviceName} (${deployment.environment})`,
        projectId: body.projectId,
        link: `/dashboard/deployments`,
      });
    }

    return created(deployment);
  });
}
