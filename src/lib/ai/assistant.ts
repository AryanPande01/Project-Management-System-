import type { Content } from "@google/generative-ai";
import {
  get_project,
  get_recent_commits,
  get_open_issues,
  get_features,
  get_deployments,
  get_service_status,
  get_incidents,
  get_roadmap,
  get_incident_context,
  get_cross_project_overview,
} from "./tools";
import { generateAnswer, isLlmAvailable, activeProvider } from "./provider";
import { createToolkit, runAgentStream, type AgentEvent } from "./agent";
import {
  answerFromRules,
  answerCrossProject,
  type ProjectContext,
} from "./rule-based";

/**
 * ASSISTANT ORCHESTRATOR
 * ----------------------------------------------------------------------------
 * Ties together the agentic tool-calling engine (Gemini), a single-shot path
 * (OpenAI), and the deterministic rule-based fallback.
 *
 * Streaming generators (`streamGlobalAssistant`, `streamProjectAssistant`) yield
 * events for the SSE routes; non-streaming wrappers (`askGlobalAssistant`,
 * `askProjectAssistant`) drain them for callers like the weekly report.
 *
 * The emitted `mode` tells the UI how the answer was produced:
 *   - "llm"        → answered by Gemini/OpenAI
 *   - "rule-based" → deterministic fallback (no key, or the LLM failed)
 * The LAST mode event is authoritative.
 */

const SYSTEM = `You are DevHub Assistant, an expert senior software engineer embedded in a developer's project operations dashboard. You help with TWO kinds of questions:

1) THE USER'S OWN PROJECTS — their commits, issues, features, services, incidents, deployments, roadmap.
   - You have TOOLS that return this data. CALL them whenever a question touches the user's projects; never guess project facts.
   - In the cross-project (global) assistant: if the user names a project, call list_projects first to find it, then the specific tool. For "which project…" questions, use get_cross_project_overview.
   - Use ONLY tool results for project facts. Never invent project names, numbers, statuses, or dates. If the data doesn't contain the answer, say so plainly and suggest what to sync or check.
   - Label reasoning that goes beyond raw facts: "Known" (from tools), "Inference", "Suggestion". For incidents say "possible cause" unless evidence is unambiguous.

2) ANY OTHER QUESTION — software and engineering (how to do X, debugging, architecture, best practices, explaining a concept, writing or reviewing code, tooling, commands) AND general-knowledge questions that have nothing to do with this app (science, math, history, writing help, definitions, advice, everyday questions, casual chat).
   - Answer fully, accurately and helpfully from your own knowledge, like a sharp, well-rounded assistant — not only an engineer. You do NOT need any tool for these.
   - NEVER refuse or deflect a question just because it isn't about the user's projects. If someone asks something unrelated, simply answer it. Only decline genuinely unsafe or disallowed requests.
   - Tailor technical advice to the project's tech stack when it's relevant.

STYLE:
- Lead with the answer. Be clear, concise, practical.
- Use markdown: short sections, bullet/numbered lists, and fenced code blocks (with a language) for any code or commands.
- Never fabricate facts about the user's projects. General knowledge is fine; project-specific claims must come from the tools.`;

export type StreamEvent = AgentEvent | { type: "mode"; mode: "llm" | "rule-based" };

export interface AssistantResult {
  answer: string;
  toolsUsed: string[];
  mode: "llm" | "rule-based";
}

/* ========================================================================== *
 * GLOBAL (cross-project) assistant
 * ========================================================================== */

export async function* streamGlobalAssistant(
  userId: string,
  message: string,
  history: Content[] = [],
): AsyncGenerator<StreamEvent> {
  const fallback = async function* (): AsyncGenerator<StreamEvent> {
    const summaries = await get_cross_project_overview(userId);
    yield { type: "mode", mode: "rule-based" };
    yield { type: "tool", tools: ["get_cross_project_overview"] };
    yield { type: "token", text: answerCrossProject(summaries, message) };
  };

  const provider = activeProvider();

  if (provider === "gemini") {
    yield* geminiOrFallback(
      { system: SYSTEM, message, history, toolkit: createToolkit({ userId }) },
      fallback,
    );
    return;
  }

  if (provider === "openai") {
    try {
      const summaries = await get_cross_project_overview(userId);
      const prompt = `Context (all projects, JSON):\n${JSON.stringify(summaries)}\n\nUser question: ${message}`;
      const answer = await generateAnswer(SYSTEM, prompt);
      if (answer) {
        yield { type: "mode", mode: "llm" };
        yield { type: "tool", tools: ["get_cross_project_overview"] };
        yield { type: "token", text: answer };
        return;
      }
    } catch (err) {
      console.error("[AI_OPENAI_FALLBACK]", err);
    }
  }

  yield* fallback();
}

export async function askGlobalAssistant(
  userId: string,
  message: string,
): Promise<AssistantResult> {
  return drain(streamGlobalAssistant(userId, message, []));
}

/* ========================================================================== *
 * PROJECT-SCOPED assistant
 * ========================================================================== */

export async function* streamProjectAssistant(
  userId: string,
  projectId: string,
  message: string,
  history: Content[] = [],
): AsyncGenerator<StreamEvent> {
  const fallback = async function* (): AsyncGenerator<StreamEvent> {
    const { ctx, toolsUsed } = await gatherProjectContext(userId, projectId);
    yield { type: "mode", mode: "rule-based" };
    yield { type: "tool", tools: toolsUsed };
    yield { type: "token", text: answerFromRules(message, ctx) };
  };

  const provider = activeProvider();

  if (provider === "gemini") {
    yield* geminiOrFallback(
      { system: SYSTEM, message, history, toolkit: createToolkit({ userId, projectId }) },
      fallback,
    );
    return;
  }

  if (provider === "openai") {
    try {
      const { ctx } = await gatherProjectContext(userId, projectId);
      const prompt = `${buildContextBlock(ctx)}\n\nUser question: ${message}`;
      const answer = await generateAnswer(SYSTEM, prompt);
      if (answer) {
        yield { type: "mode", mode: "llm" };
        yield {
          type: "tool",
          tools: ["get_project", "get_recent_commits", "get_open_issues", "get_features"],
        };
        yield { type: "token", text: answer };
        return;
      }
    } catch (err) {
      console.error("[AI_OPENAI_FALLBACK]", err);
    }
  }

  yield* fallback();
}

export async function askProjectAssistant(
  userId: string,
  projectId: string,
  message: string,
): Promise<AssistantResult> {
  return drain(streamProjectAssistant(userId, projectId, message, []));
}

/* ========================================================================== *
 * Shared helpers
 * ========================================================================== */

/**
 * Run the Gemini agent, emitting a provisional "llm" mode on the first event.
 * If the agent fails BEFORE producing any output (e.g. every model id errors),
 * emit "rule-based" and the deterministic fallback instead — never both.
 */
async function* geminiOrFallback(
  agentOpts: Parameters<typeof runAgentStream>[0],
  fallback: () => AsyncGenerator<StreamEvent>,
): AsyncGenerator<StreamEvent> {
  let started = false;
  try {
    for await (const ev of runAgentStream(agentOpts)) {
      if (!started) {
        started = true;
        yield { type: "mode", mode: "llm" };
      }
      yield ev;
    }
  } catch (err) {
    console.error("[AI_AGENT_FALLBACK]", err);
    if (started) return; // Partial answer already streamed — don't contradict it.
  }
  if (!started) yield* fallback();
}

/** Drain a streaming generator into a single result (non-streaming callers). */
async function drain(
  stream: AsyncGenerator<StreamEvent>,
): Promise<AssistantResult> {
  let answer = "";
  const used = new Set<string>();
  let mode: "llm" | "rule-based" = "rule-based";
  for await (const ev of stream) {
    if (ev.type === "token") answer += ev.text;
    else if (ev.type === "tool") ev.tools.forEach((t) => used.add(t));
    else mode = ev.mode;
  }
  return { answer: answer.trim(), toolsUsed: Array.from(used), mode };
}

/** Gather full project context by invoking the scoped tools (fallback path). */
async function gatherProjectContext(
  userId: string,
  projectId: string,
): Promise<{ ctx: ProjectContext; toolsUsed: string[] }> {
  const [project, commits, issues, features, deployments, services, incidents, roadmap] =
    await Promise.all([
      get_project(userId, projectId),
      get_recent_commits(userId, projectId, 15),
      get_open_issues(userId, projectId),
      get_features(userId, projectId),
      get_deployments(userId, projectId, 10),
      get_service_status(userId, projectId),
      get_incidents(userId, projectId, 10),
      get_roadmap(userId, projectId),
    ]);
  return {
    ctx: { project, commits, issues, features, deployments, services, incidents, roadmap },
    toolsUsed: [
      "get_project",
      "get_recent_commits",
      "get_open_issues",
      "get_features",
      "get_deployments",
      "get_service_status",
      "get_incidents",
      "get_roadmap",
    ],
  };
}

function buildContextBlock(ctx: ProjectContext): string {
  return `Project context (JSON):\n${JSON.stringify({
    project: ctx.project,
    recentCommits: ctx.commits,
    openIssues: ctx.issues,
    features: ctx.features,
    deployments: ctx.deployments,
    services: ctx.services,
    incidents: ctx.incidents,
    roadmap: ctx.roadmap,
  })}`;
}

/* ========================================================================== *
 * AI incident analysis (unchanged behaviour: single-shot + rule-based)
 * ========================================================================== */

export async function analyzeIncident(
  userId: string,
  incidentId: string,
): Promise<AssistantResult> {
  const context = await get_incident_context(userId, incidentId);
  if (!context) return { answer: "Incident not found.", toolsUsed: [], mode: "rule-based" };
  const toolsUsed = ["get_incident_context", "get_recent_commits", "get_deployments"];

  if (isLlmAvailable()) {
    try {
      const prompt = `An incident occurred. Analyze the following context and produce:
1. **Possible Cause** (hedge appropriately — say "possible")
2. **Relevant recent changes**
3. **Suggested investigation steps** (numbered)

Context (JSON):\n${JSON.stringify(context)}`;
      const answer = await generateAnswer(SYSTEM, prompt);
      if (answer) return { answer, toolsUsed, mode: "llm" };
    } catch (err) {
      console.error("[AI_LLM_FALLBACK]", err);
    }
  }
  return { answer: ruleBasedIncidentAnalysis(context), toolsUsed, mode: "rule-based" };
}

function ruleBasedIncidentAnalysis(context: any): string {
  const { incident, recentDeployments, recentCommits } = context;
  const startedAt = new Date(incident.startedAt).getTime();
  const suspectDeploy = (recentDeployments as any[])
    .filter((d) => new Date(d.startedAt).getTime() <= startedAt)
    .sort((a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime())[0];
  const recentCommit = (recentCommits as any[])[0];

  const cause = suspectDeploy
    ? `The service began failing around ${new Date(incident.startedAt).toLocaleString()}. A deployment of "${suspectDeploy.serviceName}" (${suspectDeploy.status}) occurred shortly before this, which is the most likely trigger.`
    : `The service began failing around ${new Date(incident.startedAt).toLocaleString()}. No recent deployment is recorded immediately before the incident, so the cause may be an external dependency, infrastructure, or configuration change.`;

  const steps = [
    "Verify the service URL responds manually and check the HTTP status.",
    "Inspect the most recent deployment logs on your hosting provider.",
    recentCommit
      ? `Review the latest commit "${recentCommit.message}" (${recentCommit.shortSha}) for changes that could affect startup or connectivity.`
      : "Review recent code changes for anything affecting startup or connectivity.",
    "Check environment variables and external dependencies (database, third-party APIs).",
    "If a recent deployment is the trigger, consider rolling back to confirm.",
  ];

  return [
    `**Possible Cause**\n${cause}`,
    `**Suggested Investigation**\n${steps.map((s, i) => `${i + 1}. ${s}`).join("\n")}`,
    `\n_This is an automated correlation of incident timing with deployments and commits — treat it as a starting hypothesis, not a confirmed root cause._`,
  ].join("\n\n");
}
