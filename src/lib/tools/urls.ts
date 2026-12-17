import type { Evidence } from "@/lib/types";
import { isOfficialHost, matchesBrand, registrableDomain } from "@/lib/tools/brands";

const URL_PATTERN = /https?:\/\/[^\s<>"'`]+/gi;
const SENSITIVE_PATH = /login|signin|verify|secure|account|password|confirm/i;

export function extractUrls(text: string): string[] {
  const matches = text.match(URL_PATTERN) ?? [];
  const cleaned = matches.map((url) => url.replace(/[.,;:!?)\]}'"]+$/, ""));
  return [...new Set(cleaned)].slice(0, 12);
}

async function checkDomainAge(hostname: string): Promise<Evidence> {
  const domain = registrableDomain(hostname);

  try {
    const response = await fetch(
      `https://rdap.org/domain/${encodeURIComponent(domain)}`,
      {
        headers: { Accept: "application/rdap+json" },
        signal: AbortSignal.timeout(4000),
      },
    );

    if (!response.ok) {
      throw new Error(`RDAP returned ${response.status}`);
    }

    const payload = (await response.json()) as {
      events?: { eventAction?: string; eventDate?: string }[];
    };

    const registration = payload.events?.find(
      (event) => event.eventAction === "registration" && event.eventDate,
    );

    if (!registration?.eventDate) {
      return {
        tool: "urls",
        title: "Registration date unavailable",
        detail: `RDAP for ${domain} returned no registration event.`,
        severity: "info",
      };
    }

    const ageDays = Math.floor(
      (Date.now() - new Date(registration.eventDate).getTime()) / 86_400_000,
    );

    if (ageDays < 45) {
      return {
        tool: "urls",
        title: "Newly registered domain",
        detail: `${domain} was registered ${ageDays} days ago, which is common for throwaway phishing infrastructure.`,
        severity: "high",
      };
    }

    return {
      tool: "urls",
      title: "Domain registration age checked",
      detail: `${domain} was registered ${ageDays} days ago.`,
      severity: "info",
    };
  } catch {
    return {
      tool: "urls",
      title: "Domain age lookup unavailable",
      detail: `RDAP lookup for ${domain} failed or timed out; this is not evidence of safety.`,
      severity: "info",
    };
  }
}

export async function analyzeUrls(text: string): Promise<Evidence[]> {
  const evidence: Evidence[] = [];
  const urls = extractUrls(text);
  const checkedDomains = new Set<string>();

  for (const url of urls) {
    let parsed: URL;

    try {
      parsed = new URL(url);
    } catch {
      continue;
    }

    const hostname = parsed.hostname;
    const rawHost =
      url.slice(url.indexOf("://") + 3).split(/[/?#]/)[0].split("@").pop() ??
      hostname;

    if (rawHost.includes("xn--") || /[^\x00-\x7f]/.test(rawHost)) {
      evidence.push({
        tool: "urls",
        title: "Internationalized domain in link",
        detail: `${rawHost} uses encoded or non-ASCII characters that can hide lookalike names.`,
        severity: "high",
      });
    }

    if (/[A-Z]/.test(rawHost)) {
      evidence.push({
        tool: "urls",
        title: "Mixed-case domain in link",
        detail: `${rawHost} uses mixed capitalization, a common way to disguise characters in a brand name.`,
        severity: "medium",
      });
    }

    const brand = matchesBrand(rawHost.replace(/I/g, "l"));
    if (brand && !isOfficialHost(rawHost)) {
      evidence.push({
        tool: "urls",
        title: "Brand lookalike domain",
        detail: `${rawHost} contains "${brand}" but is not an official ${brand} domain.`,
        severity: "high",
      });
    }

    if (SENSITIVE_PATH.test(parsed.pathname) && (brand || /[A-Z]/.test(rawHost))) {
      evidence.push({
        tool: "urls",
        title: "Credential prompt on lookalike host",
        detail: `${rawHost}${parsed.pathname} presents a sign-in or verification path on a suspicious host.`,
        severity: "high",
      });
    }

    const domain = registrableDomain(hostname);
    if (!checkedDomains.has(domain)) {
      checkedDomains.add(domain);
      evidence.push(await checkDomainAge(hostname));
    }
  }

  return evidence;
}
