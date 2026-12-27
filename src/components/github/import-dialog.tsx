"use client";

import * as React from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Github, Check, Star, Lock, Search, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogTrigger,
} from "@/components/ui/dialog";
import { RowsSkeleton, Spinner } from "@/components/shared/loading";
import { apiGet, apiPost } from "@/lib/api-client";
import { cn } from "@/lib/utils";

interface Repo {
  fullName: string;
  name: string;
  description: string | null;
  language: string | null;
  stars: number;
  isPrivate: boolean;
  imported: boolean;
}

/**
 * Import-from-GitHub dialog (feature A1 + A2). Lists the connected account's
 * repositories with multi-select; importing creates a project per selected repo
 * and syncs its commits + PRs. Already-imported repos are shown disabled.
 */
export function ImportFromGithubDialog({ trigger }: { trigger?: React.ReactNode }) {
  const qc = useQueryClient();
  const [open, setOpen] = React.useState(false);
  const [q, setQ] = React.useState("");
  const [selected, setSelected] = React.useState<Set<string>>(new Set());

  const { data, isLoading } = useQuery({
    queryKey: ["github-repos"],
    queryFn: () => apiGet<{ connected: boolean; repos: Repo[] }>("/api/github/repos"),
    enabled: open,
  });

  const connected = data?.connected ?? false;
  const repos = React.useMemo(() => data?.repos ?? [], [data]);
  const filtered = repos.filter(
    (r) =>
      r.fullName.toLowerCase().includes(q.toLowerCase()) ||
      (r.language ?? "").toLowerCase().includes(q.toLowerCase()),
  );
  const importable = filtered.filter((r) => !r.imported);
  const allSelected = importable.length > 0 && importable.every((r) => selected.has(r.fullName));

  function toggle(fullName: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      next.has(fullName) ? next.delete(fullName) : next.add(fullName);
      return next;
    });
  }

  function toggleAll() {
    setSelected((prev) => {
      if (allSelected) return new Set();
      const next = new Set(prev);
      importable.forEach((r) => next.add(r.fullName));
      return next;
    });
  }

  const importMut = useMutation({
    mutationFn: (repoNames: string[]) =>
      apiPost<{ created: number; skipped: number; failed: number }>("/api/github/import", {
        repos: repoNames,
      }),
    onSuccess: (res) => {
      const parts = [`${res.created} imported`];
      if (res.skipped) parts.push(`${res.skipped} skipped`);
      if (res.failed) parts.push(`${res.failed} failed`);
      toast.success(`Import complete — ${parts.join(", ")}.`);
      qc.invalidateQueries({ queryKey: ["projects"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      qc.invalidateQueries({ queryKey: ["github-repos"] });
      setSelected(new Set());
      setOpen(false);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {trigger ?? (
          <Button variant="outline">
            <Github className="h-4 w-4" /> Import from GitHub
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="max-w-xl overflow-x-hidden">
        <DialogHeader>
          <DialogTitle>Import projects from GitHub</DialogTitle>
          <DialogDescription>
            Select repositories to turn into projects. Each one is linked and its
            commits &amp; pull requests are synced automatically.
          </DialogDescription>
        </DialogHeader>

        {isLoading ? (
          <RowsSkeleton />
        ) : !connected ? (
          <div className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
            <Github className="mx-auto mb-2 h-8 w-8 opacity-60" />
            GitHub isn&apos;t connected yet. Open the{" "}
            <a href="/dashboard/github" className="text-primary hover:underline">
              GitHub page
            </a>{" "}
            and connect with a Personal Access Token first.
          </div>
        ) : (
          <div className="min-w-0 space-y-3">
            <div className="flex items-center gap-2">
              <div className="relative min-w-0 flex-1">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filter repositories…" className="pl-9" />
              </div>
              <Button type="button" variant="ghost" size="sm" onClick={toggleAll} disabled={importable.length === 0} className="shrink-0">
                {allSelected ? "Clear" : "Select all"}
              </Button>
            </div>

            <div className="max-h-[50vh] min-w-0 space-y-1.5 overflow-y-auto overflow-x-hidden pr-1">
              {filtered.length === 0 ? (
                <p className="py-6 text-center text-sm text-muted-foreground">No repositories match.</p>
              ) : (
                filtered.map((r) => {
                  const isSelected = selected.has(r.fullName);
                  return (
                    <button
                      type="button"
                      key={r.fullName}
                      disabled={r.imported}
                      onClick={() => toggle(r.fullName)}
                      className={cn(
                        "flex w-full min-w-0 items-center gap-3 rounded-lg border p-2.5 text-left text-sm transition-colors",
                        r.imported && "cursor-not-allowed opacity-60",
                        isSelected ? "border-primary bg-primary/5" : "hover:bg-accent",
                      )}
                    >
                      <span
                        className={cn(
                          "flex h-5 w-5 shrink-0 items-center justify-center rounded border",
                          isSelected ? "border-primary bg-primary text-primary-foreground" : "border-muted-foreground/40",
                        )}
                      >
                        {isSelected && <Check className="h-3.5 w-3.5" />}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="flex min-w-0 items-center gap-1.5 font-medium">
                          <span className="truncate">{r.fullName}</span>
                          {r.isPrivate && <Lock className="h-3 w-3 shrink-0 text-muted-foreground" />}
                        </p>
                        <p className="truncate text-xs text-muted-foreground">{r.description || "No description"}</p>
                      </div>
                      <div className="flex shrink-0 items-center gap-2 text-xs text-muted-foreground">
                        {r.imported ? (
                          <Badge variant="secondary">Imported</Badge>
                        ) : (
                          <>
                            {r.language && <Badge variant="secondary" className="hidden sm:inline-flex">{r.language}</Badge>}
                            <span className="flex items-center gap-1">
                              <Star className="h-3 w-3" />
                              {r.stars}
                            </span>
                          </>
                        )}
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        )}

        <DialogFooter>
          <Button
            onClick={() => importMut.mutate(Array.from(selected))}
            disabled={selected.size === 0 || importMut.isPending}
          >
            {importMut.isPending ? <Spinner /> : <Download className="h-4 w-4" />}
            Import {selected.size > 0 ? `${selected.size} ` : ""}
            {selected.size === 1 ? "project" : "projects"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
