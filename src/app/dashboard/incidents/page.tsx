"use client";

import * as React from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { formatDistanceToNow } from "date-fns";
import { ShieldCheck } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { Card } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { EnumBadge } from "@/components/ui/enum-badge";
import { HealthDot } from "@/components/ui/health-dot";
import { EmptyState } from "@/components/shared/empty-state";
import { RowsSkeleton } from "@/components/shared/loading";
import { apiGet } from "@/lib/api-client";
import { formatDuration } from "@/lib/utils";

export default function IncidentsPage() {
  const [filter, setFilter] = React.useState<"all" | "active">("all");
  const { data, isLoading } = useQuery({
    queryKey: ["incidents", "global", filter],
    queryFn: () => apiGet<any[]>(`/api/incidents${filter === "active" ? "?status=active" : ""}`),
    refetchInterval: 30_000,
  });

  return (
    <div className="space-y-6">
      <PageHeader title="Incidents" description="Service outages detected by health monitoring" />

      <Tabs value={filter} onValueChange={(v) => setFilter(v as any)}>
        <TabsList>
          <TabsTrigger value="all">All</TabsTrigger>
          <TabsTrigger value="active">Active</TabsTrigger>
        </TabsList>
      </Tabs>

      {isLoading ? (
        <RowsSkeleton />
      ) : !data || data.length === 0 ? (
        <EmptyState
          icon={ShieldCheck}
          title={filter === "active" ? "No active incidents" : "No incidents"}
          description="When a monitored service fails health checks repeatedly, DevHub opens an incident automatically and resolves it on recovery."
        />
      ) : (
        <div className="space-y-2">
          {data.map((i) => (
            <Link key={i.id} href={`/dashboard/incidents/${i.id}`}>
              <Card className="flex flex-col gap-2 p-4 transition-shadow hover:shadow-md sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-3">
                  <HealthDot health={i.status === "RESOLVED" ? "HEALTHY" : "DOWN"} pulse={i.status !== "RESOLVED"} />
                  <div>
                    <p className="font-medium">{i.title}</p>
                    <p className="text-xs text-muted-foreground">
                      {i.project?.name} · {i.service?.name} · started {formatDistanceToNow(new Date(i.startedAt), { addSuffix: true })}
                      {i.durationSec != null && ` · ${formatDuration(i.durationSec)}`}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <EnumBadge kind="severity" value={i.severity} />
                  <EnumBadge kind="incident" value={i.status} />
                </div>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
