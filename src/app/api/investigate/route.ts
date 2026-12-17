import type {
  Evidence,
  InputType,
  InvestigationReport,
  Verdict,
} from "@/lib/types";
import { runAgent } from "@/lib/agent";
import { analyzeHeaders } from "@/lib/tools/headers";
import { analyzeSandbox } from "@/lib/tools/sandbox";
import { analyzeUrls } from "@/lib/tools/urls";

const MAX_INPUT_LENGTH = 50_000;

function detectInputType(input: string): InputType {
  return /^https?:\/\//i.test(input) && !/@/.test(input) ? "url" : "email";
}

function deriveVerdict(evidence: Evidence[]): Verdict {
  if (evidence.some((item) => item.severity === "high")) return "phishing";
  if (evidence.some((item) => item.severity === "medium")) return "suspicious";
  return "unknown";
}

function deriveConfidence(evidence: Evidence[], verdict: Verdict): number {
  if (evidence.length === 0) return 20;

  const high = evidence.filter((item) => item.severity === "high").length;
  const medium = evidence.filter((item) => item.severity === "medium").length;
  const low = evidence.filter((item) => item.severity === "low").length;

  const score = 40 + high * 15 + medium * 8 + low * 2;
  return Math.min(95, verdict === "unknown" ? Math.min(score, 45) : score);
}

function recommendedAction(verdict: Verdict): string {
  if (verdict === "phishing") {
    return "Do not click links or enter credentials. Report the message and delete it.";
  }
  if (verdict === "suspicious") {
    return "Verify through the organization's official website or phone number, not through links in the message.";
  }
  return "No strong phishing signals found. Avoid entering credentials until the sender is confirmed.";
}

export async function POST(request: Request) {
  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const input =
    typeof body === "object" && body !== null && "input" in body
      ? (body as { input: unknown }).input
      : undefined;

  if (typeof input !== "string" || !input.trim()) {
    return Response.json({ error: "input is required" }, { status: 400 });
  }

  if (input.length > MAX_INPUT_LENGTH) {
    return Response.json({ error: "input is too large" }, { status: 413 });
  }

  const trimmed = input.trim();
  const inputType = detectInputType(trimmed);

  const [headerEvidence, urlEvidence, sandboxEvidence] = await Promise.all([
    inputType === "email"
      ? Promise.resolve(analyzeHeaders(trimmed))
      : Promise.resolve([] as Evidence[]),
    analyzeUrls(trimmed),
    analyzeSandbox(trimmed),
  ]);

  const evidence = [...headerEvidence, ...urlEvidence, ...sandboxEvidence];
  const heuristicVerdict = deriveVerdict(evidence);
  const high = evidence.filter((item) => item.severity === "high").length;
  const medium = evidence.filter((item) => item.severity === "medium").length;

  const outcome = await runAgent(trimmed, evidence, {
    verdict: heuristicVerdict,
    confidence: deriveConfidence(evidence, heuristicVerdict),
    explanation: `Heuristic assessment from ${evidence.length} signals: ${high} high-severity and ${medium} medium-severity.`,
  });

  const agentEvidence: Evidence = {
    tool: "agent",
    title: outcome.usedLlm
      ? "Reasoning ensemble"
      : "Heuristic decision (no LLM configured)",
    detail: outcome.usedLlm
      ? `${outcome.agreement} of ${outcome.passes} independent passes agreed on "${outcome.verdict}".`
      : "LLM_API_KEY is not set; the verdict comes from deterministic signal weighting only.",
    severity: "info",
  };

  const allEvidence = [...evidence, agentEvidence];

  const report: InvestigationReport = {
    id: crypto.randomUUID(),
    inputType,
    verdict: outcome.verdict,
    confidence: outcome.confidence,
    summary: `${allEvidence.length} signals collected (${high} high, ${medium} medium), fused by a reasoning agent.`,
    explanation: outcome.explanation,
    recommendedAction: recommendedAction(outcome.verdict),
    evidence: allEvidence,
    createdAt: new Date().toISOString(),
    mode: "live",
  };

  return Response.json(report);
}
