"use client";

import { useState } from "react";
import type {
  EvidenceSeverity,
  InvestigationReport,
  Verdict,
} from "@/lib/types";

const SAMPLE_EMAIL = `From: "Payroll Team" <payroll@payroI-support.com>
To: employee@example.com
Subject: Action required: verify your payroll account
Date: Mon, 21 Dec 2026 09:14:22 +0000
Return-Path: <bounce@secure-mail-delivery.net>
Received-SPF: fail (domain of bounce@secure-mail-delivery.net does not designate sender)

Hello,

Your payroll account needs verification. Sign in here to avoid payment delays:
https://payroI-support.verify-account-secure.com/login

Once verified, confirm your bank details by replying to this email.`;

const SAMPLE_URL = "https://payroI-support.verify-account-secure.com/login";

const severityStyles: Record<
  EvidenceSeverity,
  { shape: string; chip: string; rail: string; bar: string }
> = {
  high: {
    shape: "▲",
    chip: "border-[#6b3b3b] bg-[#2b1c1c] text-[#e8b4b4]",
    rail: "bg-[#c97878]",
    bar: "bg-[#c97878]",
  },
  medium: {
    shape: "●",
    chip: "border-[#6b5730] bg-[#2a2418] text-[#e3c68c]",
    rail: "bg-[#c2a05f]",
    bar: "bg-[#c2a05f]",
  },
  low: {
    shape: "◆",
    chip: "border-[#34536b] bg-[#18222b] text-[#a9c9de]",
    rail: "bg-[#6f9cbb]",
    bar: "bg-[#6f9cbb]",
  },
  info: {
    shape: "—",
    chip: "border-line bg-surface2 text-faint",
    rail: "bg-[#4a5563]",
    bar: "bg-[#4a5563]",
  },
};

const verdictStyles: Record<Verdict, { shape: string; chip: string }> = {
  phishing: {
    shape: "▲",
    chip: "border-[#6b3b3b] bg-[#2b1c1c] text-[#e8b4b4]",
  },
  suspicious: {
    shape: "●",
    chip: "border-[#6b5730] bg-[#2a2418] text-[#e3c68c]",
  },
  legitimate: {
    shape: "◆",
    chip: "border-[#34553f] bg-[#18251c] text-[#a9d4b8]",
  },
  unknown: {
    shape: "—",
    chip: "border-line bg-surface2 text-muted",
  },
};

const steps = [
  { n: "1", title: "Headers", detail: "SPF, DKIM, DMARC and sender alignment" },
  { n: "2", title: "Links", detail: "Lookalike hosts, punycode and domain age" },
  { n: "3", title: "Sandbox", detail: "Page content, with private hosts blocked" },
  { n: "4", title: "Reasoning", detail: "Three passes, majority verdict" },
];

export default function Home() {
  const [input, setInput] = useState("");
  const [report, setReport] = useState<InvestigationReport | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function investigate() {
    if (!input.trim() || loading) return;

    setLoading(true);
    setError(null);
    setReport(null);

    try {
      const response = await fetch("/api/investigate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ input }),
      });

      const payload = await response.json();

      if (!response.ok) {
        setError(payload.error ?? `Request failed (${response.status})`);
        return;
      }

      setReport(payload as InvestigationReport);
    } catch {
      setError("Could not reach the investigation service.");
    } finally {
      setLoading(false);
    }
  }

  const counts = {
    high: report?.evidence.filter((e) => e.severity === "high").length ?? 0,
    medium: report?.evidence.filter((e) => e.severity === "medium").length ?? 0,
    low: report?.evidence.filter((e) => e.severity === "low").length ?? 0,
    info: report?.evidence.filter((e) => e.severity === "info").length ?? 0,
  };
  const total = report?.evidence.length ?? 0;
  const aiActive =
    report?.evidence.some(
      (e) => e.tool === "agent" && e.title === "Reasoning ensemble",
    ) ?? false;

  return (
    <div className="min-h-screen bg-bg text-ink">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-4">
          <div className="flex items-center gap-3">
            <span className="grid size-8 place-items-center rounded-md border border-line bg-surface2 text-sm font-semibold text-accent">
              S
            </span>
            <div className="flex items-baseline gap-3">
              <span className="text-sm font-semibold tracking-tight">Sentinel</span>
              <span className="hidden text-xs text-faint sm:inline">
                Phishing triage
              </span>
            </div>
          </div>
          <a
            href="https://github.com/junaidaliruk/sentinel-phishing-agent"
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs text-muted underline decoration-line underline-offset-4 transition hover:text-accent"
          >
            Source code
          </a>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-5 py-10">
        <section className="border-b border-line pb-7">
          <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-faint">
            Threat triage
          </p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">
            Investigate a suspicious email or link
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted">
            Sentinel collects authentication, domain and page evidence, then
            returns a verdict you can explain to someone else.
          </p>
        </section>

        <div className="mt-8 grid gap-6 lg:grid-cols-[1.15fr_0.85fr]">
          <section className="rounded-xl border border-line bg-surface p-5">
            <div className="flex items-baseline justify-between gap-4">
              <label htmlFor="investigation-input" className="text-sm font-medium">
                Suspicious content
              </label>
              <span className="font-mono text-[11px] text-faint">
                {input.length.toLocaleString()} chars
              </span>
            </div>

            <textarea
              id="investigation-input"
              value={input}
              onChange={(event) => setInput(event.target.value)}
              placeholder="Paste raw email headers or a URL..."
              className="mt-3 h-56 w-full resize-y rounded-lg border border-line bg-bg p-4 font-mono text-xs leading-relaxed text-ink outline-none transition placeholder:text-faint focus:border-accent/60 focus:ring-1 focus:ring-accent/30"
            />

            <div className="mt-3 flex flex-wrap gap-4 text-xs">
              <button
                type="button"
                onClick={() => setInput(SAMPLE_EMAIL)}
                className="text-muted underline decoration-line underline-offset-4 transition hover:text-accent"
              >
                Use phishing email sample
              </button>
              <button
                type="button"
                onClick={() => setInput(SAMPLE_URL)}
                className="text-muted underline decoration-line underline-offset-4 transition hover:text-accent"
              >
                Use URL sample
              </button>
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={investigate}
                disabled={loading || !input.trim()}
                className="rounded-lg border border-accent/60 bg-accent px-5 py-2.5 text-sm font-semibold text-[#0b1714] transition hover:bg-[#9ee6d6] disabled:cursor-not-allowed disabled:opacity-40"
              >
                {loading ? "Investigating..." : "Run investigation"}
              </button>
              <span className="text-xs text-faint">
                No account needed. Free RDAP lookups; optional LLM key.
              </span>
            </div>

            {error && (
              <p className="mt-4 rounded-lg border border-[#6b3b3b] bg-[#2b1c1c] px-4 py-3 text-sm text-[#e8b4b4]">
                {error}
              </p>
            )}
          </section>

          <section className="rounded-xl border border-line bg-surface p-5">
            <h2 className="text-sm font-semibold">How a verdict is formed</h2>
            <ol className="mt-5 space-y-4">
              {steps.map((step) => (
                <li key={step.n} className="flex gap-3">
                  <span className="grid size-6 shrink-0 place-items-center rounded border border-line bg-surface2 font-mono text-[11px] text-muted">
                    {step.n}
                  </span>
                  <div>
                    <div className="text-sm font-medium">{step.title}</div>
                    <div className="mt-0.5 text-xs text-faint">{step.detail}</div>
                  </div>
                </li>
              ))}
            </ol>
            <p className="mt-5 border-t border-line pt-4 text-xs leading-relaxed text-faint">
              Each signal carries a severity label and a shape, so the result
              stays readable without relying on color alone.
            </p>
          </section>
        </div>

        {!report && (
          <div className="mt-6 rounded-xl border border-dashed border-line bg-surface/50 p-10 text-center">
            <p className="text-sm font-medium">No investigation yet</p>
            <p className="mt-1 text-xs text-faint">
              Load a sample or paste a suspicious email to see the evidence chain.
            </p>
          </div>
        )}

        {report && (
          <div className="mt-8 grid gap-6 lg:grid-cols-[1.35fr_1fr]">
            <section>
              <div className="flex items-baseline justify-between border-b border-line pb-3">
                <h2 className="text-sm font-semibold">Evidence chain</h2>
                <span className="font-mono text-xs text-faint">
                  {total} signals
                </span>
              </div>
              <ol className="divide-y divide-line">
                {report.evidence.map((item, index) => {
                  const style = severityStyles[item.severity];
                  return (
                    <li key={`${item.tool}-${index}`} className="relative py-4 pl-4">
                      <span
                        className={`absolute left-0 top-5 h-6 w-1 rounded-full ${style.rail}`}
                        aria-hidden="true"
                      />
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded border px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide ${style.chip}`}
                        >
                          <span aria-hidden="true" className="mr-1">
                            {style.shape}
                          </span>
                          {item.severity}
                        </span>
                        <span className="font-mono text-[11px] text-faint">
                          {item.tool}
                        </span>
                      </div>
                      <h3 className="mt-2 text-sm font-medium">{item.title}</h3>
                      <p className="mt-1 text-xs leading-relaxed text-muted">
                        {item.detail}
                      </p>
                    </li>
                  );
                })}
              </ol>
            </section>

            <aside className="h-fit rounded-xl border border-line bg-surface p-5">
              <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-faint">
                Verdict
              </p>
              <div
                className={`mt-3 inline-flex items-center gap-2 rounded-md border px-3 py-2 text-sm font-semibold ${verdictStyles[report.verdict].chip}`}
              >
                <span aria-hidden="true">{verdictStyles[report.verdict].shape}</span>
                {report.verdict}
              </div>

              <p className="mt-5 text-sm leading-relaxed text-ink">
                {report.summary}
              </p>
              <p className="mt-2 text-sm leading-relaxed text-muted">
                {report.explanation}
              </p>

              <div className="mt-6 border-t border-line pt-4">
                <div className="flex items-baseline justify-between">
                  <span className="text-xs font-medium text-muted">
                    Confidence inputs
                  </span>
                  <span className="font-mono text-sm text-ink">
                    {report.confidence}%
                  </span>
                </div>
                <div className="mt-2 flex h-1.5 w-full overflow-hidden rounded-full bg-surface2">
                  {(["high", "medium", "low", "info"] as const).map((key) =>
                    counts[key] > 0 ? (
                      <div
                        key={key}
                        className={severityStyles[key].bar}
                        style={{ width: `${(counts[key] / (total || 1)) * 100}%` }}
                      />
                    ) : null,
                  )}
                </div>
                <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-faint">
                  <span>{counts.high} high</span>
                  <span>{counts.medium} medium</span>
                  <span>{counts.low} low</span>
                  <span>{counts.info} info</span>
                </div>
              </div>

              <div className="mt-5 border-t border-line pt-4 text-xs text-muted">
                AI reasoning:{" "}
                <span className={aiActive ? "text-accent" : "text-faint"}>
                  {aiActive
                    ? "active — three independent passes"
                    : "inactive — heuristic fallback"}
                </span>
              </div>

              <div className="mt-5 rounded-lg border border-accent/30 bg-accent/5 p-4">
                <div className="text-[11px] font-medium uppercase tracking-[0.16em] text-accent">
                  Recommended action
                </div>
                <p className="mt-2 text-sm leading-relaxed text-ink">
                  {report.recommendedAction}
                </p>
              </div>
            </aside>
          </div>
        )}
      </main>
    </div>
  );
}
