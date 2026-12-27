import type { Content } from "@google/generative-ai";
import { prisma } from "@/lib/prisma";

/**
 * SSE (Server-Sent Events) helpers for the streaming AI routes.
 * ----------------------------------------------------------------------------
 * Event protocol emitted to the browser:
 *   event: meta   data: { conversationId, llmAvailable }   (sent once, first)
 *   event: mode   data: { mode: "llm" | "rule-based" }      (how it's answered)
 *   event: tools  data: { toolsUsed: string[] }             (cumulative)
 *   event: token  data: { text }                            (streamed answer)
 *   event: done   data: { conversationId, mode }            (sent once, last)
 *   event: error  data: { message }                         (on failure)
 */

/** Load recent conversation turns as Gemini chat history (oldest → newest). */
export async function loadHistory(
  conversationId: string,
  limit = 12,
): Promise<Content[]> {
  const msgs = await prisma.aiMessage.findMany({
    where: { conversationId, role: { in: ["USER", "ASSISTANT"] } },
    orderBy: { createdAt: "desc" },
    take: limit,
    select: { role: true, content: true },
  });
  return msgs
    .reverse()
    .map((m) => ({
      role: m.role === "USER" ? "user" : "model",
      parts: [{ text: m.content }],
    }));
}

export type SseSend = (event: string, data: unknown) => void;

/** Build a streaming `text/event-stream` Response driven by `run`. */
export function sseResponse(run: (send: SseSend) => Promise<void>): Response {
  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send: SseSend = (event, data) =>
        controller.enqueue(
          encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`),
        );
      try {
        await run(send);
      } catch (err) {
        console.error("[AI_SSE]", err);
        try {
          send("error", { message: "Something went wrong generating a response." });
        } catch {
          /* stream already closed */
        }
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      // Disable proxy buffering (nginx) so tokens flush immediately.
      "X-Accel-Buffering": "no",
    },
  });
}

/** 401/400 JSON responses for the streaming routes (before the stream opens). */
export function jsonError(message: string, status: number): Response {
  return new Response(JSON.stringify({ success: false, message }), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}
