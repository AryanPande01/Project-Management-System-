"use client";

import * as React from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { formatDistanceToNow } from "date-fns";
import { toast } from "sonner";
import { Github, GitCommit, GitPullRequest, RefreshCw, Star, GitFork, Link2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { EmptyState } from "@/components/shared/empty-state";
import { RowsSkeleton, Spinner } from "@/components/shared/loading";
import { Badge } from "@/components/ui/badge";
import { apiGet, apiPost } from "@/lib/api-client";

export function GithubTab({ projectId }: { projectId: string }) {
  const qc = useQueryClient();
  const [repoInput, setRepoInput] = React.useState("");

  const { data, isLoading } = useQuery({
    queryKey: ["project-github", projectId],
    queryFn: () => apiGet<any>(`/api/projects/${projectId}/github`),
  });
  const { data: ghStatus } = useQuery({
    queryKey: ["github-status"],
    queryFn: () => apiGet<any>("/api/github/status"),
  });

  const sync = useMutation({
    mutationFn: (body?: any) => apiPost(`/api/projects/${projectId}/github/sync`, body),
    onSuccess: () => {
      toast.success("Synced from GitHub");
      qc.invalidateQueries({ queryKey: ["project-github", projectId] });
      qc.invalidateQueries({ queryKey: ["project"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  if (isLoading) return <RowsSkeleton />;

  if (!data?.connected) {
    return (
      <div className="space-y-4">
        {!ghStatus?.connected && (
          <Card className="border-primary/30 bg-primary/5">
            <CardContent className="flex items-center justify-between gap-4 p-4">
              <div className="flex items-center gap-2 text-sm">
                <Github className="h-4 w-4" />
                Connect your GitHub account in Settings to link repositories.
              </div>
              <Button variant="outline" size="sm" asChild>
                <a href="/dashboard/settings">Go to Settings</a>
              </Button>
            </CardContent>
          </Card>
        )}
        <EmptyState
          icon={Link2}
          title="No repository connected"
          description={ghStatus?.connected ? "Link a GitHub repository to sync commits, branches, and pull requests." : "Connect GitHub first, then link a repository here."}
          action={
            ghStatus?.connected ? (
              <div className="flex items-center gap-2">
                <Input value={repoInput} onChange={(e) => setRepoInput(e.target.value)} placeholder="owner/repo" className="w-52" />
                <Button size="sm" disabled={!repoInput || sync.isPending} onClick={() => sync.mutate({ fullName: repoInput })}>
                  {sync.isPending ? <Spinner /> : <Link2 className="h-4 w-4" />} Connect
                </Button>
              </div>
            ) : undefined
          }
        />
      </div>
    );
  }

  const repo = data.repository;
  return (
    <div className="space-y-6">
      <Card>
        <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <Github className="h-8 w-8" />
            <div>
              <a href={repo.htmlUrl} target="_blank" rel="noreferrer" className="font-semibold hover:underline">
                {repo.fullName}
              </a>
              <p className="text-sm text-muted-foreground">{repo.description || "No description"}</p>
            </div>
          </div>
          <div className="flex items-center gap-4 text-sm text-muted-foreground">
            {repo.language && <Badge variant="secondary">{repo.language}</Badge>}
            <span className="flex items-center gap-1"><Star className="h-4 w-4" /> {repo.stars}</span>
            <span className="flex items-center gap-1"><GitFork className="h-4 w-4" /> {repo.forks}</span>
            <Button variant="outline" size="sm" onClick={() => sync.mutate(undefined)} disabled={sync.isPending}>
              {sync.isPending ? <Spinner /> : <RefreshCw className="h-4 w-4" />} Sync
            </Button>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base"><GitCommit className="h-4 w-4" /> Recent Commits</CardTitle>
          </CardHeader>
          <CardContent>
            {data.commits.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">No commits.</p>
            ) : (
              <div className="divide-y">
                {data.commits.map((c: any) => (
                  <a key={c.id} href={c.htmlUrl} target="_blank" rel="noreferrer" className="flex items-start gap-3 py-2 text-sm hover:bg-accent/50">
                    <code className="mt-0.5 rounded bg-muted px-1.5 py-0.5 font-mono text-xs">{c.shortSha}</code>
                    <div className="min-w-0 flex-1">
                      <p className="truncate">{c.message}</p>
                      <p className="text-xs text-muted-foreground">{c.authorName} · {formatDistanceToNow(new Date(c.authorDate), { addSuffix: true })}</p>
                    </div>
                  </a>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base"><GitPullRequest className="h-4 w-4" /> Pull Requests</CardTitle>
          </CardHeader>
          <CardContent>
            {data.pullRequests.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">No pull requests.</p>
            ) : (
              <div className="divide-y">
                {data.pullRequests.map((pr: any) => (
                  <a key={pr.id} href={pr.htmlUrl} target="_blank" rel="noreferrer" className="flex items-center gap-3 py-2 text-sm hover:bg-accent/50">
                    <PrBadge merged={pr.merged} state={pr.state} />
                    <span className="min-w-0 flex-1 truncate">#{pr.number} {pr.title}</span>
                    <span className="hidden shrink-0 text-xs text-muted-foreground sm:inline">{pr.author}</span>
                  </a>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function PrBadge({ merged, state }: { merged: boolean; state: string }) {
  const label = merged ? "Merged" : state === "open" ? "Open" : "Closed";
  const cls = merged ? "bg-[#8250df]/15 text-[#8250df]" : state === "open" ? "bg-success/15 text-success" : "bg-destructive/15 text-destructive";
  return <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium ${cls}`}>{label}</span>;
}
