"use client";

import * as React from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useTheme } from "next-themes";
import { toast } from "sonner";
import { User, Activity, Bell, Palette, Sparkles, Github } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import { CenteredSpinner, Spinner } from "@/components/shared/loading";
import { apiGet, apiPatch } from "@/lib/api-client";

export default function SettingsPage() {
  const qc = useQueryClient();
  const { theme, setTheme } = useTheme();
  const { data, isLoading } = useQuery({ queryKey: ["settings"], queryFn: () => apiGet<any>("/api/settings") });

  const save = useMutation({
    mutationFn: (values: any) => apiPatch("/api/settings", values),
    onSuccess: () => { toast.success("Settings saved"); qc.invalidateQueries({ queryKey: ["settings"] }); },
    onError: (e: Error) => toast.error(e.message),
  });

  if (isLoading || !data) return <div className="space-y-6"><PageHeader title="Settings" /><CenteredSpinner /></div>;

  const s = data.settings;

  return (
    <div className="max-w-3xl space-y-6">
      <PageHeader title="Settings" description="Manage your account, monitoring, notifications, and appearance" />

      {/* Account */}
      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2 text-base"><User className="h-4 w-4" /> Account</CardTitle></CardHeader>
        <CardContent>
          <form
            onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); save.mutate({ name: f.get("name") }); }}
            className="flex flex-col gap-3 sm:flex-row sm:items-end"
          >
            <div className="flex-1 space-y-1.5">
              <Label htmlFor="name">Name</Label>
              <Input id="name" name="name" defaultValue={data.profile.name} />
            </div>
            <div className="flex-1 space-y-1.5">
              <Label>Email</Label>
              <Input value={data.profile.email} disabled />
            </div>
            <Button type="submit" disabled={save.isPending}>Save</Button>
          </form>
        </CardContent>
      </Card>

      {/* Monitoring */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base"><Activity className="h-4 w-4" /> Monitoring</CardTitle>
          <CardDescription>Tune how health checks detect and resolve incidents.</CardDescription>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              save.mutate({
                healthCheckIntervalSec: Number(f.get("healthCheckIntervalSec")),
                failureThreshold: Number(f.get("failureThreshold")),
                recoveryThreshold: Number(f.get("recoveryThreshold")),
                degradedLatencyMs: Number(f.get("degradedLatencyMs")),
              });
            }}
            className="grid gap-4 sm:grid-cols-2"
          >
            <NumField name="healthCheckIntervalSec" label="Check interval (seconds)" def={s.healthCheckIntervalSec} min={60} max={3600} />
            <NumField name="degradedLatencyMs" label="Degraded latency (ms)" def={s.degradedLatencyMs} min={200} max={10000} />
            <NumField name="failureThreshold" label="Failures before incident" def={s.failureThreshold} min={1} max={10} />
            <NumField name="recoveryThreshold" label="Successes before resolve" def={s.recoveryThreshold} min={1} max={10} />
            <div className="sm:col-span-2"><Button type="submit" disabled={save.isPending}>{save.isPending && <Spinner />} Save monitoring</Button></div>
          </form>
        </CardContent>
      </Card>

      {/* Notifications */}
      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2 text-base"><Bell className="h-4 w-4" /> Notifications</CardTitle></CardHeader>
        <CardContent className="space-y-1">
          <ToggleRow label="Incident alerts" desc="Service down / recovered" checked={s.notifyIncidents} onChange={(v) => save.mutate({ notifyIncidents: v })} />
          <Separator />
          <ToggleRow label="Deployment updates" desc="Successful / failed deployments" checked={s.notifyDeployments} onChange={(v) => save.mutate({ notifyDeployments: v })} />
          <Separator />
          <ToggleRow label="GitHub activity" desc="Pushes, PRs, releases" checked={s.notifyGithub} onChange={(v) => save.mutate({ notifyGithub: v })} />
        </CardContent>
      </Card>

      {/* Appearance */}
      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2 text-base"><Palette className="h-4 w-4" /> Appearance</CardTitle></CardHeader>
        <CardContent>
          <div className="flex gap-2">
            {["light", "dark", "system"].map((t) => (
              <Button key={t} variant={theme === t ? "default" : "outline"} size="sm" onClick={() => setTheme(t)}>
                {t.charAt(0).toUpperCase() + t.slice(1)}
              </Button>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* GitHub + AI info */}
      <div className="grid gap-6 sm:grid-cols-2">
        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2 text-base"><Github className="h-4 w-4" /> GitHub</CardTitle></CardHeader>
          <CardContent>
            <Button variant="outline" asChild><a href="/dashboard/github">Manage connection</a></Button>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2 text-base"><Sparkles className="h-4 w-4" /> AI</CardTitle></CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">
              Provider: <span className="font-medium text-foreground capitalize">{data.settings.aiProvider}</span>
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function NumField({ name, label, def, min, max }: { name: string; label: string; def: number; min: number; max: number }) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={name}>{label}</Label>
      <Input id={name} name={name} type="number" defaultValue={def} min={min} max={max} />
    </div>
  );
}

function ToggleRow({ label, desc, checked, onChange }: { label: string; desc: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex items-center justify-between py-2">
      <div>
        <p className="text-sm font-medium">{label}</p>
        <p className="text-xs text-muted-foreground">{desc}</p>
      </div>
      <Switch checked={checked} onCheckedChange={onChange} />
    </div>
  );
}
