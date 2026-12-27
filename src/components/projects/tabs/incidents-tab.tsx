"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { formatDistanceToNow } from "date-fns";
import { ShieldCheck } from "lucide-react";
import { Card } from "@/components/ui/card";
import { EnumBadge } from "@/components/ui/enum-badge";
import { HealthDot } from "@/components/ui/health-dot";
import { EmptyState } from "@/components/shared/empty-state";
import { RowsSkeleton } from "@/components/shared/loading";
import { apiGet } from "@/lib/api-client";
import { formatDuration } from "@/lib/utils";

/** Project-scoped incident history. */
export function IncidentsTab({ projectId }: { projectId: string }) {
  const { data, isLoading } = useQuery({
    queryKey: ["incidents", projectId],
    queryFn: () => apiGet<any[]>(`/api/incidents?projectId=${projectId}`),
    refetchInterval: 30_000,
  });

  if (isLoading) return <RowsSkeleton />;
  const incidents = data ?? [];

  if (incidents.length === 0)
    return <EmptyState icon={ShieldCheck} title="No incidents" description="When a monitored service fails health checks repeatedly, an incident appears here automatically." />;

  return (
    <div className="space-y-2">
      {incidents.map((i) => (
        <Link key={i.id} href={`/dashboard/incidents/${i.id}`}>
          <Card className="flex flex-col gap-2 p-3 transition-shadow hover:shadow-md sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2">
              <HealthDot health={i.status === "RESOLVED" ? "HEALTHY" : "DOWN"} pulse={i.status !== "RESOLVED"} />
              <div>
                <p className="font-medium">{i.title}</p>
                <p className="text-xs text-muted-foreground">
                  {i.service?.name} · started {formatDistanceToNow(new Date(i.startedAt), { addSuffix: true })}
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
  );
}
