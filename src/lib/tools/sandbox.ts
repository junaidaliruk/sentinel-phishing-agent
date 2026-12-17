import { lookup } from "node:dns/promises";
import type { Evidence } from "@/lib/types";
import { extractUrls } from "@/lib/tools/urls";
import { isOfficialHost, matchesBrand } from "@/lib/tools/brands";

const MAX_TARGETS = 3;
const FETCH_TIMEOUT_MS = 6000;
const MAX_BYTES = 200_000;

function isPrivateAddress(address: string): boolean {
  const ipv4Mapped = address.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/i);
  const ip = ipv4Mapped ? ipv4Mapped[1] : address;

  if (
    ip === "::1" ||
    /^f[cd]/.test(ip) ||
    /^fe80/i.test(ip) ||
    ip.startsWith("::")
  ) {
    return true;
  }

  const octets = ip.split(".").map(Number);
  if (octets.length !== 4 || octets.some((value) => !Number.isInteger(value))) {
    return true;
  }

  const [a, b] = octets;
  return (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    a >= 224 ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 100 && b >= 64 && b <= 127)
  );
}

async function resolvePublicHost(
  hostname: string,
): Promise<{ ok: true } | { ok: false; reason: string }> {
  try {
    const addresses = await lookup(hostname, { all: true });
    if (addresses.length === 0) {
      return { ok: false, reason: "no DNS records resolved" };
    }

    const privateAddress = addresses.find((entry) =>
      isPrivateAddress(entry.address),
    );

    if (privateAddress) {
      return {
        ok: false,
        reason: `resolves to non-public address ${privateAddress.address}`,
      };
    }

    return { ok: true };
  } catch {
    return { ok: false, reason: "DNS resolution failed" };
  }
}

async function fetchPage(url: string): Promise<string | null> {
  const response = await fetch(url, {
    redirect: "manual",
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    headers: {
      "User-Agent":
        "Mozilla/5.0 (compatible; SentinelSecurityScanner/1.0; +research)",
      Accept: "text/html,application/xhtml+xml",
    },
  });

  if (!response.ok) return null;

  const buffer = await response.arrayBuffer();
  return new TextDecoder().decode(buffer.slice(0, MAX_BYTES));
}

export async function analyzeSandbox(text: string): Promise<Evidence[]> {
  const evidence: Evidence[] = [];

  for (const url of extractUrls(text).slice(0, MAX_TARGETS)) {
    let parsed: URL;

    try {
      parsed = new URL(url);
    } catch {
      continue;
    }

    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      continue;
    }

    parsed.username = "";
    parsed.password = "";

    const hostname = parsed.hostname;
    const resolution = await resolvePublicHost(hostname);

    if (!resolution.ok) {
      evidence.push({
        tool: "sandbox",
        title: "Sandbox fetch blocked",
        detail: `${hostname} ${resolution.reason}. Refusing to fetch non-public targets.`,
        severity: "medium",
      });
      continue;
    }

    let html: string | null;

    try {
      html = await fetchPage(parsed.toString());
    } catch {
      continue;
    }

    if (!html) continue;

    const passwordFields = (html.match(/type\s*=\s*["']?password/i) ?? []).length;
    const forms = (html.match(/<form\b/gi) ?? []).length;
    const title = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? "";
    const brand = matchesBrand(title);

    if (passwordFields > 0 && forms > 0) {
      evidence.push({
        tool: "sandbox",
        title: "Credential form on linked page",
        detail: `${hostname} serves ${forms} form(s) with ${passwordFields} password field(s).`,
        severity: "high",
      });
    }

    if (brand && !isOfficialHost(hostname)) {
      evidence.push({
        tool: "sandbox",
        title: "Page impersonates a trusted brand",
        detail: `Page title references "${brand}" but the content is hosted on ${hostname}.`,
        severity: "high",
      });
    }
  }

  return evidence;
}
