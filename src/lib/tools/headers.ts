import type { Evidence } from "@/lib/types";
import { isOfficialHost, matchesBrand } from "@/lib/tools/brands";

function parseHeaders(raw: string): Record<string, string> {
  const headers: Record<string, string> = {};
  let current = "";

  for (const line of raw.split(/\r?\n/)) {
    if (line.trim() === "") break;

    if (/^[ \t]/.test(line) && current) {
      headers[current] += ` ${line.trim()}`;
      continue;
    }

    const separator = line.indexOf(":");
    if (separator <= 0) continue;

    current = line.slice(0, separator).trim().toLowerCase();
    headers[current] = line.slice(separator + 1).trim();
  }

  return headers;
}

function addressDomain(value: string): string | null {
  const match = value.match(/@([^\s>]+)/);
  if (!match) return null;
  return match[1].replace(/[>;.]+$/, "").toLowerCase() || null;
}

function displayName(value: string): string {
  const bracket = value.indexOf("<");
  return bracket > 0 ? value.slice(0, bracket) : "";
}

function authenticationResult(value: string, mechanism: string): string | null {
  const match = value.match(
    new RegExp(`(?:^|\\s)${mechanism}=([a-z]+)`, "i"),
  );
  return match ? match[1].toLowerCase() : null;
}

export function analyzeHeaders(raw: string): Evidence[] {
  const headers = parseHeaders(raw);
  const evidence: Evidence[] = [];

  const from = headers.from ?? "";
  const returnPath = headers["return-path"] ?? "";
  const replyTo = headers["reply-to"] ?? "";
  const receivedSpf = headers["received-spf"] ?? "";
  const authResults = headers["authentication-results"] ?? "";

  const spf =
    authenticationResult(authResults, "spf") ??
    (receivedSpf ? receivedSpf.split(" ")[0].toLowerCase() : null);
  const dkim = authenticationResult(authResults, "dkim");
  const dmarc = authenticationResult(authResults, "dmarc");

  if (spf === "fail" || spf === "softfail") {
    evidence.push({
      tool: "headers",
      title: "SPF authentication failed",
      detail: `Received-SPF: ${spf}. The sending host is not authorized for the envelope domain.`,
      severity: "high",
    });
  } else if (spf === "none" || spf === "neutral") {
    evidence.push({
      tool: "headers",
      title: "SPF provides no authentication",
      detail: `SPF result: ${spf}. No sender authorization was established.`,
      severity: "medium",
    });
  }

  if (dkim === "fail" || dkim === "none") {
    evidence.push({
      tool: "headers",
      title: "DKIM signature invalid or absent",
      detail: `Authentication-Results dkim=${dkim}. Message integrity could not be verified.`,
      severity: dkim === "fail" ? "high" : "medium",
    });
  }

  if (dmarc === "fail") {
    evidence.push({
      tool: "headers",
      title: "DMARC alignment failed",
      detail: "Authentication-Results dmarc=fail. The From domain does not align with SPF or DKIM.",
      severity: "high",
    });
  }

  const fromDomain = addressDomain(from);
  const returnDomain = addressDomain(returnPath);

  if (fromDomain && returnDomain && fromDomain !== returnDomain) {
    evidence.push({
      tool: "headers",
      title: "Envelope sender does not match From domain",
      detail: `From domain ${fromDomain} vs Return-Path domain ${returnDomain}. Bounce traffic routes through a different domain.`,
      severity: "high",
    });
  }

  const replyDomain = addressDomain(replyTo);
  if (fromDomain && replyDomain && replyDomain !== fromDomain) {
    evidence.push({
      tool: "headers",
      title: "Replies are redirected to another domain",
      detail: `Reply-To domain ${replyDomain} differs from From domain ${fromDomain}.`,
      severity: "medium",
    });
  }

  const brand = matchesBrand(displayName(from));
  if (brand && fromDomain && !isOfficialHost(fromDomain)) {
    evidence.push({
      tool: "headers",
      title: "Trusted brand claimed in display name",
      detail: `Display name references "${brand}" but the From domain ${fromDomain} is not an official ${brand} domain.`,
      severity: "high",
    });
  }

  if (!authResults && !receivedSpf) {
    evidence.push({
      tool: "headers",
      title: "No sender authentication headers found",
      detail: "The message contains no SPF, DKIM, or DMARC results for the receiving server.",
      severity: "low",
    });
  }

  return evidence;
}
