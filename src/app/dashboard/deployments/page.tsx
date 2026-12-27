"use client";

import * as React from "react";
import Link from "next/link";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { formatDistanceToNow } from "date-fns";
import { toast } from "sonner";
import { Rocket, Globe, RefreshCw, ExternalLink, Radar } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { EnumBadge } from "@/components/ui/enum-badge";
import { EmptyState } from "@/components/shared/empty-state";
import { RowsSkeleton, Spinner } from "@/components/shared/loading";
import { LiveBadge } from "@/components/projects/live-badge";
import { apiGet, apiPost } from "@/lib/api-client";
import { formatDuration } from "@/lib/utils";
import { detectPlatform } from "@/lib/platform";

interface ProjectRow {
  id: string;
  name: string;
  slug: string;
  color: string;
  status: string;
  frontendUrl: string | null;
  backendUrl: string | null;
  hasLiveUrl: boolean;
  liveStatus: string;
  liveResponseTimeMs: number | null;
  liveCheckedAt: string | null;
}

export default function DeploymentsPage() {
  const qc = useQueryClient();
  const [deployedOnly, setDeployedOnly] = React.useState(false);

  const projectsQ = useQuery({
    queryKey: ["projects"],
    queryFn: () => apiGet<ProjectRow[]>("/api/projects"),
  });
  const deploymentsQ = useQuery({
    queryKey: ["deployments", "all"],
    queryFn: () => apiGet<any[]>("/api/deployments"),
  });

  const checkAll = useMutation({
    mutationFn: () => apiPost<{ checked: number; live: number; down: number }>("/api/projects/live-check-all"),
    onSuccess: (r) => {
      toast.success(`Checked ${r.checked} project(s) — ${r.live} live, ${r.down} down.`);
      qc.invalidateQueries({ queryKey: ["projects"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const withUrl = (projectsQ.data ?? []).filter((p) => p.hasLiveUrl);
  const shown = deployedOnly ? withUrl.filter((p) => p.status === "DEPLOYED") : withUrl;
  const liveCount = withUrl.filter((p) => p.liveStatus === "HEALTHY" || p.liveStatus === "DEGRADED").length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Deployments"
        description="Live status of your deployed projects and deployment history"
        actions={
          <Button onClick={() => checkAll.mutate()} disabled={checkAll.isPending || withUrl.length === 0}>
            {checkAll.isPending ? <Spinner /> : <RefreshCw className="h-4 w-4" />} Check all
          </Button>
        }
      />

      {/* ---- Live status of deployed projects (feature B2) ---- */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <Globe className="h-4 w-4" /> Deployment Status
            {withUrl.length > 0 && (
              <span className="text-xs font-normal text-muted-foreground">
                {liveCount}/{withUrl.length} live
              </span>
            )}
          </CardTitle>
          <div className="flex rounded-lg border p-0.5 text-xs">
            <button
              onClick={() => setDeployedOnly(false)}
              className={`rounded-md px-2.5 py-1 ${!deployedOnly ? "bg-accent font-medium" : "text-muted-foreground"}`}
            >
              All
            </button>
            <button
              onClick={() => setDeployedOnly(true)}
              className={`rounded-md px-2.5 py-1 ${deployedOnly ? "bg-accent font-medium" : "text-muted-foreground"}`}
            >
              Deployed only
            </button>
          </div>
        </CardHeader>
        <CardContent>
          {projectsQ.isLoading ? (
            <RowsSkeleton />
          ) : shown.length === 0 ? (
            <EmptyState
              icon={Globe}
              title={deployedOnly ? "No deployed projects" : "No projects with a live URL"}
              description="Add a frontend or backend URL to a project (or import a repo with a homepage) to track its live status here."
            />
          ) : (
            <div className="space-y-1.5">
              {shown.map((p) => (
                <ProjectLiveRow key={p.id} project={p} />
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* ---- Deployment history (existing) ---- */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <Rocket className="h-4 w-4" /> Deployment History
          </CardTitle>
        </CardHeader>
        <CardContent>
          {deploymentsQ.isLoading ? (
            <RowsSkeleton />
          ) : !deploymentsQ.data || deploymentsQ.data.length === 0 ? (
            <EmptyState icon={Rocket} title="No deployments yet" description="Deployments recorded on your projects (or via the /api/deployments webhook) show up here." />
          ) : (
            <div className="space-y-2">
              {deploymentsQ.data.map((d) => (
                <div key={d.id} className="flex flex-col gap-2 rounded-lg border p-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-center gap-3">
                    <span className="flex h-8 w-8 items-center justify-center rounded-lg text-xs font-semibold text-white" style={{ backgroundColor: d.project?.color ?? "#6366f1" }}>
                      {d.project?.name?.slice(0, 2).toUpperCase()}
                    </span>
                    <div>
                      <p className="font-medium">
                        <Link href={`/dashboard/projects/${d.project?.slug}`} className="hover:underline">{d.project?.name}</Link>
                        <span className="text-muted-foreground"> · {d.serviceName}</span>
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {d.environment}{d.commitSha ? ` · ${d.commitSha.slice(0, 7)}` : ""} · {formatDistanceToNow(new Date(d.startedAt), { addSuffix: true })}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    {d.durationSec != null && <span className="text-xs text-muted-foreground">{formatDuration(d.durationSec)}</span>}
                    <EnumBadge kind="deployment" value={d.status} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

/** One project row with its live URL, status, and an on-demand check button. */
function ProjectLiveRow({ project: p }: { project: ProjectRow }) {
  const qc = useQueryClient();
  const url = p.frontendUrl || p.backendUrl!;
  const platform = detectPlatform(url);
  const check = useMutation({
    mutationFn: () => apiPost(`/api/projects/${p.id}/live-check`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["projects"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const monitor = useMutation({
    mutationFn: () => apiPost<{ created: number; alreadyMonitored: number }>(`/api/projects/${p.id}/monitor`),
    onSuccess: (r) => {
      toast.success(
        r.created > 0
          ? `Monitoring enabled — ${r.created} service(s) now health-checked on schedule.`
          : "This project's URLs are already being monitored.",
      );
      qc.invalidateQueries({ queryKey: ["services"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <div className="flex items-center justify-between gap-3 rounded-lg border p-2.5 text-sm">
      <div className="flex min-w-0 items-center gap-3">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-xs font-semibold text-white" style={{ backgroundColor: p.color }}>
          {p.name.slice(0, 2).toUpperCase()}
        </span>
        <div className="min-w-0">
          <p className="flex items-center gap-2 font-medium">
            <Link href={`/dashboard/projects/${p.slug}`} className="truncate hover:underline">{p.name}</Link>
            <EnumBadge kind="project" value={p.status} />
          </p>
          <span className="flex items-center gap-2">
            <a href={url} target="_blank" rel="noreferrer" className="flex items-center gap-1 truncate text-xs text-muted-foreground hover:text-primary">
              {url.replace(/^https?:\/\//, "")} <ExternalLink className="h-3 w-3 shrink-0" />
            </a>
            {platform && (
              <span className="inline-flex shrink-0 items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: platform.color }} />
                {platform.name}
              </span>
            )}
          </span>
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-3">
        <div className="text-right">
          <LiveBadge status={p.liveStatus} responseMs={p.liveResponseTimeMs} />
          {p.liveCheckedAt && (
            <p className="mt-0.5 text-[10px] text-muted-foreground">
              {formatDistanceToNow(new Date(p.liveCheckedAt), { addSuffix: true })}
            </p>
          )}
        </div>
        <Button size="sm" variant="ghost" onClick={() => monitor.mutate()} disabled={monitor.isPending} title="Monitor this URL (adds it to Services for scheduled health checks + incidents)">
          {monitor.isPending ? <Spinner /> : <Radar className="h-4 w-4" />}
        </Button>
        <Button size="sm" variant="ghost" onClick={() => check.mutate()} disabled={check.isPending} aria-label="Check live status now">
          {check.isPending ? <Spinner /> : <RefreshCw className="h-4 w-4" />}
        </Button>
      </div>
    </div>
  );
}
