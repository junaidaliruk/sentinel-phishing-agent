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

export function normalizeHost(host: string): string {
  let normalized = "";
  for (const char of host.toLowerCase()) {
    normalized += CONFUSABLES[char] ?? char;
  }
  return normalized.replace(/[^a-z0-9]/g, "");
}
