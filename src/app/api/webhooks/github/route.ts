import { NextResponse } from "next/server";
import { verify } from "@octokit/webhooks-methods";
import { prisma } from "@/lib/prisma";
import { env, features } from "@/lib/env";
import { logActivity } from "@/lib/modules/activity";
import { createNotification } from "@/lib/modules/notifications";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/webhooks/github — receive GitHub webhook events.
 *
 * SECURITY: every payload is verified against GITHUB_WEBHOOK_SECRET using an
 * HMAC signature (x-hub-signature-256). Unverified payloads are rejected — we
 * never trust incoming webhook data blindly (per the product spec).
 *
 * Handled events: push, pull_request, issues, release, deployment. Each updates
 * the cached DB records and emits an activity entry + notification.
 */
export async function POST(req: Request) {
  const signature = req.headers.get("x-hub-signature-256") ?? "";
  const event = req.headers.get("x-github-event") ?? "";
  const rawBody = await req.text();

  // Verify signature. If no secret is configured, reject (fail closed).
  if (!features.githubWebhooks) {
    return NextResponse.json(
      { success: false, message: "Webhooks not configured" },
      { status: 503 },
    );
  }
  const valid = await verify(env.GITHUB_WEBHOOK_SECRET, rawBody, signature).catch(
    () => false,
  );
  if (!valid) {
    return NextResponse.json(
      { success: false, message: "Invalid signature" },
      { status: 401 },
    );
  }

  const payload = JSON.parse(rawBody);
  const repoFullName: string | undefined = payload?.repository?.full_name;
  if (!repoFullName) {
    return NextResponse.json({ success: true, data: { ignored: true } });
  }

  // Find which project(s) this repo is linked to.
  const repository = await prisma.repository.findFirst({
    where: { fullName: repoFullName },
    include: { project: { select: { id: true, userId: true, name: true } } },
  });
  if (!repository) {
    // We don't track this repo — acknowledge so GitHub stops retrying.
    return NextResponse.json({ success: true, data: { untracked: true } });
  }

  const { project } = repository;

  try {
    switch (event) {
      case "push":
        await handlePush(repository.id, project, payload);
        break;
      case "pull_request":
        await handlePullRequest(repository.id, project, payload);
        break;
      case "issues":
        await handleIssues(project, payload);
        break;
      case "release":
        await handleRelease(project, payload);
        break;
      case "deployment":
        await handleDeployment(project, payload);
        break;
      default:
        break;
    }
  } catch (err) {
    console.error("[GITHUB_WEBHOOK]", event, err);
    // Still 200 so GitHub doesn't hammer retries for a transient DB error.
  }

  return NextResponse.json({ success: true, data: { processed: event } });
}

async function handlePush(
  repositoryId: string,
  project: { id: string; userId: string; name: string },
  payload: any,
) {
  const commits: any[] = payload.commits ?? [];
  const branch = (payload.ref ?? "").replace("refs/heads/", "");
  for (const c of commits) {
    await prisma.commit.upsert({
      where: { repositoryId_sha: { repositoryId, sha: c.id } },
      create: {
        repositoryId,
        sha: c.id,
        shortSha: String(c.id).slice(0, 7),
        message: String(c.message ?? "").split("\n")[0].slice(0, 300),
        authorName: c.author?.name ?? c.author?.username ?? "unknown",
        authorDate: c.timestamp ? new Date(c.timestamp) : new Date(),
        htmlUrl: c.url ?? "",
        branch,
      },
      update: {},
    });
  }
  if (commits.length) {
    await logActivity({
      userId: project.userId,
      projectId: project.id,
      type: "COMMIT",
      title: `${commits.length} commit(s) pushed to ${branch}`,
      detail: commits[0]?.message?.split("\n")[0],
    });
    await createNotification({
      userId: project.userId,
      type: "GITHUB",
      title: `New push to ${project.name}`,
      message: `${commits.length} commit(s) on ${branch}: ${commits[0]?.message?.split("\n")[0] ?? ""}`,
      projectId: project.id,
    });
  }
}

async function handlePullRequest(
  repositoryId: string,
  project: { id: string; userId: string; name: string },
  payload: any,
) {
  const pr = payload.pull_request;
  if (!pr) return;
  await prisma.pullRequest.upsert({
    where: { repositoryId_number: { repositoryId, number: pr.number } },
    create: {
      repositoryId,
      number: pr.number,
      title: String(pr.title ?? "").slice(0, 300),
      state: pr.state,
      merged: Boolean(pr.merged_at),
      author: pr.user?.login ?? "unknown",
      htmlUrl: pr.html_url,
      headRef: pr.head?.ref,
      baseRef: pr.base?.ref,
      createdAt: new Date(pr.created_at),
      updatedAt: new Date(pr.updated_at),
      mergedAt: pr.merged_at ? new Date(pr.merged_at) : null,
      closedAt: pr.closed_at ? new Date(pr.closed_at) : null,
    },
    update: {
      state: pr.state,
      merged: Boolean(pr.merged_at),
      updatedAt: new Date(pr.updated_at),
      mergedAt: pr.merged_at ? new Date(pr.merged_at) : null,
      closedAt: pr.closed_at ? new Date(pr.closed_at) : null,
    },
  });
  await logActivity({
    userId: project.userId,
    projectId: project.id,
    type: "PULL_REQUEST",
    title: `PR #${pr.number} ${payload.action}: ${pr.title}`,
  });
}

async function handleIssues(
  project: { id: string; userId: string; name: string },
  payload: any,
) {
  const ghIssue = payload.issue;
  if (!ghIssue) return;
  // If this issue is already tracked (created via DevHub sync), update status.
  const existing = await prisma.issue.findFirst({
    where: { projectId: project.id, githubIssueNumber: ghIssue.number },
  });
  if (existing) {
    await prisma.issue.update({
      where: { id: existing.id },
      data: {
        status: ghIssue.state === "closed" ? "CLOSED" : existing.status,
        syncedAt: new Date(),
      },
    });
  }
  await logActivity({
    userId: project.userId,
    projectId: project.id,
    type: "ISSUE",
    title: `GitHub issue #${ghIssue.number} ${payload.action}: ${ghIssue.title}`,
  });
}

async function handleRelease(
  project: { id: string; userId: string; name: string },
  payload: any,
) {
  const release = payload.release;
  if (!release || payload.action !== "published") return;
  await createNotification({
    userId: project.userId,
    type: "GITHUB",
    title: `Release published: ${release.tag_name}`,
    message: `${project.name} — ${release.name ?? release.tag_name}`,
    projectId: project.id,
    link: release.html_url,
  });
  await logActivity({
    userId: project.userId,
    projectId: project.id,
    type: "SYSTEM",
    title: `Release ${release.tag_name} published`,
  });
}

async function handleDeployment(
  project: { id: string; userId: string; name: string },
  payload: any,
) {
  const deployment = payload.deployment;
  if (!deployment) return;
  await prisma.deployment.create({
    data: {
      userId: project.userId,
      projectId: project.id,
      serviceName: deployment.environment ?? "app",
      environment: deployment.environment ?? "production",
      status: "DEPLOYING",
      commitSha: deployment.sha ? String(deployment.sha).slice(0, 40) : null,
      branch: deployment.ref ?? null,
      provider: "github",
    },
  });
  await logActivity({
    userId: project.userId,
    projectId: project.id,
    type: "DEPLOYMENT",
    title: `Deployment triggered (${deployment.environment ?? "production"})`,
  });
}
