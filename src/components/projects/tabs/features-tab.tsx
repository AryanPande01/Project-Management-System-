"use client";

import * as React from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Plus, ListChecks, Trash2 } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { EnumBadge } from "@/components/ui/enum-badge";
import { EmptyState } from "@/components/shared/empty-state";
import { RowsSkeleton, Spinner } from "@/components/shared/loading";
import { apiGet, apiPost, apiPatch, apiDelete } from "@/lib/api-client";
import { FEATURE_STATUS } from "@/lib/constants";

const STATUS_ORDER = ["IN_PROGRESS", "PLANNED", "COMPLETED", "CANCELLED"] as const;
const NEXT_STATUS: Record<string, string> = {
  PLANNED: "IN_PROGRESS",
  IN_PROGRESS: "COMPLETED",
  COMPLETED: "PLANNED",
  CANCELLED: "PLANNED",
};

export function FeaturesTab({ projectId }: { projectId: string }) {
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: ["features", projectId],
    queryFn: () => apiGet<any[]>(`/api/projects/${projectId}/features`),
  });

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["features", projectId] });
    qc.invalidateQueries({ queryKey: ["project", ] });
  };

  const updateStatus = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      apiPatch(`/api/projects/${projectId}/features/${id}`, { status }),
    onSuccess: invalidate,
    onError: (e: Error) => toast.error(e.message),
  });
  const remove = useMutation({
    mutationFn: (id: string) => apiDelete(`/api/projects/${projectId}/features/${id}`),
    onSuccess: () => { invalidate(); toast.success("Feature deleted"); },
    onError: (e: Error) => toast.error(e.message),
  });

  if (isLoading) return <RowsSkeleton />;
  const features = data ?? [];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">{features.length} feature(s)</p>
        <FeatureDialog projectId={projectId} onSaved={invalidate} />
      </div>

      {features.length === 0 ? (
        <EmptyState
          icon={ListChecks}
          title="No features yet"
          description="Track what's planned, in progress, and completed."
          action={<FeatureDialog projectId={projectId} onSaved={invalidate} />}
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {STATUS_ORDER.map((status) => {
            const items = features.filter((f) => f.status === status);
            return (
              <div key={status} className="space-y-2">
                <div className="flex items-center gap-2 px-1 text-sm font-medium">
                  <span>{FEATURE_STATUS[status].icon}</span>
                  {FEATURE_STATUS[status].label}
                  <span className="text-muted-foreground">({items.length})</span>
                </div>
                {items.map((f) => (
                  <Card key={f.id} className="group">
                    <CardContent className="p-3">
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-sm font-medium">{f.title}</p>
                        <button
                          onClick={() => remove.mutate(f.id)}
                          className="opacity-0 transition-opacity group-hover:opacity-100"
                          aria-label="Delete"
                        >
                          <Trash2 className="h-3.5 w-3.5 text-muted-foreground hover:text-destructive" />
                        </button>
                      </div>
                      {f.description && <p className="mt-1 text-xs text-muted-foreground">{f.description}</p>}
                      <div className="mt-2 flex items-center justify-between">
                        <EnumBadge kind="priority" value={f.priority} />
                        <button
                          onClick={() => updateStatus.mutate({ id: f.id, status: NEXT_STATUS[f.status] })}
                          className="text-xs text-primary hover:underline"
                        >
                          → {FEATURE_STATUS[NEXT_STATUS[f.status] as keyof typeof FEATURE_STATUS].label}
                        </button>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function FeatureDialog({ projectId, onSaved }: { projectId: string; onSaved: () => void }) {
  const [open, setOpen] = React.useState(false);
  const [priority, setPriority] = React.useState("MEDIUM");
  const [status, setStatus] = React.useState("PLANNED");

  const create = useMutation({
    mutationFn: (values: any) => apiPost(`/api/projects/${projectId}/features`, values),
    onSuccess: () => { toast.success("Feature added"); onSaved(); setOpen(false); },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm"><Plus className="h-4 w-4" /> Add feature</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>Add feature</DialogTitle></DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            create.mutate({ title: f.get("title"), description: f.get("description"), priority, status });
          }}
          className="space-y-4"
        >
          <div className="space-y-1.5">
            <Label htmlFor="title">Title</Label>
            <Input id="title" name="title" placeholder="Watchlist" required />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="description">Description</Label>
            <Textarea id="description" name="description" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Priority</Label>
              <Select value={priority} onValueChange={setPriority}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {["LOW", "MEDIUM", "HIGH", "CRITICAL"].map((p) => (
                    <SelectItem key={p} value={p}>{p.charAt(0) + p.slice(1).toLowerCase()}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Status</Label>
              <Select value={status} onValueChange={setStatus}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {["PLANNED", "IN_PROGRESS", "COMPLETED", "CANCELLED"].map((s) => (
                    <SelectItem key={s} value={s}>{FEATURE_STATUS[s as keyof typeof FEATURE_STATUS].label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button type="submit" disabled={create.isPending}>
              {create.isPending && <Spinner />} Add feature
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
