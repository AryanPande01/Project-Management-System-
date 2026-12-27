"use client";

import { useQuery } from "@tanstack/react-query";
import { apiGet } from "@/lib/api-client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CenteredSpinner } from "@/components/shared/loading";
import { CommitsBarChart, StatusPieChart, PieLegend, ResponseTimeChart } from "@/components/charts/charts";
import { formatDuration, formatPercent } from "@/lib/utils";
import { FEATURE_STATUS } from "@/lib/constants";

/** Project analytics: development velocity + deployment + reliability. */
export function AnalyticsTab({ projectId }: { projectId: string }) {
  const { data, isLoading } = useQuery({
    queryKey: ["project-analytics", projectId],
    queryFn: () => apiGet<any>(`/api/projects/${projectId}/analytics`),
  });

  if (isLoading || !data) return <CenteredSpinner label="Crunching analytics…" />;

  const featurePie = (data.features ?? []).map((f: any) => ({
    name: FEATURE_STATUS[f.status as keyof typeof FEATURE_STATUS]?.label ?? f.status,
    value: f.count,
  }));
  const firstUptime = data.uptime?.[0]?.windows ?? [];

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-4">
        <Metric label="Open / Closed issues" value={`${data.issues.open} / ${data.issues.closed}`} />
        <Metric label="Deployments" value={`${data.deployments.successful}✓ / ${data.deployments.failed}✗`} />
        <Metric label="Avg deploy time" value={data.deployments.avgDurationSec ? formatDuration(data.deployments.avgDurationSec) : "—"} />
        <Metric label="Total downtime" value={formatDuration(data.reliability.totalDowntimeSec)} />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-base">Commit activity (8 weeks)</CardTitle></CardHeader>
          <CardContent><CommitsBarChart data={data.commitsByWeek} /></CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-base">Feature status</CardTitle></CardHeader>
          <CardContent>
            <StatusPieChart data={featurePie} />
            <PieLegend data={featurePie} />
          </CardContent>
        </Card>
        {data.responseSeries?.length > 0 && (
          <Card className="lg:col-span-2">
            <CardHeader className="pb-2"><CardTitle className="text-base">Response time (24h)</CardTitle></CardHeader>
            <CardContent><ResponseTimeChart data={data.responseSeries} /></CardContent>
          </Card>
        )}
      </div>

      {firstUptime.length > 0 && (
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-base">Uptime</CardTitle></CardHeader>
          <CardContent>
            <div className="grid grid-cols-3 gap-4">
              {firstUptime.map((w: any) => (
                <div key={w.windowLabel} className="rounded-lg border p-4 text-center">
                  <p className="text-2xl font-semibold">{formatPercent(w.uptimePercent)}</p>
                  <p className="text-xs text-muted-foreground">{w.windowLabel} · {w.avgResponseMs ?? "—"}ms avg</p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <Card className="p-4">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 text-xl font-semibold">{value}</p>
    </Card>
  );
}
