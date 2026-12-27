"use client";

import * as React from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import {
  ExternalLink,
  Github,
  Globe,
  Server,
  BookOpen,
} from "lucide-react";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { EnumBadge } from "@/components/ui/enum-badge";
import { HealthDot } from "@/components/ui/health-dot";
import { Button } from "@/components/ui/button";
import { CenteredSpinner } from "@/components/shared/loading";
import { EmptyState } from "@/components/shared/empty-state";
import { apiGet } from "@/lib/api-client";

import { OverviewTab } from "@/components/projects/tabs/overview-tab";
import { GithubTab } from "@/components/projects/tabs/github-tab";
import { FeaturesTab } from "@/components/projects/tabs/features-tab";
import { IssuesTab } from "@/components/projects/tabs/issues-tab";
import { RoadmapTab } from "@/components/projects/tabs/roadmap-tab";
import { ServicesTab } from "@/components/projects/tabs/services-tab";
import { DeploymentsTab } from "@/components/projects/tabs/deployments-tab";
import { IncidentsTab } from "@/components/projects/tabs/incidents-tab";
import { AnalyticsTab } from "@/components/projects/tabs/analytics-tab";
import { SettingsTab } from "@/components/projects/tabs/settings-tab";
import { AiChat } from "@/components/ai/ai-chat";

const TABS = [
  "overview", "github", "features", "issues", "roadmap",
  "services", "deployments", "incidents", "analytics", "assistant", "settings",
];

export default function ProjectDetailPage() {
  const params = useParams<{ slug: string }>();
  const router = useRouter();
  const search = useSearchParams();
  const tab = search.get("tab") && TABS.includes(search.get("tab")!) ? search.get("tab")! : "overview";

  const { data: project, isLoading, error } = useQuery({
    queryKey: ["project", params.slug],
    queryFn: () => apiGet<any>(`/api/projects/${params.slug}`),
    retry: false,
  });

  function setTab(value: string) {
    const p = new URLSearchParams(search.toString());
    p.set("tab", value);
    router.replace(`/dashboard/projects/${params.slug}?${p.toString()}`, { scroll: false });
  }

  if (isLoading) return <CenteredSpinner label="Loading project…" />;
  if (error || !project)
    return (
      <EmptyState
        title="Project not found"
        description="This project may have been deleted or you don't have access."
        action={<Button onClick={() => router.push("/dashboard/projects")}>Back to projects</Button>}
      />
    );

  const headlineHealth =
    project.services?.map((s: any) => s.currentHealth).includes("DOWN")
      ? "DOWN"
      : project.services?.some((s: any) => s.currentHealth === "DEGRADED")
        ? "DEGRADED"
        : project.services?.length
          ? "HEALTHY"
          : "UNKNOWN";

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="flex items-start gap-3">
          <span
            className="flex h-12 w-12 items-center justify-center rounded-xl text-base font-semibold text-white"
            style={{ backgroundColor: project.color }}
          >
            {project.name.slice(0, 2).toUpperCase()}
          </span>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">{project.name}</h1>
              <EnumBadge kind="project" value={project.status} />
              {project.services?.length > 0 && (
                <span className="flex items-center gap-1.5 text-sm text-muted-foreground">
                  <HealthDot health={headlineHealth} pulse={false} />
                  {headlineHealth === "HEALTHY" ? "Production Healthy" : headlineHealth}
                </span>
              )}
            </div>
            <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
              {project.description || "No description"}
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {project.techStack?.map((t: string) => (
                <span key={t} className="rounded bg-muted px-1.5 py-0.5 text-[11px] text-muted-foreground">
                  {t}
                </span>
              ))}
            </div>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {project.githubRepoUrl && <LinkButton href={project.githubRepoUrl} icon={Github} label="Repo" />}
          {project.frontendUrl && <LinkButton href={project.frontendUrl} icon={Globe} label="Frontend" />}
          {project.backendUrl && <LinkButton href={project.backendUrl} icon={Server} label="Backend" />}
          {project.documentationUrl && <LinkButton href={project.documentationUrl} icon={BookOpen} label="Docs" />}
        </div>
      </div>

      {/* Tabs */}
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="w-full justify-start">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="github">GitHub</TabsTrigger>
          <TabsTrigger value="features">Features</TabsTrigger>
          <TabsTrigger value="issues">Issues</TabsTrigger>
          <TabsTrigger value="roadmap">Roadmap</TabsTrigger>
          <TabsTrigger value="services">Services</TabsTrigger>
          <TabsTrigger value="deployments">Deployments</TabsTrigger>
          <TabsTrigger value="incidents">Incidents</TabsTrigger>
          <TabsTrigger value="analytics">Analytics</TabsTrigger>
          <TabsTrigger value="assistant">AI</TabsTrigger>
          <TabsTrigger value="settings">Settings</TabsTrigger>
        </TabsList>

        <TabsContent value="overview"><OverviewTab project={project} onTab={setTab} /></TabsContent>
        <TabsContent value="github"><GithubTab projectId={project.id} /></TabsContent>
        <TabsContent value="features"><FeaturesTab projectId={project.id} /></TabsContent>
        <TabsContent value="issues"><IssuesTab projectId={project.id} /></TabsContent>
        <TabsContent value="roadmap"><RoadmapTab projectId={project.id} /></TabsContent>
        <TabsContent value="services"><ServicesTab projectId={project.id} /></TabsContent>
        <TabsContent value="deployments"><DeploymentsTab projectId={project.id} /></TabsContent>
        <TabsContent value="incidents"><IncidentsTab projectId={project.id} /></TabsContent>
        <TabsContent value="analytics"><AnalyticsTab projectId={project.id} /></TabsContent>
        <TabsContent value="assistant">
          <AiChat
            endpoint={`/api/projects/${project.id}/ai`}
            title={`${project.name} Assistant`}
            suggestions={[
              "What changed in this project recently?",
              "What are the highest-priority issues?",
              "What should I work on next?",
              "Give me a weekly progress report",
              "Why is this project unhealthy?",
              "Write a test for the login endpoint",
            ]}
          />
        </TabsContent>
        <TabsContent value="settings"><SettingsTab project={project} /></TabsContent>
      </Tabs>
    </div>
  );
}

function LinkButton({ href, icon: Icon, label }: { href: string; icon: any; label: string }) {
  return (
    <Button variant="outline" size="sm" asChild>
      <a href={href} target="_blank" rel="noreferrer">
        <Icon className="h-4 w-4" /> {label} <ExternalLink className="h-3 w-3 opacity-60" />
      </a>
    </Button>
  );
}
