import { prisma } from "@/lib/prisma";
import { handle, ok } from "@/lib/api-response";
import { requireUser } from "@/lib/auth/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/search?q= — global search across projects, features, issues,
 * commits, pull requests, and incidents. Returns a flat, typed result list.
 */
export async function GET(req: Request) {
  return handle(async () => {
    const user = await requireUser();
    const { searchParams } = new URL(req.url);
    const q = (searchParams.get("q") || "").trim();
    if (q.length < 2) return ok({ results: [] });

    const uid = user.id;
    const contains = { contains: q, mode: "insensitive" as const };

    const [projects, features, issues, commits, pulls, incidents] = await Promise.all([
      prisma.project.findMany({
        where: { userId: uid, OR: [{ name: contains }, { description: contains }] },
        select: { id: true, name: true, slug: true, status: true },
        take: 5,
      }),
      prisma.feature.findMany({
        where: { project: { userId: uid }, title: contains },
        select: { id: true, title: true, status: true, project: { select: { name: true, slug: true } } },
        take: 5,
      }),
      prisma.issue.findMany({
        where: { project: { userId: uid }, OR: [{ title: contains }, { description: contains }] },
        select: { id: true, title: true, type: true, status: true, project: { select: { name: true, slug: true } } },
        take: 5,
      }),
      prisma.commit.findMany({
        where: { repository: { project: { userId: uid } }, message: contains },
        select: { shortSha: true, message: true, htmlUrl: true, repository: { select: { project: { select: { name: true, slug: true } } } } },
        take: 5,
      }),
      prisma.pullRequest.findMany({
        where: { repository: { project: { userId: uid } }, title: contains },
        select: { number: true, title: true, state: true, htmlUrl: true, repository: { select: { project: { select: { name: true, slug: true } } } } },
        take: 5,
      }),
      prisma.incident.findMany({
        where: { userId: uid, title: contains },
        select: { id: true, title: true, status: true, project: { select: { name: true, slug: true } } },
        take: 5,
      }),
    ]);

    const results = [
      ...projects.map((p) => ({ kind: "project", label: p.name, sub: `Project · ${p.status}`, href: `/dashboard/projects/${p.slug}` })),
      ...features.map((f) => ({ kind: "feature", label: f.title, sub: `Feature · ${f.project.name}`, href: `/dashboard/projects/${f.project.slug}?tab=features` })),
      ...issues.map((i) => ({ kind: "issue", label: i.title, sub: `${i.type} · ${i.project.name}`, href: `/dashboard/projects/${i.project.slug}?tab=issues` })),
      ...commits.map((c) => ({ kind: "commit", label: c.message, sub: `Commit ${c.shortSha} · ${c.repository.project.name}`, href: c.htmlUrl, external: true })),
      ...pulls.map((p) => ({ kind: "pull", label: p.title, sub: `PR #${p.number} · ${p.repository.project.name}`, href: p.htmlUrl, external: true })),
      ...incidents.map((i) => ({ kind: "incident", label: i.title, sub: `Incident · ${i.project.name}`, href: `/dashboard/incidents/${i.id}` })),
    ];

    return ok({ results });
  });
}
