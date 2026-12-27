"use client";

import * as React from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { formatDistanceToNow } from "date-fns";
import { FolderKanban, Star, Bug, GitBranch, Search } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { EmptyState } from "@/components/shared/empty-state";
import { CardGridSkeleton } from "@/components/shared/loading";
import { EnumBadge } from "@/components/ui/enum-badge";
import { HealthDot } from "@/components/ui/health-dot";
import { ProjectFormDialog } from "@/components/projects/project-form-dialog";
import { ImportFromGithubDialog } from "@/components/github/import-dialog";
import { LiveBadge } from "@/components/projects/live-badge";
import { apiGet } from "@/lib/api-client";

interface ProjectCard {
  id: string;
  name: string;
  slug: string;
  description: string;
  status: string;
  techStack: string[];
  color: string;
  headlineHealth: string;
  updatedAt: string;
  repository: { language: string | null; stars: number; fullName: string } | null;
  _count: { issues: number; features: number; services: number };
  hasLiveUrl: boolean;
  liveStatus: string;
  liveResponseTimeMs: number | null;
}

export default function ProjectsPage() {
  const [q, setQ] = React.useState("");
  const { data, isLoading } = useQuery({
    queryKey: ["projects"],
    queryFn: () => apiGet<ProjectCard[]>("/api/projects"),
  });

  const filtered = (data ?? []).filter(
    (p) =>
      p.name.toLowerCase().includes(q.toLowerCase()) ||
      p.techStack.some((t) => t.toLowerCase().includes(q.toLowerCase())),
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Projects"
        description="All your software projects in one place"
        actions={
          <div className="flex items-center gap-2">
            <ImportFromGithubDialog />
            <ProjectFormDialog />
          </div>
        }
      />

      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filter projects…" className="pl-9" />
      </div>

      {isLoading ? (
        <CardGridSkeleton />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={FolderKanban}
          title={q ? "No matching projects" : "No projects yet"}
          description={q ? "Try a different search." : "Create your first project to start tracking development, deployments, and health."}
          action={!q && <ProjectFormDialog />}
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((p) => (
            <Link key={p.id} href={`/dashboard/projects/${p.slug}`}>
              <Card className="h-full transition-shadow hover:shadow-md">
                <CardContent className="p-5">
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-2.5">
                      <span
                        className="flex h-9 w-9 items-center justify-center rounded-lg text-sm font-semibold text-white"
                        style={{ backgroundColor: p.color }}
                      >
                        {p.name.slice(0, 2).toUpperCase()}
                      </span>
                      <div>
                        <p className="font-semibold leading-tight">{p.name}</p>
                        <EnumBadge kind="project" value={p.status} className="mt-1" />
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {p.hasLiveUrl && <LiveBadge status={p.liveStatus} responseMs={p.liveResponseTimeMs} />}
                      {p._count.services > 0 && <HealthDot health={p.headlineHealth} pulse={false} />}
                    </div>
                  </div>

                  <p className="mt-3 line-clamp-2 min-h-[2.5rem] text-sm text-muted-foreground">
                    {p.description || "No description"}
                  </p>

                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {p.techStack.slice(0, 4).map((t) => (
                      <span key={t} className="rounded bg-muted px-1.5 py-0.5 text-[11px] text-muted-foreground">
                        {t}
                      </span>
                    ))}
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t pt-3 text-xs text-muted-foreground">
                    <span className="flex items-center gap-3">
                      <span className="flex items-center gap-1">
                        <Bug className="h-3.5 w-3.5" /> {p._count.issues}
                      </span>
                      {p.repository && (
                        <>
                          <span className="flex items-center gap-1">
                            <Star className="h-3.5 w-3.5" /> {p.repository.stars}
                          </span>
                          {p.repository.language && (
                            <span className="flex items-center gap-1">
                              <GitBranch className="h-3.5 w-3.5" /> {p.repository.language}
                            </span>
                          )}
                        </>
                      )}
                    </span>
                    <span>{formatDistanceToNow(new Date(p.updatedAt), { addSuffix: true })}</span>
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
