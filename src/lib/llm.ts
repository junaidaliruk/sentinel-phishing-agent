import type { Verdict } from "@/lib/types";

export type LlmDecision = {
  verdict: Verdict;
  confidence: number;
  explanation: string;
};

const VALID_VERDICTS: Verdict[] = [
  "phishing",
  "suspicious",
  "legitimate",
  "unknown",
];

function extractJson(text: string): string | null {
  const cleaned = text.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  return cleaned.slice(start, end + 1);
}

export function parseDecision(text: string | null): LlmDecision | null {
  if (!text) return null;

  const json = extractJson(text);
  if (!json) return null;

  try {
    const payload = JSON.parse(json) as Record<string, unknown>;
    const verdict = String(payload.verdict ?? "").toLowerCase() as Verdict;
    const confidence = Number(payload.confidence);

    if (!VALID_VERDICTS.includes(verdict)) return null;
    if (!Number.isFinite(confidence) || confidence < 0 || confidence > 100) {
      return null;
    }

    return {
      verdict,
      confidence: Math.round(confidence),
      explanation: String(payload.explanation ?? "").slice(0, 1200),
    };
  } catch {
    return null;
  }
}

async function groqCompatible(
  apiKey: string,
  model: string,
  baseUrl: string,
  prompt: string,
): Promise<string | null> {
  const response = await fetch(`${baseUrl}/chat/completions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      temperature: 0.2,
      max_tokens: 600,
      response_format: { type: "json_object" },
      messages: [{ role: "user", content: prompt }],
    }),
    signal: AbortSignal.timeout(25_000),
  });

  if (!response.ok) return null;

  const payload = (await response.json()) as {
    choices?: { message?: { content?: string } }[];
  };

  return payload.choices?.[0]?.message?.content ?? null;
}

async function gemini(
  apiKey: string,
  model: string,
  prompt: string,
): Promise<string | null> {
  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0.2, maxOutputTokens: 600 },
      }),
      signal: AbortSignal.timeout(25_000),
    },
  );

  if (!response.ok) return null;

  const payload = (await response.json()) as {
    candidates?: { content?: { parts?: { text?: string }[] } }[];
  };

  return payload.candidates?.[0]?.content?.parts?.[0]?.text ?? null;
}

export async function askModel(prompt: string): Promise<string | null> {
  const apiKey = process.env.LLM_API_KEY;
  if (!apiKey) return null;

  const provider = (process.env.LLM_PROVIDER ?? "groq").toLowerCase();
  const model = process.env.LLM_MODEL ?? "";

  try {
    if (provider === "gemini") {
      return await gemini(apiKey, model || "gemini-2.0-flash", prompt);
    }

    if (provider === "openrouter") {
      return await groqCompatible(
        apiKey,
        model || "meta-llama/llama-3.3-70b-instruct:free",
        "https://openrouter.ai/api/v1",
        prompt,
      );
    }

    return await groqCompatible(
      apiKey,
      model || "llama-3.3-70b-versatile",
      "https://api.groq.com/openai/v1",
      prompt,
    );
  } catch {
    return null;
  }
}
