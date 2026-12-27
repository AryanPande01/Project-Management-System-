"use client";

import * as React from "react";
import Link from "next/link";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { formatDistanceToNow } from "date-fns";
import { Bell, CheckCheck } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { EmptyState } from "@/components/shared/empty-state";
import { RowsSkeleton } from "@/components/shared/loading";
import { apiGet, apiPost } from "@/lib/api-client";
import { NOTIFICATION_TYPE } from "@/lib/constants";
import { cn } from "@/lib/utils";

const CATEGORIES = ["ALL", "INCIDENT", "DEPLOYMENT", "GITHUB", "PROJECT", "AI", "SYSTEM"];

export default function NotificationsPage() {
  const qc = useQueryClient();
  const [category, setCategory] = React.useState("ALL");

  const { data, isLoading } = useQuery({
    queryKey: ["notifications", "page", category],
    queryFn: () => apiGet<{ items: any[]; unread: number }>(`/api/notifications${category !== "ALL" ? `?type=${category}` : ""}`),
    refetchInterval: 20_000,
  });

  const markAll = useMutation({
    mutationFn: () => apiPost("/api/notifications/read-all"),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["notifications"] }),
  });
  const markOne = useMutation({
    mutationFn: (id: string) => apiPost(`/api/notifications/${id}/read`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["notifications"] }),
  });

  const items = data?.items ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Notifications"
        description="Incidents, deployments, GitHub activity, and more"
        actions={
          (data?.unread ?? 0) > 0 ? (
            <Button variant="outline" onClick={() => markAll.mutate()}>
              <CheckCheck className="h-4 w-4" /> Mark all read
            </Button>
          ) : undefined
        }
      />

      <Tabs value={category} onValueChange={setCategory}>
        <TabsList className="w-full justify-start">
          {CATEGORIES.map((c) => (
            <TabsTrigger key={c} value={c}>
              {c === "ALL" ? "All" : NOTIFICATION_TYPE[c as keyof typeof NOTIFICATION_TYPE]?.label ?? c}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      {isLoading ? (
        <RowsSkeleton count={6} />
      ) : items.length === 0 ? (
        <EmptyState icon={Bell} title="No notifications" description="You're all caught up." />
      ) : (
        <div className="space-y-2">
          {items.map((n) => {
            const meta = NOTIFICATION_TYPE[n.type as keyof typeof NOTIFICATION_TYPE] ?? NOTIFICATION_TYPE.SYSTEM;
            const inner = (
              <Card
                className={cn("flex items-start gap-3 p-4 transition-colors hover:bg-accent/40", !n.read && "border-primary/30 bg-primary/5")}
                onClick={() => !n.read && markOne.mutate(n.id)}
              >
                <span className="text-lg leading-none">{meta.icon}</span>
                <div className="min-w-0 flex-1">
                  <p className="font-medium">{n.title}</p>
                  <p className="text-sm text-muted-foreground">{n.message}</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {meta.label} · {formatDistanceToNow(new Date(n.createdAt), { addSuffix: true })}
                  </p>
                </div>
                {!n.read && <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-primary" />}
              </Card>
            );
            return n.link ? <Link key={n.id} href={n.link}>{inner}</Link> : <div key={n.id} className="cursor-pointer">{inner}</div>;
          })}
        </div>
      )}
    </div>
  );
}
