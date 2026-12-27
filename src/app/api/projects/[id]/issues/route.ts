import { prisma } from "@/lib/prisma";
import { handle, ok, created } from "@/lib/api-response";
import { requireUser } from "@/lib/auth/session";
import { getOwnedProject } from "@/lib/modules/projects";
import { createIssueSchema } from "@/lib/validations";
import { logActivity } from "@/lib/modules/activity";
import { pushIssueToGithub } from "@/lib/github/sync";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Params = { params: { id: string } };

/** GET /api/projects/:id/issues?status=&type=&priority=&q= */
export async function GET(req: Request, { params }: Params) {
  return handle(async () => {
    const user = await requireUser();
    await getOwnedProject(user.id, params.id);
    const { searchParams } = new URL(req.url);
    const status = searchParams.get("status") || undefined;
    const type = searchParams.get("type") || undefined;
    const priority = searchParams.get("priority") || undefined;
    const q = searchParams.get("q") || undefined;

    const issues = await prisma.issue.findMany({
      where: {
        projectId: params.id,
        ...(status ? { status: status as any } : {}),
        ...(type ? { type: type as any } : {}),
        ...(priority ? { priority: priority as any } : {}),
        ...(q ? { title: { contains: q, mode: "insensitive" } } : {}),
      },
      orderBy: [{ createdAt: "desc" }],
    });
    return ok(issues);
  });
}

/** POST /api/projects/:id/issues — create, optionally syncing to GitHub. */
export async function POST(req: Request, { params }: Params) {
  return handle(async () => {
    const user = await requireUser();
    await getOwnedProject(user.id, params.id);
    const body = createIssueSchema.parse(await req.json());

    const issue = await prisma.issue.create({
      data: {
        projectId: params.id,
        title: body.title,
        description: body.description ?? "",
        type: body.type ?? "TASK",
        priority: body.priority ?? "MEDIUM",
        status: body.status ?? "OPEN",
        assignee: body.assignee ?? null,
        labels: body.labels ?? [],
        dueDate: body.dueDate ? new Date(body.dueDate) : null,
        milestoneId: body.milestoneId ?? null,
      },
    });

    await logActivity({
      userId: user.id,
      projectId: params.id,
      type: "ISSUE",
      title: `Issue opened: ${issue.title}`,
      meta: { issueId: issue.id, type: issue.type, priority: issue.priority },
    });

    // Optional one-way sync to GitHub (best-effort; won't fail issue creation).
    let synced = issue;
    if (body.syncToGithub) {
      try {
        synced = await pushIssueToGithub(user.id, issue.id);
      } catch (err) {
        console.error("[ISSUE_GITHUB_SYNC]", err);
      }
    }

    return created(synced);
  });
}
