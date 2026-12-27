import { prisma } from "@/lib/prisma";
import { handle, ok } from "@/lib/api-response";
import { requireUser } from "@/lib/auth/session";
import { getOwnedProject } from "@/lib/modules/projects";
import { updateIssueSchema } from "@/lib/validations";
import { logActivity } from "@/lib/modules/activity";
import { pushIssueToGithub } from "@/lib/github/sync";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Params = { params: { id: string; issueId: string } };

/** PATCH /api/projects/:id/issues/:issueId */
export async function PATCH(req: Request, { params }: Params) {
  return handle(async () => {
    const user = await requireUser();
    await getOwnedProject(user.id, params.id);
    const body = updateIssueSchema.parse(await req.json());

    const existing = await prisma.issue.findFirst({
      where: { id: params.issueId, projectId: params.id },
    });
    if (!existing) return ok(null, 404);

    const issue = await prisma.issue.update({
      where: { id: params.issueId },
      data: {
        ...(body.title !== undefined ? { title: body.title } : {}),
        ...(body.description !== undefined ? { description: body.description } : {}),
        ...(body.type !== undefined ? { type: body.type } : {}),
        ...(body.priority !== undefined ? { priority: body.priority } : {}),
        ...(body.status !== undefined ? { status: body.status } : {}),
        ...(body.assignee !== undefined ? { assignee: body.assignee } : {}),
        ...(body.labels !== undefined ? { labels: body.labels } : {}),
        ...(body.dueDate !== undefined
          ? { dueDate: body.dueDate ? new Date(body.dueDate) : null }
          : {}),
        ...(body.milestoneId !== undefined ? { milestoneId: body.milestoneId } : {}),
      },
    });

    if (body.status && ["RESOLVED", "CLOSED"].includes(body.status) &&
        !["RESOLVED", "CLOSED"].includes(existing.status)) {
      await logActivity({
        userId: user.id,
        projectId: params.id,
        type: "ISSUE",
        title: `Issue ${body.status.toLowerCase()}: ${issue.title}`,
      });
    }

    // Optionally push to GitHub if requested and not already synced.
    if (body.syncToGithub && !issue.githubIssueNumber) {
      try {
        return ok(await pushIssueToGithub(user.id, issue.id));
      } catch (err) {
        console.error("[ISSUE_GITHUB_SYNC]", err);
      }
    }

    return ok(issue);
  });
}

/** DELETE /api/projects/:id/issues/:issueId */
export async function DELETE(_req: Request, { params }: Params) {
  return handle(async () => {
    const user = await requireUser();
    await getOwnedProject(user.id, params.id);
    await prisma.issue.deleteMany({
      where: { id: params.issueId, projectId: params.id },
    });
    return ok({ deleted: true });
  });
}
