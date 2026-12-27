import {
  SchemaType,
  type ChatSession,
  type Content,
  type FunctionDeclaration,
  type GenerateContentStreamResult,
  type Part,
} from "@google/generative-ai";
import { env } from "@/lib/env";
import { geminiClient, geminiModelCandidates, GEMINI_GEN_CONFIG } from "./provider";
import {
  get_project,
  get_recent_commits,
  get_open_issues,
  get_features,
  get_deployments,
  get_service_status,
  get_incidents,
  get_roadmap,
  get_cross_project_overview,
  list_projects,
  resolveProjectId,
} from "./tools";

/**
 * AGENTIC ASSISTANT (Gemini function-calling)
 * ----------------------------------------------------------------------------
 * Instead of dumping a fixed blob of context into the prompt, we expose the
 * read-only data tools as Gemini *function declarations*. The model decides
 * which tools to call, we execute them (always scoped to the user's own data),
 * feed the results back, and loop until the model produces a final text answer.
 *
 * This is what lets the global assistant answer ANY question — it can discover
 * projects (`list_projects`) and drill into a specific one on demand, and it can
 * answer general engineering questions directly without calling any tool.
 *
 * `runAgentStream` yields incremental events (tokens + which tools ran) so the
 * API route can stream the answer to the browser. `runAgent` drains the stream
 * into a single `{ answer, toolsUsed }` for non-streaming callers.
 */

export type AgentEvent =
  | { type: "token"; text: string }
  | { type: "tool"; tools: string[] };

export interface Toolkit {
  declarations: FunctionDeclaration[];
  execute(name: string, args: Record<string, any>): Promise<unknown>;
}

/**
 * Build the toolkit for a given scope.
 * - Global scope (no projectId): project tools take a `project` name argument,
 *   and `list_projects` / `get_cross_project_overview` are available.
 * - Project scope (projectId set): project tools are pre-bound to that project;
 *   the `project` argument is ignored.
 */
export function createToolkit(ctx: { userId: string; projectId?: string }): Toolkit {
  const scoped = Boolean(ctx.projectId);

  /** Resolve which project a tool call targets. */
  const resolve = async (project?: string): Promise<string> => {
    if (ctx.projectId) return ctx.projectId;
    if (!project || !project.trim()) {
      throw new Error(
        "No project specified. Call list_projects first, then pass the exact project name.",
      );
    }
    const id = await resolveProjectId(ctx.userId, project);
    if (!id) throw new Error(`No project found matching "${project}".`);
    return id;
  };

  // In project scope the `project` arg is unnecessary, so never mark it required.
  const projectParam = {
    type: SchemaType.STRING,
    description: scoped
      ? "Ignored — the chat is already scoped to one project."
      : "The exact project name (from list_projects).",
  };
  const requiredProject = scoped ? [] : ["project"];

  const declarations: FunctionDeclaration[] = [
    {
      name: "list_projects",
      description:
        "List all of the user's projects with their id, name, status and tech stack. Call this first when the user names a project or asks across projects.",
      parameters: { type: SchemaType.OBJECT, properties: {} },
    },
    {
      name: "get_project_overview",
      description:
        "Get a project's details: description, status, tech stack, repository info, URLs, and counts of features/issues/services.",
      parameters: {
        type: SchemaType.OBJECT,
        properties: { project: projectParam },
        required: requiredProject,
      },
    },
    {
      name: "get_recent_commits",
      description: "Get the most recent git commits synced for a project.",
      parameters: {
        type: SchemaType.OBJECT,
        properties: {
          project: projectParam,
          limit: { type: SchemaType.NUMBER, description: "Max commits (default 15)." },
        },
        required: requiredProject,
      },
    },
    {
      name: "get_open_issues",
      description:
        "Get the open/in-progress/blocked issues for a project, ordered by priority.",
      parameters: {
        type: SchemaType.OBJECT,
        properties: { project: projectParam },
        required: requiredProject,
      },
    },
    {
      name: "get_features",
      description: "Get the features for a project with their status and priority.",
      parameters: {
        type: SchemaType.OBJECT,
        properties: { project: projectParam },
        required: requiredProject,
      },
    },
    {
      name: "get_deployments",
      description: "Get recent deployments for a project (service, status, environment).",
      parameters: {
        type: SchemaType.OBJECT,
        properties: {
          project: projectParam,
          limit: { type: SchemaType.NUMBER, description: "Max deployments (default 10)." },
        },
        required: requiredProject,
      },
    },
    {
      name: "get_service_status",
      description:
        "Get the monitored services for a project with current health and 24h uptime.",
      parameters: {
        type: SchemaType.OBJECT,
        properties: { project: projectParam },
        required: requiredProject,
      },
    },
    {
      name: "get_incidents",
      description: "Get recent incidents for a project with severity, status and timeline.",
      parameters: {
        type: SchemaType.OBJECT,
        properties: {
          project: projectParam,
          limit: { type: SchemaType.NUMBER, description: "Max incidents (default 10)." },
        },
        required: requiredProject,
      },
    },
    {
      name: "get_roadmap",
      description: "Get a project's roadmap: milestones with their features and issues.",
      parameters: {
        type: SchemaType.OBJECT,
        properties: { project: projectParam },
        required: requiredProject,
      },
    },
    {
      name: "get_cross_project_overview",
      description:
        "Get a one-line summary of EVERY project (commits this week, open issues, active incidents, services down). Use for 'which project needs attention' style questions.",
      parameters: { type: SchemaType.OBJECT, properties: {} },
    },
  ];

  const execute = async (name: string, args: Record<string, any>): Promise<unknown> => {
    const p = () => resolve(args?.project);
    switch (name) {
      case "list_projects":
        return list_projects(ctx.userId);
      case "get_project_overview":
        return get_project(ctx.userId, await p());
      case "get_recent_commits":
        return get_recent_commits(ctx.userId, await p(), clampLimit(args?.limit, 15));
      case "get_open_issues":
        return get_open_issues(ctx.userId, await p());
      case "get_features":
        return get_features(ctx.userId, await p());
      case "get_deployments":
        return get_deployments(ctx.userId, await p(), clampLimit(args?.limit, 10));
      case "get_service_status":
        return get_service_status(ctx.userId, await p());
      case "get_incidents":
        return get_incidents(ctx.userId, await p(), clampLimit(args?.limit, 10));
      case "get_roadmap":
        return get_roadmap(ctx.userId, await p());
      case "get_cross_project_overview":
        return get_cross_project_overview(ctx.userId);
      default:
        throw new Error(`Unknown tool: ${name}`);
    }
  };

  return { declarations, execute };
}

function clampLimit(value: unknown, fallback: number): number {
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) return fallback;
  return Math.min(Math.floor(n), 50);
}

/** functionResponse.response must be a JSON object; wrap arrays/primitives. */
function wrapToolResult(result: unknown): object {
  if (result !== null && typeof result === "object" && !Array.isArray(result)) {
    return result as object;
  }
  return { result };
}

export interface RunAgentOptions {
  system: string;
  message: string;
  history: Content[];
  toolkit: Toolkit;
}

/**
 * Run the agent, streaming events. Tries each candidate model on the FIRST send
 * so a bad model id falls back cleanly before any token is emitted. If the model
 * requests tool calls, they are executed and fed back, up to AI_MAX_TOOL_STEPS
 * rounds.
 */
export async function* runAgentStream(
  opts: RunAgentOptions,
): AsyncGenerator<AgentEvent> {
  const genAI = geminiClient();
  const tools = [{ functionDeclarations: opts.toolkit.declarations }];

  // --- Pick a working model and open the chat (fallback before first token) --
  let chat: ChatSession | null = null;
  let result: GenerateContentStreamResult | null = null;
  let lastErr: unknown;

  for (const modelId of geminiModelCandidates()) {
    try {
      const model = genAI.getGenerativeModel({
        model: modelId,
        systemInstruction: opts.system,
        tools,
        generationConfig: GEMINI_GEN_CONFIG,
      });
      const c = model.startChat({ history: opts.history });
      const r = await c.sendMessageStream(opts.message);
      chat = c;
      result = r;
      break;
    } catch (err) {
      lastErr = err;
      console.error(`[AI_AGENT] model "${modelId}" failed to start, trying next:`, err);
    }
  }

  if (!chat || !result) {
    // Nothing was emitted yet — let the caller fall back to rule-based.
    throw lastErr ?? new Error("All Gemini models failed to start");
  }

  let emitted = false;
  const maxSteps = Math.max(1, env.AI_MAX_TOOL_STEPS);

  for (let step = 0; step < maxSteps; step++) {
    // --- Stream this turn's text as it arrives --------------------------------
    try {
      for await (const chunk of result.stream) {
        let text = "";
        try {
          text = chunk.text();
        } catch {
          // Chunk carried a functionCall (not text) or was filtered — skip it.
          text = "";
        }
        if (text) {
          emitted = true;
          yield { type: "token", text };
        }
      }
    } catch (err) {
      // Mid-stream failure. If we already produced output, end gracefully;
      // otherwise bubble up so the caller can fall back.
      if (emitted) {
        console.error("[AI_AGENT] mid-stream error (ending):", err);
        return;
      }
      throw err;
    }

    const aggregated = await result.response;
    const calls = aggregated.functionCalls?.() ?? [];
    if (!calls.length) return; // Final answer produced.

    if (step === maxSteps - 1) {
      // Out of tool budget — nudge the model to answer with what it has.
      yield { type: "token", text: "" };
    }

    // --- Execute the requested tools and feed results back --------------------
    yield { type: "tool", tools: calls.map((c) => c.name) };

    const responses: Part[] = [];
    for (const call of calls) {
      let output: unknown;
      try {
        output = await opts.toolkit.execute(call.name, (call.args as any) ?? {});
      } catch (err) {
        output = { error: (err as Error).message };
      }
      responses.push({
        functionResponse: { name: call.name, response: wrapToolResult(output) },
      });
    }

    result = await chat.sendMessageStream(responses);
  }
}

/** Non-streaming convenience: drain the stream into a single answer. */
export async function runAgent(
  opts: RunAgentOptions,
): Promise<{ answer: string; toolsUsed: string[] }> {
  let answer = "";
  const used = new Set<string>();
  for await (const ev of runAgentStream(opts)) {
    if (ev.type === "token") answer += ev.text;
    else ev.tools.forEach((t) => used.add(t));
  }
  return { answer: answer.trim(), toolsUsed: Array.from(used) };
}
