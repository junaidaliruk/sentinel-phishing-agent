import { writeFileSync } from "node:fs";
import { POST } from "../src/app/api/investigate/route";
import type { InvestigationReport, Verdict } from "../src/lib/types";

type Sample = {
  name: string;
  input: string;
  expected: Verdict;
};

const samples: Sample[] = [
  {
    name: "payroll lookalike",
    expected: "phishing",
    input: [
      'From: "Payroll Team" <payroll@payroI-support.com>',
      "Return-Path: <bounce@secure-mail-delivery.net>",
      "Received-SPF: fail (domain of secure-mail-delivery.net does not designate sender)",
      "Authentication-Results: spf=fail dkim=none dmarc=fail",
      "",
      "Verify your payroll here: https://payroI-support.verify-account-secure.com/login",
    ].join("\n"),
  },
  {
    name: "spoofed bank with punycode",
    expected: "phishing",
    input: [
      'From: "Bank Security" <security@banksupport-update.com>',
      "Authentication-Results: spf=fail dmarc=fail",
      "",
      "https://xn--bnk-7oa.com/secure/verify",
    ].join("\n"),
  },
  {
    name: "bare credential URL",
    expected: "suspicious",
    input: "https://account-verify-secure.example.com/login",
  },
  {
    name: "plain note",
    expected: "unknown",
    input: "Hey, are we still meeting tomorrow at 10?",
  },
  {
    name: "authenticated legitimate mail",
    expected: "unknown",
    input: [
      "From: Alice <alice@example.com>",
      "Received-SPF: pass (sender is authorized)",
      "Authentication-Results: spf=pass dkim=pass dmarc=pass",
      "",
      "The document is attached. Thanks!",
    ].join("\n"),
  },
];

async function classify(input: string): Promise<InvestigationReport> {
  const request = new Request("http://sentinel.local/api/investigate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ input }),
  });
  const response = await POST(request);

  if (!response.ok) {
    throw new Error(`Investigation failed with ${response.status}`);
  }

  return (await response.json()) as InvestigationReport;
}

const results: {
  name: string;
  expected: Verdict;
  actual: Verdict;
  confidence: number;
  evidenceCount: number;
  correct: boolean;
}[] = [];

for (const sample of samples) {
  const report = await classify(sample.input);
  const correct = report.verdict === sample.expected;

  results.push({
    name: sample.name,
    expected: sample.expected,
    actual: report.verdict,
    confidence: report.confidence,
    evidenceCount: report.evidence.length,
    correct,
  });

  console.log(
    `${correct ? "PASS" : "FAIL"}  ${sample.name.padEnd(28)} expected=${sample.expected.padEnd(11)} actual=${report.verdict.padEnd(11)} confidence=${report.confidence} evidence=${report.evidence.length}`,
  );
}

const truePositive = results.filter(
  (row) => row.expected === "phishing" && row.actual === "phishing",
).length;
const falsePositive = results.filter(
  (row) => row.expected !== "phishing" && row.actual === "phishing",
).length;
const falseNegative = results.filter(
  (row) => row.expected === "phishing" && row.actual !== "phishing",
).length;

const precision =
  truePositive + falsePositive === 0
    ? 0
    : truePositive / (truePositive + falsePositive);
const recall =
  truePositive + falseNegative === 0
    ? 0
    : truePositive / (truePositive + falseNegative);
const f1 =
  precision + recall === 0 ? 0 : (2 * precision * recall) / (precision + recall);
const accuracy = results.filter((row) => row.correct).length / results.length;

console.log("");
console.log(`samples=${results.length} accuracy=${(accuracy * 100).toFixed(1)}%`);
console.log(
  `precision=${(precision * 100).toFixed(1)}% recall=${(recall * 100).toFixed(1)}% f1=${(f1 * 100).toFixed(1)}%`,
);

writeFileSync(
  "eval-results.json",
  JSON.stringify(
    {
      generatedAt: new Date().toISOString(),
      accuracy,
      precision,
      recall,
      f1,
      results,
    },
    null,
    2,
  ),
);
