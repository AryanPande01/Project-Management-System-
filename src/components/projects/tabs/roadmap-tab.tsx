"use client";

import * as React from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Plus, Milestone, CheckCircle2, Circle, CircleDot } from "lucide-react";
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
import { apiGet, apiPost, apiPatch } from "@/lib/api-client";
import { FEATURE_STATUS } from "@/lib/constants";

const MS_ICON: Record<string, any> = { COMPLETED: CheckCircle2, IN_PROGRESS: CircleDot, UPCOMING: Circle };

export function RoadmapTab({ projectId }: { projectId: string }) {
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: ["milestones", projectId],
    queryFn: () => apiGet<any[]>(`/api/projects/${projectId}/milestones`),
  });
  const invalidate = () => qc.invalidateQueries({ queryKey: ["milestones", projectId] });

  const advance = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      apiPatch(`/api/projects/${projectId}/milestones/${id}`, { status }),
    onSuccess: invalidate,
  });

  if (isLoading) return <RowsSkeleton />;
  const milestones = data ?? [];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">{milestones.length} milestone(s)</p>
        <MilestoneDialog projectId={projectId} onSaved={invalidate} />
      </div>

      {milestones.length === 0 ? (
        <EmptyState icon={Milestone} title="No roadmap yet" description="Add milestones to plan phases of work." action={<MilestoneDialog projectId={projectId} onSaved={invalidate} />} />
      ) : (
        <div className="relative space-y-4 before:absolute before:left-4 before:top-4 before:h-[calc(100%-2rem)] before:w-px before:bg-border">
          {milestones.map((m, idx) => {
            const Icon = MS_ICON[m.status] ?? Circle;
            const nextStatus = m.status === "UPCOMING" ? "IN_PROGRESS" : m.status === "IN_PROGRESS" ? "COMPLETED" : "UPCOMING";
            return (
              <div key={m.id} className="relative flex gap-4 pl-0">
                <span className="z-10 mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 border-background bg-card">
                  <Icon className={m.status === "COMPLETED" ? "h-5 w-5 text-success" : "h-5 w-5 text-muted-foreground"} />
                </span>
                <Card className="flex-1">
                  <CardContent className="p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-semibold text-muted-foreground">Phase {idx + 1}</span>
                          <h4 className="font-semibold">{m.title}</h4>
                          <EnumBadge kind="milestone" value={m.status} />
                        </div>
                        {m.description && <p className="mt-1 text-sm text-muted-foreground">{m.description}</p>}
                      </div>
                      <Button variant="ghost" size="sm" onClick={() => advance.mutate({ id: m.id, status: nextStatus })}>
                        Move →
                      </Button>
                    </div>
                    {(m.features?.length > 0 || m.issues?.length > 0) && (
                      <div className="mt-3 space-y-1 border-t pt-3">
                        {m.features?.map((f: any) => (
                          <div key={f.id} className="flex items-center gap-2 text-sm">
                            <span>{FEATURE_STATUS[f.status as keyof typeof FEATURE_STATUS]?.icon}</span>
                            {f.title}
                          </div>
                        ))}
                        {m.issues?.map((i: any) => (
                          <div key={i.id} className="flex items-center gap-2 text-sm text-muted-foreground">
                            <span>•</span> {i.title}
                          </div>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function MilestoneDialog({ projectId, onSaved }: { projectId: string; onSaved: () => void }) {
  const [open, setOpen] = React.useState(false);
  const [status, setStatus] = React.useState("UPCOMING");
  const create = useMutation({
    mutationFn: (values: any) => apiPost(`/api/projects/${projectId}/milestones`, values),
    onSuccess: () => { toast.success("Milestone added"); onSaved(); setOpen(false); },
    onError: (e: Error) => toast.error(e.message),
  });
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button size="sm"><Plus className="h-4 w-4" /> Add milestone</Button></DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>Add milestone</DialogTitle></DialogHeader>
        <form onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); create.mutate({ title: f.get("title"), description: f.get("description"), status }); }} className="space-y-4">
          <div className="space-y-1.5"><Label htmlFor="title">Title</Label><Input id="title" name="title" placeholder="Phase 1 — Authentication" required /></div>
          <div className="space-y-1.5"><Label htmlFor="description">Description</Label><Textarea id="description" name="description" /></div>
          <div className="space-y-1.5">
            <Label>Status</Label>
            <Select value={status} onValueChange={setStatus}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{["UPCOMING", "IN_PROGRESS", "COMPLETED"].map((s) => <SelectItem key={s} value={s}>{s.replace("_", " ").toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase())}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <DialogFooter><Button type="submit" disabled={create.isPending}>{create.isPending && <Spinner />} Add milestone</Button></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
