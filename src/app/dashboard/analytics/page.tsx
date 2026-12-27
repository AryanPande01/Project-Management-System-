"use client";

import { useQuery } from "@tanstack/react-query";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatCard } from "@/components/shared/stat-card";
import { CenteredSpinner } from "@/components/shared/loading";
import { CommitsBarChart } from "@/components/charts/charts";
import { apiGet } from "@/lib/api-client";
import { formatDuration, formatPercent } from "@/lib/utils";
import { GitCommit, Rocket, ShieldCheck, Bug } from "lucide-react";

export default function AnalyticsPage() {
  const { data, isLoading } = useQuery({
    queryKey: ["analytics", "global"],
    queryFn: () => apiGet<any>("/api/analytics"),
  });

  if (isLoading || !data) return <div className="space-y-6"><PageHeader title="Analytics" /><CenteredSpinner /></div>;

  return (
    <div className="space-y-6">
      <PageHeader title="Analytics" description="Development velocity, deployments, and reliability across all projects" />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Commits (8 weeks)" value={data.development.totalCommits8w} icon={GitCommit} />
        <StatCard label="Deploy success rate" value={formatPercent(data.deployment.successRate, 0)} icon={Rocket} tone="success" />
        <StatCard label="Uptime (30d)" value={formatPercent(data.reliability.uptime30d)} icon={ShieldCheck} tone="success" />
        <StatCard label="Issues closed" value={data.development.issuesClosed} icon={Bug} />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-base">Commit activity (8 weeks)</CardTitle></CardHeader>
          <CardContent><CommitsBarChart data={data.development.commitsByWeek} /></CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-base">Deployment summary</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <Row label="Total deployments" value={data.deployment.total} />
            <Row label="Successful" value={data.deployment.successful} tone="success" />
            <Row label="Failed" value={data.deployment.failed} tone="danger" />
            <Row label="Avg duration" value={data.deployment.avgDurationSec ? formatDuration(data.deployment.avgDurationSec) : "—"} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-base">Reliability</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <Row label="Incidents" value={data.reliability.incidents} />
            <Row label="Total downtime" value={formatDuration(data.reliability.totalDowntimeSec)} />
            <Row label="Uptime (30d)" value={formatPercent(data.reliability.uptime30d)} tone="success" />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-base">Per-project</CardTitle></CardHeader>
          <CardContent>
            <div className="space-y-2">
              {data.perProject.map((p: any) => (
                <div key={p.name} className="flex items-center justify-between text-sm">
                  <span className="font-medium">{p.name}</span>
                  <span className="text-muted-foreground">
                    {p.issues} issues · {p.deployments} deploys · {p.incidents} incidents
                  </span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function Row({ label, value, tone }: { label: string; value: React.ReactNode; tone?: "success" | "danger" }) {
  return (
    <div className="flex items-center justify-between text-sm">
      <span className="text-muted-foreground">{label}</span>
      <span className={tone === "success" ? "font-semibold text-success" : tone === "danger" ? "font-semibold text-destructive" : "font-semibold"}>
        {value}
      </span>
    </div>
  );
}
