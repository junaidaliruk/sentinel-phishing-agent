"use client";

import { useState } from "react";
import type { InvestigationReport, Verdict } from "@/lib/types";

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

const verdictStyles: Record<Verdict, string> = {
  phishing: "bg-red-500/15 text-red-300 ring-red-500/40",
  suspicious: "bg-amber-500/15 text-amber-300 ring-amber-500/40",
  legitimate: "bg-emerald-500/15 text-emerald-300 ring-emerald-500/40",
  unknown: "bg-zinc-500/15 text-zinc-300 ring-zinc-500/40",
};

const severityStyles = {
  high: "text-red-300 bg-red-500/10 border-red-500/30",
  medium: "text-amber-300 bg-amber-500/10 border-amber-500/30",
  low: "text-sky-300 bg-sky-500/10 border-sky-500/30",
  info: "text-zinc-300 bg-zinc-500/10 border-zinc-500/30",
};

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

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-8 px-5 py-10 sm:px-8">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-zinc-200 pb-6 dark:border-zinc-800">
        <div>
          <div className="flex items-center gap-3">
            <span className="grid size-9 place-items-center rounded-lg bg-emerald-500/15 text-sm font-bold text-emerald-400 ring-1 ring-emerald-500/40">
              S
            </span>
            <h1 className="text-2xl font-semibold tracking-tight">Sentinel</h1>
          </div>
          <p className="mt-2 max-w-xl text-sm text-zinc-500 dark:text-zinc-400">
            Agentic phishing and scam investigation. Paste an email or URL to
            see the evidence chain behind a verdict.
          </p>
        </div>
        <span className="rounded-full border border-zinc-300 px-3 py-1 text-xs text-zinc-500 dark:border-zinc-700 dark:text-zinc-400">
          AI + Cybersecurity
        </span>
      </header>

      <section className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900/50">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <label htmlFor="investigation-input" className="text-sm font-medium">
            Suspicious email or URL
          </label>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setInput(SAMPLE_EMAIL)}
              className="rounded-lg border border-zinc-300 px-3 py-1 text-xs transition hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
            >
              Load phishing email
            </button>
            <button
              type="button"
              onClick={() => setInput(SAMPLE_URL)}
              className="rounded-lg border border-zinc-300 px-3 py-1 text-xs transition hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
            >
              Load URL
            </button>
          </div>
        </div>

        <textarea
          id="investigation-input"
          value={input}
          onChange={(event) => setInput(event.target.value)}
          placeholder="Paste a raw email (.eml) or a URL here..."
          className="h-48 w-full resize-y rounded-xl border border-zinc-300 bg-zinc-50 p-4 font-mono text-xs leading-relaxed outline-none focus:border-emerald-500 dark:border-zinc-700 dark:bg-zinc-950"
        />

        <div className="mt-4 flex items-center gap-4">
          <button
            type="button"
            onClick={investigate}
            disabled={loading || !input.trim()}
            className="rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-semibold text-zinc-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {loading ? "Investigating..." : "Investigate"}
          </button>
          {error && <p className="text-sm text-red-400">{error}</p>}
        </div>
      </section>

      {report && (
        <section className="flex flex-col gap-5">
          <div className="rounded-2xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900/50">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <span
                  className={`rounded-full px-4 py-1.5 text-sm font-semibold uppercase tracking-wide ring-1 ${verdictStyles[report.verdict]}`}
                >
                  {report.verdict}
                </span>
                <span className="text-sm text-zinc-500 dark:text-zinc-400">
                  {report.confidence}% confidence
                </span>
              </div>
              <span className="font-mono text-xs text-zinc-400">
                {report.mode} · {report.id.slice(0, 8)}
              </span>
            </div>

            <div className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
              <div
                className="h-full rounded-full bg-emerald-500"
                style={{ width: `${report.confidence}%` }}
              />
            </div>

            <p className="mt-5 text-base leading-relaxed">{report.summary}</p>
            <p className="mt-2 text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
              {report.explanation}
            </p>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {report.evidence.map((item, index) => (
              <div
                key={`${item.tool}-${index}`}
                className="rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900/50"
              >
                <div className="flex items-center justify-between gap-3">
                  <span className="font-mono text-xs text-zinc-400">
                    {item.tool}
                  </span>
                  <span
                    className={`rounded border px-2 py-0.5 text-xs ${severityStyles[item.severity]}`}
                  >
                    {item.severity}
                  </span>
                </div>
                <h3 className="mt-2 font-medium">{item.title}</h3>
                <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
                  {item.detail}
                </p>
              </div>
            ))}
          </div>

          <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-4">
            <span className="text-xs font-semibold uppercase tracking-wide text-emerald-400">
              Recommended action
            </span>
            <p className="mt-1 text-sm">{report.recommendedAction}</p>
          </div>
        </section>
      )}
    </main>
  );
}
