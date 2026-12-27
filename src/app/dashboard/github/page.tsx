"use client";

import * as React from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Github, Star, GitFork, Lock, CheckCircle2, KeyRound, LogOut, RefreshCw } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { EmptyState } from "@/components/shared/empty-state";
import { RowsSkeleton, Spinner } from "@/components/shared/loading";
import { ImportFromGithubDialog } from "@/components/github/import-dialog";
import { apiGet, apiPost } from "@/lib/api-client";

export default function GithubPage() {
  const qc = useQueryClient();
  const { data: status, isLoading } = useQuery({
    queryKey: ["github-status"],
    queryFn: () => apiGet<any>("/api/github/status"),
  });

  const disconnect = useMutation({
    mutationFn: () => apiPost("/api/github/disconnect"),
    onSuccess: () => {
      toast.success("GitHub disconnected");
      qc.invalidateQueries({ queryKey: ["github-status"] });
      qc.invalidateQueries({ queryKey: ["github-repos"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const syncAll = useMutation({
    mutationFn: () => apiPost<{ synced: number; failed: number }>("/api/github/sync-all"),
    onSuccess: (r) => {
      toast.success(
        `Synced ${r.synced} repositor${r.synced === 1 ? "y" : "ies"}${r.failed ? `, ${r.failed} failed` : ""}.`,
      );
      qc.invalidateQueries({ queryKey: ["projects"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  if (isLoading) return <div className="space-y-6"><PageHeader title="GitHub" /><RowsSkeleton /></div>;

  return (
    <div className="space-y-6">
      <PageHeader title="GitHub" description="Connect your account and browse repositories" />

      {status?.connected ? (
        <Card>
          <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              {status.connection?.avatarUrl ? (
                <img src={status.connection.avatarUrl} alt="" className="h-10 w-10 rounded-full" />
              ) : (
                <Github className="h-10 w-10" />
              )}
              <div>
                <p className="flex items-center gap-2 font-semibold">
                  {status.connection?.githubLogin}
                  <CheckCircle2 className="h-4 w-4 text-success" />
                </p>
                <p className="text-xs text-muted-foreground">
                  Connected via {status.connection?.tokenType === "oauth" ? "OAuth" : "Personal Access Token"}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Button variant="outline" onClick={() => syncAll.mutate()} disabled={syncAll.isPending} title="Re-sync commits & pull requests for every linked repo">
                {syncAll.isPending ? <Spinner /> : <RefreshCw className="h-4 w-4" />} Sync all
              </Button>
              <ImportFromGithubDialog />
              <Button variant="outline" onClick={() => disconnect.mutate()} disabled={disconnect.isPending}>
                {disconnect.isPending ? <Spinner /> : <LogOut className="h-4 w-4" />} Disconnect
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : (
        <ConnectCard oauthAvailable={status?.oauthAvailable} />
      )}

      {status?.connected && <ReposList />}
    </div>
  );
}

function ConnectCard({ oauthAvailable }: { oauthAvailable?: boolean }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Connect GitHub</CardTitle>
        <CardDescription>
          Sync commits, pull requests, and issues from your repositories. Tokens are stored securely on the server and never exposed to the browser.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-wrap gap-3">
        {oauthAvailable && (
          <Button asChild>
            <a href="/api/github/oauth/start"><Github className="h-4 w-4" /> Connect with GitHub</a>
          </Button>
        )}
        <PatDialog />
      </CardContent>
    </Card>
  );
}

function PatDialog() {
  const qc = useQueryClient();
  const [open, setOpen] = React.useState(false);
  const connect = useMutation({
    mutationFn: (token: string) => apiPost("/api/github/connect-pat", { token }),
    onSuccess: () => {
      toast.success("GitHub connected");
      qc.invalidateQueries({ queryKey: ["github-status"] });
      setOpen(false);
    },
    onError: (e: Error) => toast.error(e.message),
  });
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button variant="outline"><KeyRound className="h-4 w-4" /> Use access token</Button></DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>Connect with a Personal Access Token</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <p className="text-sm text-muted-foreground">
            Create a token at{" "}
            <a href="https://github.com/settings/tokens" target="_blank" rel="noreferrer" className="text-primary hover:underline">
              github.com/settings/tokens
            </a>{" "}
            with <code className="rounded bg-muted px-1 text-xs">repo</code> scope, then paste it below.
          </p>
          <form onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); connect.mutate(String(f.get("token"))); }} className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="token">Access token</Label>
              <Input id="token" name="token" type="password" placeholder="ghp_…" required />
            </div>
            <DialogFooter>
              <Button type="submit" disabled={connect.isPending}>{connect.isPending && <Spinner />} Connect</Button>
            </DialogFooter>
          </form>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function ReposList() {
  const { data, isLoading } = useQuery({
    queryKey: ["github-repos"],
    queryFn: () => apiGet<any>("/api/github/repos"),
  });
  if (isLoading) return <RowsSkeleton />;
  const repos = data?.repos ?? [];
  if (repos.length === 0)
    return <EmptyState icon={Github} title="No repositories found" description="This account has no accessible repositories." />;

  return (
    <Card>
      <CardHeader className="pb-3"><CardTitle className="text-base">Your repositories ({repos.length})</CardTitle></CardHeader>
      <CardContent>
        <div className="grid gap-2 sm:grid-cols-2">
          {repos.map((r: any) => (
            <a key={r.fullName} href={r.htmlUrl} target="_blank" rel="noreferrer" className="flex items-center justify-between rounded-lg border p-3 text-sm hover:bg-accent">
              <div className="min-w-0">
                <p className="flex items-center gap-1.5 truncate font-medium">
                  {r.name} {r.isPrivate && <Lock className="h-3 w-3 text-muted-foreground" />}
                </p>
                <p className="truncate text-xs text-muted-foreground">{r.description || "No description"}</p>
              </div>
              <div className="flex shrink-0 items-center gap-2 text-xs text-muted-foreground">
                {r.language && <Badge variant="secondary">{r.language}</Badge>}
                <span className="flex items-center gap-1"><Star className="h-3 w-3" />{r.stars}</span>
                <span className="flex items-center gap-1"><GitFork className="h-3 w-3" />{r.forks}</span>
              </div>
            </a>
          ))}
        </div>
        <p className="mt-3 text-xs text-muted-foreground">
          To link a repo to a project, open the project → GitHub tab → connect <code className="rounded bg-muted px-1">owner/repo</code>.
        </p>
      </CardContent>
    </Card>
  );
}
