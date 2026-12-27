import { GoogleGenerativeAI } from "@google/generative-ai";
import { env, features } from "@/lib/env";

/**
 * LLM PROVIDER ABSTRACTION
 * ----------------------------------------------------------------------------
 * Provider-agnostic text generation. Supports Google Gemini (default) and
 * OpenAI. If no key is configured, `isLlmAvailable()` is false and callers fall
 * back to the deterministic rule-based engine — so the assistant ALWAYS works.
 *
 * Shared generation config + model-candidate helpers live here so both the
 * single-shot path (`generateAnswer`) and the agentic path (`agent.ts`) stay
 * consistent and resilient to a retired/renamed model id.
 */

/** Generation config shared by every Gemini call. 4096 tokens avoids mid-answer
 * truncation; temperature 0.5 keeps answers helpful but grounded. */
export const GEMINI_GEN_CONFIG = {
  temperature: 0.5,
  topP: 0.95,
  maxOutputTokens: 4096,
} as const;

export function isLlmAvailable(): boolean {
  return features.aiLlm;
}

export function activeProvider(): "gemini" | "openai" | "none" {
  if (env.AI_PROVIDER === "gemini" && env.GEMINI_API_KEY) return "gemini";
  if (env.AI_PROVIDER === "openai" && env.OPENAI_API_KEY) return "openai";
  if (env.GEMINI_API_KEY) return "gemini";
  if (env.OPENAI_API_KEY) return "openai";
  return "none";
}

/** A single shared Gemini client (created lazily, reused across requests). */
let _genAI: GoogleGenerativeAI | null = null;
export function geminiClient(): GoogleGenerativeAI {
  if (!_genAI) _genAI = new GoogleGenerativeAI(env.GEMINI_API_KEY);
  return _genAI;
}

/** Ordered, de-duplicated list of model ids to try (primary first). */
export function geminiModelCandidates(): string[] {
  const fallbacks = env.GEMINI_FALLBACK_MODELS.split(",")
    .map((m) => m.trim())
    .filter(Boolean);
  return Array.from(new Set([env.GEMINI_MODEL, ...fallbacks]));
}

export async function generateAnswer(
  systemPrompt: string,
  userMessage: string,
): Promise<string> {
  const provider = activeProvider();
  if (provider === "gemini") return generateWithGemini(systemPrompt, userMessage);
  if (provider === "openai") return generateWithOpenAI(systemPrompt, userMessage);
  throw new Error("No LLM provider configured");
}

/**
 * Single-shot Gemini generation. Tries each candidate model in order so a
 * retired/renamed primary model never breaks the feature.
 */
async function generateWithGemini(system: string, user: string): Promise<string> {
  const genAI = geminiClient();
  let lastErr: unknown;
  for (const modelId of geminiModelCandidates()) {
    try {
      const model = genAI.getGenerativeModel({
        model: modelId,
        systemInstruction: system,
        generationConfig: GEMINI_GEN_CONFIG,
      });
      const result = await model.generateContent(user);
      // `.text()` throws if the response was blocked by a safety filter.
      const text = result.response.text().trim();
      if (!text) throw new Error("Empty response from Gemini");
      return text;
    } catch (err) {
      lastErr = err;
      console.error(`[AI_GEMINI] model "${modelId}" failed, trying next:`, err);
    }
  }
  throw lastErr ?? new Error("All Gemini models failed");
}

async function generateWithOpenAI(system: string, user: string): Promise<string> {
  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${env.OPENAI_API_KEY}`,
    },
    body: JSON.stringify({
      model: env.OPENAI_MODEL,
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
      temperature: 0.4,
      max_tokens: 1500,
    }),
  });
  if (!res.ok) {
    throw new Error(`OpenAI request failed: ${res.status}`);
  }
  const data = (await res.json()) as {
    choices?: { message?: { content?: string } }[];
  };
  return (data.choices?.[0]?.message?.content ?? "").trim();
}
