"use client";

import * as React from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Plus, Bug, ExternalLink, Trash2, Github } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card } from "@/components/ui/card";
import { EnumBadge } from "@/components/ui/enum-badge";
import { EmptyState } from "@/components/shared/empty-state";
import { RowsSkeleton, Spinner } from "@/components/shared/loading";
import { apiGet, apiPost, apiPatch, apiDelete } from "@/lib/api-client";

const TYPES = ["BUG", "FEATURE", "IMPROVEMENT", "TASK", "SECURITY"];
const PRIORITIES = ["LOW", "MEDIUM", "HIGH", "CRITICAL"];
const STATUSES = ["OPEN", "IN_PROGRESS", "BLOCKED", "RESOLVED", "CLOSED"];

export function IssuesTab({ projectId }: { projectId: string }) {
  const qc = useQueryClient();
  const [statusFilter, setStatusFilter] = React.useState("ALL");
  const [priorityFilter, setPriorityFilter] = React.useState("ALL");
  const [q, setQ] = React.useState("");

  const { data, isLoading } = useQuery({
    queryKey: ["issues", projectId],
    queryFn: () => apiGet<any[]>(`/api/projects/${projectId}/issues`),
  });
  const invalidate = () => qc.invalidateQueries({ queryKey: ["issues", projectId] });

  const patch = useMutation({
    mutationFn: ({ id, data }: { id: string; data: any }) =>
      apiPatch(`/api/projects/${projectId}/issues/${id}`, data),
    onSuccess: invalidate,
  });
  const remove = useMutation({
    mutationFn: (id: string) => apiDelete(`/api/projects/${projectId}/issues/${id}`),
    onSuccess: () => { invalidate(); toast.success("Issue deleted"); },
  });

  const issues = (data ?? []).filter(
    (i) =>
      (statusFilter === "ALL" || i.status === statusFilter) &&
      (priorityFilter === "ALL" || i.priority === priorityFilter) &&
      (!q || i.title.toLowerCase().includes(q.toLowerCase())),
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search issues…" className="max-w-xs" />
        <FilterSelect value={statusFilter} onChange={setStatusFilter} options={STATUSES} allLabel="All statuses" />
        <FilterSelect value={priorityFilter} onChange={setPriorityFilter} options={PRIORITIES} allLabel="All priorities" />
        <div className="ml-auto">
          <IssueDialog projectId={projectId} onSaved={invalidate} />
        </div>
      </div>

      {isLoading ? (
        <RowsSkeleton />
      ) : issues.length === 0 ? (
        <EmptyState icon={Bug} title="No issues found" description="Create an issue or adjust your filters." action={<IssueDialog projectId={projectId} onSaved={invalidate} />} />
      ) : (
        <div className="space-y-2">
          {issues.map((i) => (
            <Card key={i.id} className="group flex flex-col gap-2 p-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="truncate font-medium">{i.title}</span>
                  {i.githubIssueUrl && (
                    <a href={i.githubIssueUrl} target="_blank" rel="noreferrer" className="text-muted-foreground hover:text-foreground">
                      <Github className="h-3.5 w-3.5" />
                    </a>
                  )}
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-1.5">
                  <EnumBadge kind="issueType" value={i.type} />
                  <EnumBadge kind="priority" value={i.priority} />
                  {i.assignee && <span className="text-xs text-muted-foreground">@{i.assignee}</span>}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Select value={i.status} onValueChange={(v) => patch.mutate({ id: i.id, data: { status: v } })}>
                  <SelectTrigger className="h-8 w-36"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {STATUSES.map((s) => (
                      <SelectItem key={s} value={s}>{s.replace("_", " ").toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase())}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <button onClick={() => remove.mutate(i.id)} aria-label="Delete" className="opacity-0 transition-opacity group-hover:opacity-100">
                  <Trash2 className="h-4 w-4 text-muted-foreground hover:text-destructive" />
                </button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

function FilterSelect({ value, onChange, options, allLabel }: { value: string; onChange: (v: string) => void; options: string[]; allLabel: string }) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger className="h-9 w-40"><SelectValue /></SelectTrigger>
      <SelectContent>
        <SelectItem value="ALL">{allLabel}</SelectItem>
        {options.map((o) => (
          <SelectItem key={o} value={o}>{o.replace("_", " ").toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase())}</SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function IssueDialog({ projectId, onSaved }: { projectId: string; onSaved: () => void }) {
  const [open, setOpen] = React.useState(false);
  const [type, setType] = React.useState("BUG");
  const [priority, setPriority] = React.useState("MEDIUM");
  const [syncToGithub, setSync] = React.useState(false);

  const create = useMutation({
    mutationFn: (values: any) => apiPost(`/api/projects/${projectId}/issues`, values),
    onSuccess: () => { toast.success("Issue created"); onSaved(); setOpen(false); },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm"><Plus className="h-4 w-4" /> New issue</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>Create issue</DialogTitle></DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            create.mutate({
              title: f.get("title"),
              description: f.get("description"),
              assignee: f.get("assignee") || null,
              type, priority, syncToGithub,
            });
          }}
          className="space-y-4"
        >
          <div className="space-y-1.5">
            <Label htmlFor="title">Title</Label>
            <Input id="title" name="title" placeholder="Fix authentication redirect" required />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="description">Description</Label>
            <Textarea id="description" name="description" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Type</Label>
              <Select value={type} onValueChange={setType}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{TYPES.map((t) => <SelectItem key={t} value={t}>{t.charAt(0) + t.slice(1).toLowerCase()}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Priority</Label>
              <Select value={priority} onValueChange={setPriority}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{PRIORITIES.map((p) => <SelectItem key={p} value={p}>{p.charAt(0) + p.slice(1).toLowerCase()}</SelectItem>)}</SelectContent>
              </Select>
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="assignee">Assignee (optional)</Label>
            <Input id="assignee" name="assignee" placeholder="username" />
          </div>
          <div className="flex items-center justify-between rounded-lg border p-3">
            <div className="flex items-center gap-2">
              <Github className="h-4 w-4" />
              <div>
                <p className="text-sm font-medium">Create on GitHub too</p>
                <p className="text-xs text-muted-foreground">Requires a connected repository</p>
              </div>
            </div>
            <Switch checked={syncToGithub} onCheckedChange={setSync} />
          </div>
          <DialogFooter>
            <Button type="submit" disabled={create.isPending}>
              {create.isPending && <Spinner />} Create issue
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
