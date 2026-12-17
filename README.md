# Sentinel — Agentic Phishing Investigation

An agentic security tool that investigates a suspicious email or URL like a SOC analyst and returns an explainable, evidence-backed verdict. Built for ForgeHacks December 2026 (AI + Cybersecurity track).

## Problem

Phishing remains the most effective initial access vector. Existing tools either return an opaque score or require a paid subscription. Sentinel shows the actual evidence chain — sender authentication, lookalike domains, registration age, and page content — then lets a reasoning agent fuse those signals into a plain-language verdict and recommended action.

## What it does

1. Parses raw `.eml` headers and unfolds continuation lines.
2. Checks SPF, DKIM, DMARC, envelope/From alignment, Reply-To anomalies, and display-name brand claims.
3. Extracts every linked URL and checks mixed-case hostnames, IDN/punycode, brand lookalikes, and credential-prompt paths.
4. Looks up domain registration age over free RDAP.
5. Safely fetches linked pages (no JS) to detect credential forms and brand impersonation, refusing loopback, RFC1918, link-local, metadata, and IPv6 private targets.
6. Runs three independent LLM reasoning passes over the evidence, then returns the majority verdict with agreement count and confidence.
7. Falls back to deterministic signal weighting when no API key is configured, so the app still works.

## Architecture

```mermaid
flowchart LR
    U[User pastes email or URL] --> API[POST /api/investigate]
    API --> H[Headers tool]
    API --> L[URL tool]
    API --> S[Sandbox tool]
    H --> E[Evidence array]
    L --> E
    S --> E
    E --> A[Reasoning agent: 3 passes]
    A --> R[Verdict + confidence + explanation]
    R --> UI[React evidence panel]
```

## Stack

Next.js 16 (App Router, Cache Components), React 19, Tailwind CSS 4, TypeScript, Bun 1.4.5. LLM adapter supports Groq, Gemini, and OpenRouter; all other lookups use free public endpoints.

## Quickstart

```bash
bun install
cp .env.example .env.local
bun run dev
```

Open `http://localhost:3000`, load a sample, and click **Investigate**.

Set `LLM_API_KEY` (and optionally `LLM_PROVIDER` / `LLM_MODEL`) to enable the reasoning ensemble. Without a key the app uses the heuristic fallback.

## Evaluation

```bash
bun run eval
```

Runs five labeled samples through the real route handler and writes `eval-results.json`. Latest run: 100% accuracy, precision, recall, and F1 on the local sample set (small set, not a benchmark claim).

## Security notes

The sandbox tool resolves DNS before fetching, blocks non-public addresses, strips URL credentials, disables redirects, caps response size, and times out requests. It never executes JavaScript. RDAP and sandbox failures are reported as informational, never as evidence of safety.

## Judging criteria mapping

- **Real-World Impact:** phishing is a high-volume attack; tool is usable by non-experts.
- **Technical Implementation:** four real analysis tools plus a multi-pass reasoning agent, with an eval harness — not an LLM wrapper.
- **Innovation:** forensic evidence fusion, self-consistency voting, and safe sandboxing in one workflow.
- **Execution:** working UI, local and hosted demo, tests, reproducible evaluation.
- **Presentation:** architecture diagram, README, and a short demo video.

Demo video: _to be added after upload_.
