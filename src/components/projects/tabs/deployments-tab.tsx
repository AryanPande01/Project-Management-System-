"use client";

import * as React from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { formatDistanceToNow } from "date-fns";
import { toast } from "sonner";
import { Plus, Rocket } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { EnumBadge } from "@/components/ui/enum-badge";
import { EmptyState } from "@/components/shared/empty-state";
import { RowsSkeleton, Spinner } from "@/components/shared/loading";
import { apiGet, apiPost } from "@/lib/api-client";
import { formatDuration } from "@/lib/utils";

const STATUSES = ["QUEUED", "BUILDING", "DEPLOYING", "SUCCESSFUL", "FAILED", "CANCELLED"];

export function DeploymentsTab({ projectId }: { projectId: string }) {
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: ["deployments", projectId],
    queryFn: () => apiGet<any[]>(`/api/deployments?projectId=${projectId}`),
  });
  const invalidate = () => qc.invalidateQueries({ queryKey: ["deployments", projectId] });

  if (isLoading) return <RowsSkeleton />;
  const deployments = data ?? [];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">{deployments.length} deployment(s)</p>
        <DeploymentDialog projectId={projectId} onSaved={invalidate} />
      </div>
      {deployments.length === 0 ? (
        <EmptyState icon={Rocket} title="No deployments recorded" description="Record deployments manually, or POST to /api/deployments from your CI/CD pipeline." action={<DeploymentDialog projectId={projectId} onSaved={invalidate} />} />
      ) : (
        <div className="space-y-2">
          {deployments.map((d) => (
            <Card key={d.id} className="flex flex-col gap-2 p-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-medium">{d.serviceName}</span>
                  <span className="text-xs text-muted-foreground">{d.environment}</span>
                  {d.commitSha && <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs">{d.commitSha.slice(0, 7)}</code>}
                </div>
                {d.commitMessage && <p className="text-xs text-muted-foreground">{d.commitMessage}</p>}
              </div>
              <div className="flex items-center gap-3">
                <span className="text-xs text-muted-foreground">
                  {d.durationSec ? formatDuration(d.durationSec) + " · " : ""}
                  {formatDistanceToNow(new Date(d.startedAt), { addSuffix: true })}
                </span>
                <EnumBadge kind="deployment" value={d.status} />
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

function DeploymentDialog({ projectId, onSaved }: { projectId: string; onSaved: () => void }) {
  const [open, setOpen] = React.useState(false);
  const [status, setStatus] = React.useState("SUCCESSFUL");
  const create = useMutation({
    mutationFn: (values: any) => apiPost("/api/deployments", values),
    onSuccess: () => { toast.success("Deployment recorded"); onSaved(); setOpen(false); },
    onError: (e: Error) => toast.error(e.message),
  });
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button size="sm"><Plus className="h-4 w-4" /> Record deployment</Button></DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>Record a deployment</DialogTitle></DialogHeader>
        <form onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); create.mutate({ projectId, serviceName: f.get("serviceName"), environment: f.get("environment") || "production", commitSha: f.get("commitSha") || null, commitMessage: f.get("commitMessage") || null, branch: f.get("branch") || null, provider: f.get("provider") || null, status }); }} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5"><Label htmlFor="serviceName">Service</Label><Input id="serviceName" name="serviceName" placeholder="Backend API" required /></div>
            <div className="space-y-1.5"><Label htmlFor="environment">Environment</Label><Input id="environment" name="environment" defaultValue="production" /></div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5"><Label htmlFor="commitSha">Commit SHA</Label><Input id="commitSha" name="commitSha" placeholder="abc1234" /></div>
            <div className="space-y-1.5"><Label htmlFor="branch">Branch</Label><Input id="branch" name="branch" placeholder="main" /></div>
          </div>
          <div className="space-y-1.5"><Label htmlFor="commitMessage">Commit message</Label><Input id="commitMessage" name="commitMessage" /></div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Status</Label>
              <Select value={status} onValueChange={setStatus}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{STATUSES.map((s) => <SelectItem key={s} value={s}>{s.charAt(0) + s.slice(1).toLowerCase()}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5"><Label htmlFor="provider">Provider</Label><Input id="provider" name="provider" placeholder="Vercel" /></div>
          </div>
          <DialogFooter><Button type="submit" disabled={create.isPending}>{create.isPending && <Spinner />} Record</Button></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
