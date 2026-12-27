"use client";

import * as React from "react";
import { Send, Wrench, User, Cpu, Zap, AlertTriangle } from "lucide-react";
import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/shared/loading";
import { cn } from "@/lib/utils";

interface Message {
  role: "user" | "assistant";
  content: string;
  toolsUsed?: string[];
  mode?: "llm" | "rule-based";
}

/**
 * Reusable assistant chat. `endpoint` differs for project vs global assistant.
 *
 * Consumes a Server-Sent Events stream from the API: the answer is rendered
 * token-by-token, the tools the agent used are shown as they run, and a badge
 * reports whether the answer came from the LLM or the rule-based fallback.
 */
export function AiChat({
  endpoint,
  suggestions,
  title = "AI Assistant",
}: {
  endpoint: string;
  suggestions: string[];
  title?: string;
}) {
  const [messages, setMessages] = React.useState<Message[]>([]);
  const [input, setInput] = React.useState("");
  const [pending, setPending] = React.useState(false);
  const [conversationId, setConversationId] = React.useState<string | null>(null);
  const [llmAvailable, setLlmAvailable] = React.useState<boolean | null>(null);
  const scrollRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, pending]);

  /** Patch the most recent assistant message in place. */
  const patchAssistant = React.useCallback(
    (patch: (m: Message) => Partial<Message>) => {
      setMessages((prev) => {
        const copy = [...prev];
        for (let i = copy.length - 1; i >= 0; i--) {
          if (copy[i].role === "assistant") {
            copy[i] = { ...copy[i], ...patch(copy[i]) };
            break;
          }
        }
        return copy;
      });
    },
    [],
  );

  async function submit(text: string) {
    const message = text.trim();
    if (!message || pending) return;
    setInput("");
    setMessages((m) => [
      ...m,
      { role: "user", content: message },
      { role: "assistant", content: "" },
    ]);
    setPending(true);

    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message, conversationId }),
        credentials: "same-origin",
      });

      if (!res.ok) {
        const j = await res.json().catch(() => null);
        throw new Error(j?.message ?? `Request failed (${res.status})`);
      }
      if (!res.body) throw new Error("No response stream");

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      const handleEvent = (raw: string) => {
        let event = "message";
        let dataStr = "";
        for (const line of raw.split("\n")) {
          if (line.startsWith("event:")) event = line.slice(6).trim();
          else if (line.startsWith("data:")) dataStr += line.slice(5).trim();
        }
        let data: any = {};
        try {
          data = dataStr ? JSON.parse(dataStr) : {};
        } catch {
          return;
        }
        switch (event) {
          case "meta":
            if (data.conversationId) setConversationId(data.conversationId);
            if (typeof data.llmAvailable === "boolean") setLlmAvailable(data.llmAvailable);
            break;
          case "token":
            patchAssistant((m) => ({ content: m.content + (data.text ?? "") }));
            break;
          case "tools":
            patchAssistant(() => ({ toolsUsed: data.toolsUsed ?? [] }));
            break;
          case "mode":
            patchAssistant(() => ({ mode: data.mode }));
            break;
          case "done":
            if (data.conversationId) setConversationId(data.conversationId);
            break;
          case "error":
            patchAssistant((m) => ({
              content:
                (m.content ? m.content + "\n\n" : "") +
                `⚠️ ${data.message ?? "Something went wrong."}`,
            }));
            break;
        }
      };

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        let sep: number;
        while ((sep = buffer.indexOf("\n\n")) !== -1) {
          const chunk = buffer.slice(0, sep);
          buffer = buffer.slice(sep + 2);
          if (chunk.trim()) handleEvent(chunk);
        }
      }
    } catch (err: any) {
      patchAssistant((m) => ({
        content:
          (m.content ? m.content + "\n\n" : "") +
          `⚠️ Sorry, something went wrong: ${err?.message ?? "unknown error"}`,
      }));
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="flex h-[calc(100vh-16rem)] min-h-[28rem] flex-col rounded-xl border bg-card">
      <div className="flex items-center justify-between gap-2 border-b px-4 py-3">
        <div className="flex items-center gap-2">
          <Logo showText={false} size={18} />
          <span className="text-sm font-semibold">{title}</span>
        </div>
        {llmAvailable === false && (
          <span className="flex items-center gap-1 rounded-full bg-amber-500/10 px-2 py-0.5 text-[11px] font-medium text-amber-600 dark:text-amber-400">
            <AlertTriangle className="h-3 w-3" /> Limited mode — set GEMINI_API_KEY
          </span>
        )}
      </div>

      <div ref={scrollRef} className="flex-1 space-y-4 overflow-y-auto p-4">
        {messages.length === 0 && (
          <div className="flex h-full flex-col items-center justify-center text-center">
            <Logo showText={false} size={44} />
            <p className="mt-3 text-sm font-medium">Ask me anything</p>
            <p className="mt-1 max-w-sm text-xs text-muted-foreground">
              Anything at all — your projects (commits, issues, deployments,
              incidents), engineering and code, or general questions. I pull real
              data from your projects when it helps.
            </p>
            <div className="mt-4 flex max-w-md flex-wrap justify-center gap-2">
              {suggestions.map((s) => (
                <button
                  key={s}
                  onClick={() => submit(s)}
                  className="rounded-full border px-3 py-1.5 text-xs text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((m, i) => (
          <div key={i} className={cn("flex gap-3", m.role === "user" && "flex-row-reverse")}>
            {m.role === "user" ? (
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-muted">
                <User className="h-4 w-4" />
              </div>
            ) : (
              <Logo showText={false} size={28} className="shrink-0" />
            )}
            <div className={cn("max-w-[85%] space-y-1.5", m.role === "user" && "text-right")}>
              <div
                className={cn(
                  "inline-block rounded-xl px-3 py-2 text-left text-sm",
                  m.role === "user" ? "bg-primary text-primary-foreground" : "bg-muted",
                )}
              >
                {m.role === "assistant" && !m.content && pending ? (
                  <span className="flex items-center gap-2 text-muted-foreground">
                    <Spinner /> Thinking…
                  </span>
                ) : (
                  <Markdown text={m.content} />
                )}
              </div>
              {m.role === "assistant" && (m.mode || (m.toolsUsed && m.toolsUsed.length > 0)) && (
                <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
                  {m.mode === "llm" && (
                    <span className="flex items-center gap-1">
                      <Zap className="h-3 w-3" /> AI
                    </span>
                  )}
                  {m.mode === "rule-based" && (
                    <span className="flex items-center gap-1">
                      <Cpu className="h-3 w-3" /> Rule-based
                    </span>
                  )}
                  {m.toolsUsed && m.toolsUsed.length > 0 && (
                    <span className="flex items-center gap-1">
                      <Wrench className="h-3 w-3" />
                      {m.toolsUsed.join(", ")}
                    </span>
                  )}
                </p>
              )}
            </div>
          </div>
        ))}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit(input);
        }}
        className="flex items-center gap-2 border-t p-3"
      >
        <Input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask anything…"
          disabled={pending}
        />
        <Button type="submit" size="icon" disabled={pending || !input.trim()}>
          <Send className="h-4 w-4" />
        </Button>
      </form>
    </div>
  );
}

/* ========================================================================== *
 * Lightweight, dependency-free markdown renderer
 * Handles: fenced code blocks, headings, ordered/unordered lists, and inline
 * **bold**, *italic*, `code`, and [links](url).
 * ========================================================================== */

function Markdown({ text }: { text: string }) {
  const blocks = React.useMemo(() => parseBlocks(text), [text]);
  return <div className="space-y-2">{blocks.map((b, i) => renderBlock(b, i))}</div>;
}

type Block =
  | { kind: "code"; lang: string; code: string }
  | { kind: "heading"; level: number; text: string }
  | { kind: "ul"; items: string[] }
  | { kind: "ol"; items: string[] }
  | { kind: "p"; text: string };

function parseBlocks(text: string): Block[] {
  const lines = text.replace(/\r\n/g, "\n").split("\n");
  const blocks: Block[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    // Fenced code block
    const fence = line.match(/^```(\w*)\s*$/);
    if (fence) {
      const lang = fence[1] ?? "";
      const code: string[] = [];
      i++;
      while (i < lines.length && !/^```\s*$/.test(lines[i])) {
        code.push(lines[i]);
        i++;
      }
      i++; // skip closing fence
      blocks.push({ kind: "code", lang, code: code.join("\n") });
      continue;
    }

    // Heading
    const heading = line.match(/^(#{1,6})\s+(.*)$/);
    if (heading) {
      blocks.push({ kind: "heading", level: heading[1].length, text: heading[2] });
      i++;
      continue;
    }

    // Unordered list
    if (/^\s*[-*•]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*[-*•]\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*[-*•]\s+/, ""));
        i++;
      }
      blocks.push({ kind: "ul", items });
      continue;
    }

    // Ordered list
    if (/^\s*\d+[.)]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*\d+[.)]\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*\d+[.)]\s+/, ""));
        i++;
      }
      blocks.push({ kind: "ol", items });
      continue;
    }

    // Blank line
    if (line.trim() === "") {
      i++;
      continue;
    }

    // Paragraph (consume consecutive non-blank, non-special lines)
    const para: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() !== "" &&
      !/^```/.test(lines[i]) &&
      !/^(#{1,6})\s+/.test(lines[i]) &&
      !/^\s*[-*•]\s+/.test(lines[i]) &&
      !/^\s*\d+[.)]\s+/.test(lines[i])
    ) {
      para.push(lines[i]);
      i++;
    }
    blocks.push({ kind: "p", text: para.join("\n") });
  }

  return blocks;
}

function renderBlock(b: Block, key: number): React.ReactNode {
  switch (b.kind) {
    case "code":
      return (
        <pre
          key={key}
          className="overflow-x-auto rounded-lg bg-black/80 p-3 text-xs leading-relaxed text-slate-100"
        >
          <code>{b.code}</code>
        </pre>
      );
    case "heading": {
      const size =
        b.level <= 1 ? "text-base" : b.level === 2 ? "text-sm" : "text-[13px]";
      return (
        <p key={key} className={cn("font-semibold", size)}>
          <Inline text={b.text} />
        </p>
      );
    }
    case "ul":
      return (
        <ul key={key} className="list-disc space-y-1 pl-5">
          {b.items.map((it, j) => (
            <li key={j}>
              <Inline text={it} />
            </li>
          ))}
        </ul>
      );
    case "ol":
      return (
        <ol key={key} className="list-decimal space-y-1 pl-5">
          {b.items.map((it, j) => (
            <li key={j}>
              <Inline text={it} />
            </li>
          ))}
        </ol>
      );
    default:
      return (
        <p key={key} className="whitespace-pre-wrap leading-relaxed">
          <Inline text={b.text} />
        </p>
      );
  }
}

/** Inline markdown: escape HTML, then **bold**, *italic*, `code`, [links](url). */
function Inline({ text }: { text: string }) {
  const html = text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(
      /`([^`]+?)`/g,
      '<code class="rounded bg-black/10 px-1 font-mono text-xs dark:bg-white/10">$1</code>',
    )
    .replace(
      /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g,
      '<a href="$2" target="_blank" rel="noopener noreferrer" class="underline underline-offset-2">$1</a>',
    )
    .replace(/\*\*([^*]+?)\*\*/g, "<strong>$1</strong>")
    .replace(/(^|[^*])\*([^*]+?)\*(?!\*)/g, "$1<em>$2</em>");
  return <span dangerouslySetInnerHTML={{ __html: html }} />;
}
