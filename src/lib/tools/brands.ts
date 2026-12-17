export const BRAND_KEYWORDS = [
  "paypal",
  "payroll",
  "microsoft",
  "office365",
  "google",
  "apple",
  "amazon",
  "netflix",
  "facebook",
  "instagram",
  "bank",
];

const OFFICIAL_DOMAINS = [
  "paypal.com",
  "microsoft.com",
  "office.com",
  "outlook.com",
  "google.com",
  "gmail.com",
  "apple.com",
  "icloud.com",
  "amazon.com",
  "netflix.com",
  "facebook.com",
  "instagram.com",
];

const CONFUSABLE_CODES: [number, string][] = [
  [0x0430, "a"],
  [0x0435, "e"],
  [0x043e, "o"],
  [0x0440, "p"],
  [0x0441, "c"],
  [0x0445, "x"],
  [0x0456, "i"],
  [0x0443, "y"],
  [0x0455, "s"],
  [0x03b1, "a"],
  [0x03b5, "e"],
  [0x03bf, "o"],
  [0x03c1, "p"],
];

const CONFUSABLES: Record<string, string> = Object.fromEntries(
  CONFUSABLE_CODES.map(([code, replacement]) => [
    String.fromCharCode(code),
    replacement,
  ]),
);

const MULTI_PART_SUFFIXES = [
  "co.uk",
  "org.uk",
  "com.au",
  "co.in",
  "com.br",
  "co.jp",
];

export function normalizeHost(host: string): string {
  let normalized = "";
  for (const char of host.toLowerCase()) {
    normalized += CONFUSABLES[char] ?? char;
  }
  return normalized.replace(/[^a-z0-9]/g, "");
}

export function matchesBrand(host: string): string | null {
  const normalized = normalizeHost(host);
  return BRAND_KEYWORDS.find((brand) => normalized.includes(brand)) ?? null;
}

export function isOfficialHost(host: string): boolean {
  const clean = host.toLowerCase().replace(/\.$/, "").replace(/^www\./, "");
  return OFFICIAL_DOMAINS.some(
    (domain) => clean === domain || clean.endsWith("." + domain),
  );
}

export function registrableDomain(host: string): string {
  const labels = host.toLowerCase().replace(/\.$/, "").split(".");
  if (labels.length < 2) return host.toLowerCase();

  const lastTwo = labels.slice(-2).join(".");
  if (MULTI_PART_SUFFIXES.includes(lastTwo) && labels.length >= 3) {
    return labels.slice(labels.length - 3).join(".");
  }

  return lastTwo;
}
