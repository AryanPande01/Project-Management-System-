import { formatDuration } from "@/lib/utils";

/**
 * RULE-BASED ASSISTANT ENGINE
 * ----------------------------------------------------------------------------
 * A deterministic fallback that answers common questions directly from the
 * structured project context — no LLM key required. It powers the assistant
 * out-of-the-box and guarantees the demo always responds with real data.
 *
 * It detects intent from the question and formats the relevant slice of
 * context. Answers are labelled with Known / Inference / Suggestion sections,
 * mirroring the LLM prompt contract so behaviour is consistent either way.
 */

export interface ProjectContext {
  project: any;
  commits: any[];
  issues: any[];
  features: any[];
  deployments: any[];
  services: any[];
  incidents: any[];
  roadmap: any[];
}

type Intent =
  | "commits"
  | "issues"
  | "next"
  | "pending_features"
  | "health"
  | "incident"
  | "weekly"
  | "overview";

function detectIntent(message: string): Intent {
  const m = message.toLowerCase();
  if (/(commit|changed|change|this week.*(code|commit)|recent work)/.test(m) && !/report/.test(m))
    return "commits";
  if (/(weekly|week.*report|progress report|accomplish)/.test(m)) return "weekly";
  if (/(incident|outage|down|unhealthy|why.*(down|fail))/.test(m)) return "incident";
  if (/(health|uptime|status|online|degraded|response time)/.test(m)) return "health";
  if (/(next|work on|priorit|what should)/.test(m)) return "next";
  if (/(pending|remaining|todo|feature.*(left|pending|planned))/.test(m))
    return "pending_features";
  if (/(issue|bug|unresolved|open issue)/.test(m)) return "issues";
  return "overview";
}

/** Detect greetings, thanks, and "who are you" style small talk. */
function isSmallTalk(message: string): boolean {
  const s = message.trim().toLowerCase().replace(/[!.?,]+$/g, "");
  if (!s) return true;
  const exact = new Set([
    "hi", "hey", "hello", "yo", "hiya", "howdy", "sup", "wassup", "hola",
    "namaste", "thanks", "thank you", "thankyou", "thx", "ty", "ok", "okay",
    "cool", "nice", "great", "lol", "test", "ping", "gm", "good morning",
    "good afternoon", "good evening", "good day",
  ]);
  if (exact.has(s)) return true;
  const words = s.split(/\s+/);
  if (words.length <= 3 && /^(hi|hey+|hello+|hiya|yo|howdy|sup|hola|namaste)\b/.test(s))
    return true;
  if (/\b(who are you|what are you|what can you do|what do you do|how do you work|what is this|are you an ai|are you a bot)\b/.test(s))
    return true;
  return false;
}

/** Friendly reply for greetings/small talk while in limited (no-LLM) mode. */
function greetingAnswer(scope: "project" | "global"): string {
  const canDo =
    scope === "global"
      ? "I can tell you about your projects — recent commits, open issues, service health, incidents, what needs attention, or a weekly summary."
      : "I can tell you about this project — recent commits, open issues, service health, incidents, or what to work on next.";
  return [
    `Hi — I'm the DevHub assistant. ${canDo}`,
    "Right now I'm in limited mode (no AI key set), so I answer from your project data. To chat about anything and get full AI answers, add a `GEMINI_API_KEY` to the environment and restart.",
  ].join("\n\n");
}

export function answerFromRules(message: string, ctx: ProjectContext): string {
  if (isSmallTalk(message)) return greetingAnswer("project");
  const intent = detectIntent(message);
  switch (intent) {
    case "commits":
      return commitsAnswer(ctx);
    case "issues":
      return issuesAnswer(ctx);
    case "next":
      return nextAnswer(ctx);
    case "pending_features":
      return pendingFeaturesAnswer(ctx);
    case "health":
      return healthAnswer(ctx);
    case "incident":
      return incidentAnswer(ctx);
    case "weekly":
      return weeklyAnswer(ctx);
    default:
      return overviewAnswer(ctx);
  }
}

function section(title: string, body: string) {
  return `**${title}**\n${body}`;
}

function commitsAnswer(ctx: ProjectContext): string {
  if (!ctx.commits.length)
    return "No commits are synced for this project yet. Connect a GitHub repository in the project's GitHub tab to see recent activity.";
  const lines = ctx.commits
    .slice(0, 8)
    .map((c) => `• \`${c.shortSha}\` ${c.message} — ${c.author}`)
    .join("\n");
  return section(
    "Known — Recent commits",
    `The ${ctx.commits.length} most recent commits:\n${lines}`,
  );
}

function issuesAnswer(ctx: ProjectContext): string {
  const open = ctx.issues.filter((i) =>
    ["OPEN", "IN_PROGRESS", "BLOCKED"].includes(i.status),
  );
  if (!open.length) return "There are no open issues.";
  const byPriority = [...open].sort(
    (a, b) => rank(b.priority) - rank(a.priority),
  );
  const top = byPriority
    .slice(0, 8)
    .map((i) => `• [${i.priority}] ${i.title} (${i.type}, ${i.status})`)
    .join("\n");
  return section(
    "Known — Highest-priority open issues",
    `${open.length} open issue(s). Top by priority:\n${top}`,
  );
}

function nextAnswer(ctx: ProjectContext): string {
  const critical = ctx.issues.filter(
    (i) => i.priority === "CRITICAL" && i.status !== "CLOSED" && i.status !== "RESOLVED",
  );
  const high = ctx.issues.filter(
    (i) => i.priority === "HIGH" && i.status !== "CLOSED" && i.status !== "RESOLVED",
  );
  const inProgressFeatures = ctx.features.filter((f) => f.status === "IN_PROGRESS");
  const parts: string[] = [];
  if (ctx.incidents.some((i) => i.status !== "RESOLVED"))
    parts.push("• Resolve the active incident first — a service is currently unhealthy.");
  critical.slice(0, 3).forEach((i) => parts.push(`• Fix critical issue: ${i.title}`));
  high.slice(0, 3).forEach((i) => parts.push(`• Address high-priority issue: ${i.title}`));
  inProgressFeatures.slice(0, 2).forEach((f) => parts.push(`• Finish in-progress feature: ${f.title}`));
  if (!parts.length)
    parts.push("• No critical work outstanding. Consider picking up a planned feature from the roadmap.");
  return `${section("Suggestion — What to work on next", parts.join("\n"))}\n\n_Based on current issue priorities, active incidents, and in-progress features._`;
}

function pendingFeaturesAnswer(ctx: ProjectContext): string {
  const planned = ctx.features.filter((f) => f.status === "PLANNED");
  const inProgress = ctx.features.filter((f) => f.status === "IN_PROGRESS");
  const body = [
    inProgress.length
      ? `In progress:\n${inProgress.map((f) => `• ${f.title}`).join("\n")}`
      : "",
    planned.length
      ? `Planned:\n${planned.map((f) => `• ${f.title}`).join("\n")}`
      : "",
  ]
    .filter(Boolean)
    .join("\n\n");
  return body
    ? section("Known — Pending features", body)
    : "All features are completed or cancelled. Nothing pending.";
}

function healthAnswer(ctx: ProjectContext): string {
  if (!ctx.services.length)
    return "No services are configured for monitoring. Add a service in the Services tab to start health checks.";
  const lines = ctx.services
    .map(
      (s) =>
        `• ${s.name} (${s.type}): ${s.health}${s.lastResponseMs != null ? `, ${s.lastResponseMs}ms` : ""}, ${s.uptime24h?.toFixed(2)}% uptime (24h)`,
    )
    .join("\n");
  const down = ctx.services.filter((s) => s.health === "DOWN");
  const inference = down.length
    ? `\n\n**Inference**\n${down.map((s) => s.name).join(", ")} appears to be down. Check the Incidents tab for details.`
    : "\n\n**Inference**\nAll monitored services are currently reachable.";
  return section("Known — Service health", lines) + inference;
}

function incidentAnswer(ctx: ProjectContext): string {
  const active = ctx.incidents.filter((i) => i.status !== "RESOLVED");
  const latest = ctx.incidents[0];
  if (!ctx.incidents.length) return "No incidents have been recorded for this project.";
  if (active.length) {
    const i = active[0];
    return (
      section(
        "Known — Active incident",
        `${i.title} on ${i.service} — status ${i.status}, severity ${i.severity}, started ${new Date(i.startedAt).toLocaleString()}.`,
      ) +
      "\n\n**Suggestion**\nOpen the incident to view its timeline and the AI root-cause analysis for likely causes and investigation steps."
    );
  }
  return section(
    "Known — Most recent incident",
    `${latest.title} on ${latest.service} — resolved after ${formatDuration(latest.durationSec)}. Severity ${latest.severity}.`,
  );
}

function weeklyAnswer(ctx: ProjectContext): string {
  const weekAgo = Date.now() - 7 * 86400 * 1000;
  const commitsThisWeek = ctx.commits.filter(
    (c) => new Date(c.date).getTime() >= weekAgo,
  );
  const completedFeatures = ctx.features.filter((f) => f.status === "COMPLETED");
  const incidentsThisWeek = ctx.incidents.filter(
    (i) => new Date(i.startedAt).getTime() >= weekAgo,
  );
  const deploymentsThisWeek = ctx.deployments.filter(
    (d) => new Date(d.startedAt).getTime() >= weekAgo,
  );
  const downtime = incidentsThisWeek.reduce((sum, i) => sum + (i.durationSec ?? 0), 0);
  return [
    section("Weekly Progress", `Summary for **${ctx.project?.name ?? "this project"}**.`),
    section("GitHub", `• ${commitsThisWeek.length} commits this week`),
    section(
      "Features",
      completedFeatures.length
        ? `• ${completedFeatures.length} completed: ${completedFeatures.slice(0, 5).map((f) => f.title).join(", ")}`
        : "• No features completed this week",
    ),
    section(
      "Deployments",
      `• ${deploymentsThisWeek.length} deployment(s) this week`,
    ),
    section(
      "Reliability",
      `• ${incidentsThisWeek.length} incident(s), ${formatDuration(downtime)} total downtime`,
    ),
    section(
      "Suggestion — Next recommended work",
      nextAnswer(ctx).split("\n").slice(1).join("\n"),
    ),
  ].join("\n\n");
}

function overviewAnswer(ctx: ProjectContext): string {
  const p = ctx.project;
  const openIssues = ctx.issues.filter((i) =>
    ["OPEN", "IN_PROGRESS", "BLOCKED"].includes(i.status),
  ).length;
  const down = ctx.services.filter((s) => s.health === "DOWN").length;
  return section(
    "Known — Project overview",
    [
      `**${p?.name ?? "Project"}** — status ${p?.status ?? "?"}.`,
      p?.description ? `${p.description}` : "",
      `• ${ctx.commits.length} synced commits`,
      `• ${openIssues} open issues`,
      `• ${ctx.features.filter((f: any) => f.status === "COMPLETED").length}/${ctx.features.length} features completed`,
      `• ${ctx.services.length} monitored services${down ? ` (${down} down)` : ""}`,
    ]
      .filter(Boolean)
      .join("\n"),
  );
}

function rank(priority: string): number {
  return { LOW: 1, MEDIUM: 2, HIGH: 3, CRITICAL: 4 }[priority] ?? 0;
}

/** Cross-project rule-based overview for the global assistant. */
export function answerCrossProject(summaries: any[], message?: string): string {
  if (message && isSmallTalk(message)) return greetingAnswer("global");
  if (!summaries.length)
    return "You don't have any projects yet. Create your first project to get started.";
  const mostActive = [...summaries].sort((a, b) => b.commitsThisWeek - a.commitsThisWeek)[0];
  const needsAttention = [...summaries].sort(
    (a, b) => b.activeIncidents + b.servicesDown - (a.activeIncidents + a.servicesDown),
  )[0];
  const mostStable = [...summaries]
    .filter((s) => s.totalServices > 0)
    .sort((a, b) => a.activeIncidents + a.servicesDown - (b.activeIncidents + b.servicesDown))[0];
  const totalCommits = summaries.reduce((s, p) => s + p.commitsThisWeek, 0);
  const totalOpen = summaries.reduce((s, p) => s + p.openIssues, 0);

  return [
    section(
      "Known — Cross-project summary",
      `You have ${summaries.length} project(s), ${totalCommits} commits this week, and ${totalOpen} open issues.`,
    ),
    section(
      "Inference",
      [
        `• Most active: **${mostActive.name}** (${mostActive.commitsThisWeek} commits)`,
        mostStable ? `• Most stable: **${mostStable.name}**` : "",
        needsAttention && needsAttention.activeIncidents + needsAttention.servicesDown > 0
          ? `• Needs attention: **${needsAttention.name}** (${needsAttention.activeIncidents} active incident(s), ${needsAttention.servicesDown} service(s) down)`
          : "• All projects are currently stable",
      ]
        .filter(Boolean)
        .join("\n"),
    ),
  ].join("\n\n");
}
