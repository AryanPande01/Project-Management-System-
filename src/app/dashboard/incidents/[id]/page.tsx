"use client";

import * as React from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { format, formatDistanceToNow } from "date-fns";
import { toast } from "sonner";
import { ArrowLeft, Sparkles, Server } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { EnumBadge } from "@/components/ui/enum-badge";
import { HealthDot } from "@/components/ui/health-dot";
import { CenteredSpinner, Spinner } from "@/components/shared/loading";
import { apiGet, apiPost, apiPatch } from "@/lib/api-client";
import { formatDuration } from "@/lib/utils";

const STATUSES = ["INVESTIGATING", "IDENTIFIED", "MONITORING", "RESOLVED"];

export default function IncidentDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const qc = useQueryClient();

  const { data: incident, isLoading } = useQuery({
    queryKey: ["incident", id],
    queryFn: () => apiGet<any>(`/api/incidents/${id}`),
    retry: false,
  });

  const setStatus = useMutation({
    mutationFn: (status: string) => apiPatch(`/api/incidents/${id}`, { status }),
    onSuccess: () => { toast.success("Incident updated"); qc.invalidateQueries({ queryKey: ["incident", id] }); },
    onError: (e: Error) => toast.error(e.message),
  });

  const analyze = useMutation({
    mutationFn: () => apiPost<{ answer: string; mode: string }>(`/api/incidents/${id}/analyze`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["incident", id] }),
    onError: (e: Error) => toast.error(e.message),
  });

  if (isLoading) return <CenteredSpinner label="Loading incident…" />;
  if (!incident) return <p className="text-muted-foreground">Incident not found.</p>;

  return (
    <div className="space-y-6">
      <div>
        <Button variant="ghost" size="sm" onClick={() => router.back()} className="mb-2 -ml-2">
          <ArrowLeft className="h-4 w-4" /> Back
        </Button>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <HealthDot health={incident.status === "RESOLVED" ? "HEALTHY" : "DOWN"} pulse={incident.status !== "RESOLVED"} />
            <div>
              <h1 className="text-xl font-semibold">{incident.title}</h1>
              <p className="text-sm text-muted-foreground">
                <Link href={`/dashboard/projects/${incident.project?.slug}`} className="hover:underline">{incident.project?.name}</Link>
                {" · "}<span className="inline-flex items-center gap-1"><Server className="h-3 w-3" />{incident.service?.name}</span>
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <EnumBadge kind="severity" value={incident.severity} />
            <Select value={incident.status} onValueChange={(v) => setStatus.mutate(v)}>
              <SelectTrigger className="h-9 w-40"><SelectValue /></SelectTrigger>
              <SelectContent>
                {STATUSES.map((s) => <SelectItem key={s} value={s}>{s.charAt(0) + s.slice(1).toLowerCase()}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        </div>
      </div>

      {/* Meta */}
      <div className="grid gap-4 sm:grid-cols-4">
        <Meta label="Status" value={<EnumBadge kind="incident" value={incident.status} />} />
        <Meta label="Started" value={format(new Date(incident.startedAt), "MMM d, HH:mm")} />
        <Meta label="Last healthy" value={incident.lastSuccessfulCheckAt ? format(new Date(incident.lastSuccessfulCheckAt), "MMM d, HH:mm") : "—"} />
        <Meta
          label="Duration"
          value={incident.resolvedAt ? formatDuration(incident.durationSec) : formatDistanceToNow(new Date(incident.startedAt))}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Timeline */}
        <Card>
          <CardHeader className="pb-3"><CardTitle className="text-base">Timeline</CardTitle></CardHeader>
          <CardContent>
            <div className="relative space-y-4 before:absolute before:left-[5px] before:top-2 before:h-[calc(100%-1rem)] before:w-px before:bg-border">
              {incident.events.map((e: any) => (
                <div key={e.id} className="relative flex gap-3 pl-5">
                  <span className="absolute left-0 top-1.5 h-2.5 w-2.5 rounded-full bg-primary" />
                  <div>
                    <p className="text-sm">{e.message}</p>
                    <p className="text-xs text-muted-foreground">{format(new Date(e.createdAt), "HH:mm:ss · MMM d")}</p>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* AI analysis */}
        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0 pb-3">
            <CardTitle className="flex items-center gap-2 text-base"><Sparkles className="h-4 w-4 text-primary" /> AI Root-Cause Analysis</CardTitle>
            <Button size="sm" variant="outline" onClick={() => analyze.mutate()} disabled={analyze.isPending}>
              {analyze.isPending ? <Spinner /> : <Sparkles className="h-4 w-4" />}
              {incident.aiAnalysis ? "Re-analyze" : "Analyze"}
            </Button>
          </CardHeader>
          <CardContent>
            {incident.aiAnalysis ? (
              <div className="whitespace-pre-wrap text-sm text-muted-foreground">
                <AnalysisText text={incident.aiAnalysis} />
              </div>
            ) : (
              <p className="py-8 text-center text-sm text-muted-foreground">
                Run an analysis to correlate this incident with recent commits, deployments, and health history.
              </p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function Meta({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <Card className="p-4">
      <p className="text-xs text-muted-foreground">{label}</p>
      <div className="mt-1 text-sm font-medium">{value}</div>
    </Card>
  );
}

function AnalysisText({ text }: { text: string }) {
  return (
    <>
      {text.split("\n").map((line, i) => {
        const html = line
          .replace(/&/g, "&amp;").replace(/</g, "&lt;")
          .replace(/\*\*(.+?)\*\*/g, '<strong class="text-foreground">$1</strong>');
        return <span key={i} className="block" dangerouslySetInnerHTML={{ __html: html || "&nbsp;" }} />;
      })}
    </>
  );
}
