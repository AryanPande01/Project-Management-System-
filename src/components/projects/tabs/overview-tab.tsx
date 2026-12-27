"use client";

import { useQuery } from "@tanstack/react-query";
import { formatDistanceToNow } from "date-fns";
import { Activity, Bug, ListChecks, Server, Rocket, AlertTriangle } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/shared/empty-state";
import { apiGet } from "@/lib/api-client";

/** Project overview: key counts + recent activity timeline. */
export function OverviewTab({ project, onTab }: { project: any; onTab: (t: string) => void }) {
  const { data: activity } = useQuery({
    queryKey: ["project-activity", project.id],
    queryFn: () => apiGet<any[]>(`/api/projects/${project.id}/activity?limit=25`),
  });

  const counts = project._count ?? {};
  const cards = [
    { label: "Features", value: counts.features ?? 0, icon: ListChecks, tab: "features" },
    { label: "Issues", value: counts.issues ?? 0, icon: Bug, tab: "issues" },
    { label: "Services", value: counts.services ?? 0, icon: Server, tab: "services" },
    { label: "Deployments", value: counts.deployments ?? 0, icon: Rocket, tab: "deployments" },
    { label: "Incidents", value: counts.incidents ?? 0, icon: AlertTriangle, tab: "incidents" },
  ];

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <div className="space-y-6 lg:col-span-2">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          {cards.map((c) => (
            <button
              key={c.label}
              onClick={() => onTab(c.tab)}
              className="rounded-xl border bg-card p-4 text-left transition-shadow hover:shadow-md"
            >
              <c.icon className="h-4 w-4 text-muted-foreground" />
              <p className="mt-2 text-2xl font-semibold">{c.value}</p>
              <p className="text-xs text-muted-foreground">{c.label}</p>
            </button>
          ))}
        </div>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <Activity className="h-4 w-4" /> Activity Timeline
            </CardTitle>
          </CardHeader>
          <CardContent>
            {!activity || activity.length === 0 ? (
              <EmptyState icon={Activity} title="No activity yet" description="Commits, deployments, incidents and feature updates appear here." />
            ) : (
              <div className="relative space-y-4 before:absolute before:left-[7px] before:top-2 before:h-[calc(100%-1rem)] before:w-px before:bg-border">
                {activity.map((a) => (
                  <div key={a.id} className="relative flex gap-4 pl-6">
                    <span className="absolute left-0 top-1 h-3.5 w-3.5 rounded-full border-2 border-background bg-primary" />
                    <div>
                      <p className="text-sm">{a.title}</p>
                      {a.detail && <p className="text-xs text-muted-foreground">{a.detail}</p>}
                      <p className="text-xs text-muted-foreground">
                        {formatDistanceToNow(new Date(a.createdAt), { addSuffix: true })}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="space-y-6">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <Detail label="Status" value={project.status} />
            <Detail label="Created" value={new Date(project.createdAt).toLocaleDateString()} />
            <Detail label="Updated" value={formatDistanceToNow(new Date(project.updatedAt), { addSuffix: true })} />
            <Detail label="Repository" value={project.repository?.fullName ?? "Not connected"} />
            {project.repository && (
              <>
                <Detail label="Language" value={project.repository.language ?? "—"} />
                <Detail label="Stars" value={String(project.repository.stars)} />
              </>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="text-muted-foreground">{label}</span>
      <span className="truncate font-medium">{value}</span>
    </div>
  );
}
