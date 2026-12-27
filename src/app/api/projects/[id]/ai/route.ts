import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth/session";
import { getOwnedProject } from "@/lib/modules/projects";
import { aiChatSchema } from "@/lib/validations";
import { streamProjectAssistant } from "@/lib/ai/assistant";
import { publicFeatures } from "@/lib/env";
import { loadHistory, sseResponse, jsonError } from "@/lib/ai/sse";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Params = { params: { id: string } };

/**
 * POST /api/projects/:id/ai — the project-scoped assistant.
 * Streams the answer as Server-Sent Events, remembers the conversation, and
 * (via the agentic engine) can call the project's data tools on demand.
 */
export async function POST(req: Request, { params }: Params) {
  let user;
  try {
    user = await requireUser();
  } catch {
    return jsonError("Authentication required", 401);
  }

  // Ownership check — resolves id OR slug and returns the canonical project.
  let project;
  try {
    project = await getOwnedProject(user.id, params.id);
  } catch {
    return jsonError("Project not found", 404);
  }

  let body;
  try {
    body = aiChatSchema.parse(await req.json());
  } catch {
    return jsonError("Invalid request", 400);
  }

  const projectId = project.id;

  // Resolve (or create) the conversation.
  let conversationId = body.conversationId ?? null;
  if (conversationId) {
    const existing = await prisma.aiConversation.findFirst({
      where: { id: conversationId, userId: user.id, projectId },
      select: { id: true },
    });
    if (!existing) conversationId = null;
  }
  if (!conversationId) {
    const convo = await prisma.aiConversation.create({
      data: { userId: user.id, projectId, title: body.message.slice(0, 60) },
    });
    conversationId = convo.id;
  }

  const history = await loadHistory(conversationId);
  const uid = user.id;
  const message = body.message;
  const convoId = conversationId;

  return sseResponse(async (send) => {
    send("meta", { conversationId: convoId, llmAvailable: publicFeatures.aiLlm });

    let full = "";
    const tools = new Set<string>();
    let mode: "llm" | "rule-based" = "rule-based";

    for await (const ev of streamProjectAssistant(uid, projectId, message, history)) {
      if (ev.type === "token") {
        full += ev.text;
        send("token", { text: ev.text });
      } else if (ev.type === "tool") {
        ev.tools.forEach((t) => tools.add(t));
        send("tools", { toolsUsed: Array.from(tools) });
      } else {
        mode = ev.mode;
        send("mode", { mode });
      }
    }

    try {
      await prisma.aiMessage.createMany({
        data: [
          { conversationId: convoId, role: "USER", content: message },
          {
            conversationId: convoId,
            role: "ASSISTANT",
            content: full || "(no answer)",
            toolsUsed: Array.from(tools),
          },
        ],
      });
      await prisma.aiConversation.update({
        where: { id: convoId },
        data: { updatedAt: new Date() },
      });
    } catch (err) {
      console.error("[AI_PERSIST]", err);
    }

    send("done", { conversationId: convoId, mode });
  });
}
