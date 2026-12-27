"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { formatDistanceToNow } from "date-fns";
import {
  FolderKanban,
  Github,
  ShieldCheck,
  AlertTriangle,
  Bug,
  Rocket,
  GitCommit,
  Activity,
  ArrowRight,
  ListChecks,
  Globe,
} from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/shared/empty-state";
import { CardGridSkeleton } from "@/components/shared/loading";
import { EnumBadge } from "@/components/ui/enum-badge";
import { HealthDot } from "@/components/ui/health-dot";
import { Button } from "@/components/ui/button";
import { apiGet } from "@/lib/api-client";
import { formatPercent } from "@/lib/utils";

interface DashboardData {
  stats: {
    totalProjects: number;
    connectedRepos: number;
    healthyServices: number;
    totalServices: number;
    downServices: number;
    activeIncidents: number;
    openIssues: number;
    recentDeployments: number;
    commitsThisWeek: number;
    overallUptime: number;
    liveProjects: number;
    totalDeployable: number;
  };
  recentActivity: any[];
  recentCommits: any[];
  recentDeployments: any[];
  activeIncidents: any[];
  projectHealth: any[];
  upcomingFeatures: any[];
  needsAttention: {
    kind: string;
    severity: "danger" | "warning";
    title: string;
    detail: string;
    link: string;
  }[];
}

export default function DashboardPage() {
  const { data, isLoading } = useQuery({
    queryKey: ["dashboard"],
    queryFn: () => apiGet<DashboardData>("/api/dashboard"),
    refetchInterval: 30_000,
  });

  if (isLoading || !data) {
    return (
      <div className="space-y-6">
        <PageHeader title="Dashboard" description="Your project operations at a glance" />
        <CardGridSkeleton count={6} />
      </div>
    );
  }

  const s = data.stats;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Dashboard"
        description="Your project operations at a glance"
        actions={
          <Button asChild>
            <Link href="/dashboard/projects">
              <FolderKanban className="h-4 w-4" /> Projects
            </Link>
          </Button>
        }
      />

      {/* Stat cards */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-3 xl:grid-cols-7">
        <StatCard label="Projects" value={s.totalProjects} icon={FolderKanban} />
        <StatCard label="Connected Repos" value={s.connectedRepos} icon={Github} />
        <StatCard
          label="Live"
          value={`${s.liveProjects}/${s.totalDeployable}`}
          icon={Globe}
          tone={s.totalDeployable > 0 && s.liveProjects === s.totalDeployable ? "success" : s.liveProjects > 0 ? "success" : "default"}
        />
        <StatCard
          label="Healthy Services"
          value={`${s.healthyServices}/${s.totalServices}`}
          icon={ShieldCheck}
          tone="success"
        />
        <StatCard
          label="Active Incidents"
          value={s.activeIncidents}
          icon={AlertTriangle}
          tone={s.activeIncidents > 0 ? "danger" : "default"}
        />
        <StatCard label="Open Issues" value={s.openIssues} icon={Bug} />
        <StatCard label="Commits (7d)" value={s.commitsThisWeek} icon={GitCommit} />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Left: activity + commits */}
        <div className="space-y-6 lg:col-span-2">
          {/* Needs Attention — prioritized feed of incidents, down projects, critical bugs */}
          {data.needsAttention.length > 0 && (
            <Card className="border-destructive/40 bg-destructive/5">
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base text-destructive">
                  <AlertTriangle className="h-4 w-4" /> Needs Attention
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {data.needsAttention.map((item, idx) => (
                  <Link
                    key={idx}
                    href={item.link}
                    className="flex items-center justify-between gap-3 rounded-lg border bg-background px-3 py-2 text-sm hover:bg-accent"
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <span
                        className="h-2 w-2 shrink-0 rounded-full"
                        style={{ backgroundColor: item.severity === "danger" ? "#ef4444" : "#f59e0b" }}
                      />
                      <span className="truncate font-medium">{item.title}</span>
                    </span>
                    <span className="shrink-0 text-xs text-muted-foreground">{item.detail}</span>
                  </Link>
                ))}
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <Activity className="h-4 w-4" /> Recent Activity
              </CardTitle>
            </CardHeader>
            <CardContent>
              {data.recentActivity.length === 0 ? (
                <EmptyState icon={Activity} title="No activity yet" description="Actions across your projects will show up here." />
              ) : (
                <div className="space-y-3">
                  {data.recentActivity.map((a) => (
                    <div key={a.id} className="flex items-start gap-3 text-sm">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate">{a.title}</p>
                        <p className="text-xs text-muted-foreground">
                          {a.project?.name ? `${a.project.name} · ` : ""}
                          {formatDistanceToNow(new Date(a.createdAt), { addSuffix: true })}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <GitCommit className="h-4 w-4" /> Recent Commits
              </CardTitle>
            </CardHeader>
            <CardContent>
              {data.recentCommits.length === 0 ? (
                <EmptyState icon={GitCommit} title="No commits synced" description="Connect a GitHub repository to a project to see commits." />
              ) : (
                <div className="divide-y">
                  {data.recentCommits.map((c, i) => (
                    <a
                      key={i}
                      href={c.htmlUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center gap-3 py-2 text-sm hover:bg-accent/50"
                    >
                      <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs">{c.shortSha}</code>
                      <span className="min-w-0 flex-1 truncate">{c.message}</span>
                      <span className="hidden shrink-0 text-xs text-muted-foreground sm:inline">
                        {c.author} · {formatDistanceToNow(new Date(c.date), { addSuffix: true })}
                      </span>
                    </a>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right: project health, deployments, features */}
        <div className="space-y-6">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Project Health</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {data.projectHealth.length === 0 ? (
                <EmptyState icon={FolderKanban} title="No projects yet" />
              ) : (
                data.projectHealth.map((p) => (
                  <Link
                    key={p.id}
                    href={`/dashboard/projects/${p.slug}`}
                    className="flex items-center justify-between rounded-lg px-2 py-1.5 text-sm hover:bg-accent"
                  >
                    <span className="flex items-center gap-2">
                      <HealthDot health={p.health} pulse={false} />
                      <span className="font-medium">{p.name}</span>
                    </span>
                    <span className="text-xs text-muted-foreground">{p.openIssues} issues</span>
                  </Link>
                ))
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <Rocket className="h-4 w-4" /> Recent Deployments
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {data.recentDeployments.length === 0 ? (
                <p className="py-4 text-center text-sm text-muted-foreground">No deployments recorded.</p>
              ) : (
                data.recentDeployments.map((d) => (
                  <div key={d.id} className="flex items-center justify-between text-sm">
                    <span className="min-w-0 truncate">
                      <span className="font-medium">{d.project?.name}</span>{" "}
                      <span className="text-muted-foreground">· {d.serviceName}</span>
                    </span>
                    <EnumBadge kind="deployment" value={d.status} />
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <ListChecks className="h-4 w-4" /> Upcoming Features
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {data.upcomingFeatures.length === 0 ? (
                <p className="py-4 text-center text-sm text-muted-foreground">Nothing planned.</p>
              ) : (
                data.upcomingFeatures.map((f) => (
                  <div key={f.id} className="flex items-center justify-between gap-2 text-sm">
                    <span className="min-w-0 truncate">{f.title}</span>
                    <EnumBadge kind="priority" value={f.priority} />
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          <Card className="bg-muted/30">
            <CardContent className="pt-5 text-center">
              <p className="text-3xl font-semibold">{formatPercent(s.overallUptime)}</p>
              <p className="text-xs text-muted-foreground">24h uptime across all services</p>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
