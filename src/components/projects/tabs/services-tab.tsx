"use client";

import * as React from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { formatDistanceToNow } from "date-fns";
import { toast } from "sonner";
import { Plus, Server, Activity, Trash2, ExternalLink } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { EnumBadge } from "@/components/ui/enum-badge";
import { HealthDot } from "@/components/ui/health-dot";
import { EmptyState } from "@/components/shared/empty-state";
import { RowsSkeleton, Spinner } from "@/components/shared/loading";
import { apiGet, apiPost, apiDelete } from "@/lib/api-client";
import { formatPercent } from "@/lib/utils";

const TYPES = ["FRONTEND", "BACKEND", "DATABASE", "WORKER", "OTHER"];

export function ServicesTab({ projectId }: { projectId: string }) {
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: ["services", projectId],
    queryFn: () => apiGet<any[]>(`/api/services?projectId=${projectId}`),
    refetchInterval: 30_000,
  });
  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["services", projectId] });
    qc.invalidateQueries({ queryKey: ["project"] });
  };

  const check = useMutation({
    mutationFn: (id: string) => apiPost(`/api/services/${id}/check`),
    onSuccess: (res: any) => { toast.success(`Checked: ${res.health}`); invalidate(); },
    onError: (e: Error) => toast.error(e.message),
  });
  const remove = useMutation({
    mutationFn: (id: string) => apiDelete(`/api/services/${id}`),
    onSuccess: () => { toast.success("Service removed"); invalidate(); },
    onError: (e: Error) => toast.error(e.message),
  });

  if (isLoading) return <RowsSkeleton />;
  const services = data ?? [];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">{services.length} service(s) monitored</p>
        <ServiceDialog projectId={projectId} onSaved={invalidate} />
      </div>

      {services.length === 0 ? (
        <EmptyState icon={Server} title="No services yet" description="Add a deployed service (frontend/backend) to start health monitoring." action={<ServiceDialog projectId={projectId} onSaved={invalidate} />} />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {services.map((s) => (
            <Card key={s.id} className="group">
              <CardContent className="p-4">
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-2">
                    <HealthDot health={s.currentHealth} />
                    <div>
                      <p className="font-medium">{s.name}</p>
                      <a href={s.url} target="_blank" rel="noreferrer" className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
                        {s.url.replace(/^https?:\/\//, "").slice(0, 40)} <ExternalLink className="h-3 w-3" />
                      </a>
                    </div>
                  </div>
                  <button onClick={() => remove.mutate(s.id)} className="opacity-0 transition-opacity group-hover:opacity-100" aria-label="Delete">
                    <Trash2 className="h-4 w-4 text-muted-foreground hover:text-destructive" />
                  </button>
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <EnumBadge kind="serviceType" value={s.type} />
                  <EnumBadge kind="health" value={s.currentHealth} />
                  {s.lastResponseTimeMs != null && (
                    <span className="text-xs text-muted-foreground">{s.lastResponseTimeMs}ms</span>
                  )}
                  <span className="text-xs text-muted-foreground">
                    {s.lastCheckedAt ? `checked ${formatDistanceToNow(new Date(s.lastCheckedAt), { addSuffix: true })}` : "never checked"}
                  </span>
                </div>
                <div className="mt-3 flex items-center justify-between">
                  <ServiceUptime serviceId={s.id} />
                  <Button variant="outline" size="sm" onClick={() => check.mutate(s.id)} disabled={check.isPending}>
                    {check.isPending ? <Spinner /> : <Activity className="h-4 w-4" />} Check now
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

function ServiceUptime({ serviceId }: { serviceId: string }) {
  const { data } = useQuery({
    queryKey: ["uptime", serviceId],
    queryFn: () => apiGet<any>(`/api/services/${serviceId}/uptime`),
  });
  const w = data?.windows?.[0];
  if (!w) return <span className="text-xs text-muted-foreground">—</span>;
  return (
    <span className="text-xs text-muted-foreground">
      <span className="font-semibold text-foreground">{formatPercent(w.uptimePercent, 1)}</span> uptime (24h)
    </span>
  );
}

function ServiceDialog({ projectId, onSaved }: { projectId: string; onSaved: () => void }) {
  const [open, setOpen] = React.useState(false);
  const [type, setType] = React.useState("BACKEND");
  const create = useMutation({
    mutationFn: (values: any) => apiPost("/api/services", values),
    onSuccess: () => { toast.success("Service added"); onSaved(); setOpen(false); },
    onError: (e: Error) => toast.error(e.message),
  });
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button size="sm"><Plus className="h-4 w-4" /> Add service</Button></DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>Add a service to monitor</DialogTitle></DialogHeader>
        <form onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); create.mutate({ projectId, name: f.get("name"), url: f.get("url"), healthCheckUrl: f.get("healthCheckUrl") || "", provider: f.get("provider") || undefined, type }); }} className="space-y-4">
          <div className="space-y-1.5"><Label htmlFor="name">Name</Label><Input id="name" name="name" placeholder="Backend API" required /></div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Type</Label>
              <Select value={type} onValueChange={setType}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{TYPES.map((t) => <SelectItem key={t} value={t}>{t.charAt(0) + t.slice(1).toLowerCase()}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5"><Label htmlFor="provider">Provider</Label><Input id="provider" name="provider" placeholder="Vercel, Render…" /></div>
          </div>
          <div className="space-y-1.5"><Label htmlFor="url">URL</Label><Input id="url" name="url" placeholder="https://api.example.com" required /></div>
          <div className="space-y-1.5"><Label htmlFor="healthCheckUrl">Health check URL (optional)</Label><Input id="healthCheckUrl" name="healthCheckUrl" placeholder="https://api.example.com/health" /></div>
          <DialogFooter><Button type="submit" disabled={create.isPending}>{create.isPending && <Spinner />} Add service</Button></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
