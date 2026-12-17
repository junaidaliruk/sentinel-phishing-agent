export type Verdict = "phishing" | "suspicious" | "legitimate" | "unknown";

export type InputType = "email" | "url";

export type EvidenceSeverity = "high" | "medium" | "low" | "info";

export type Evidence = {
  tool: string;
  title: string;
  detail: string;
  severity: EvidenceSeverity;
};

export type InvestigationReport = {
  id: string;
  inputType: InputType;
  verdict: Verdict;
  confidence: number;
  summary: string;
  explanation: string;
  recommendedAction: string;
  evidence: Evidence[];
  createdAt: string;
  mode: "stub" | "live";
};
