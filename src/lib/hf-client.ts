// ─────────────────────────────────────────────────────────────────────────────
// hf-client.ts
// Thin wrapper around the HuggingFace Inference API (OpenAI-compatible format).
// Model: Qwen/Qwen2.5-72B-Instruct — free tier via HF_TOKEN
// ─────────────────────────────────────────────────────────────────────────────

const HF_API_BASE = "https://router.huggingface.co/v1";
const HF_MODEL = "Qwen/Qwen2.5-72B-Instruct";

export interface HFMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

/**
 * Call HuggingFace chat completion API.
 * Returns the text content of the first choice.
 * Throws on HTTP error.
 */
export async function hfChat(
  messages: HFMessage[],
  opts: { max_tokens?: number; temperature?: number } = {}
): Promise<string> {
  const token = process.env.HF_TOKEN;
  if (!token) throw new Error("HF_TOKEN is not set");

  const res = await fetch(`${HF_API_BASE}/chat/completions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: HF_MODEL,
      messages,
      max_tokens: opts.max_tokens ?? 1024,
      temperature: opts.temperature ?? 0.3,
      stream: false,
    }),
  });

  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`HF API error ${res.status}: ${body}`);
  }

  const data = await res.json();
  return data.choices?.[0]?.message?.content ?? "";
}

/**
 * Extract JSON from a model response that may contain markdown fences.
 */
export function extractJSON(text: string): string {
  // Strip ```json ... ``` or ``` ... ```
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (fenced) return fenced[1].trim();
  // Try to find the first { or [ and last } or ]
  const start = Math.min(
    text.indexOf("{") === -1 ? Infinity : text.indexOf("{"),
    text.indexOf("[") === -1 ? Infinity : text.indexOf("[")
  );
  const endBrace = text.lastIndexOf("}");
  const endBracket = text.lastIndexOf("]");
  const end = Math.max(endBrace, endBracket);
  if (start < Infinity && end > start) {
    return text.slice(start, end + 1);
  }
  return text.trim();
}
