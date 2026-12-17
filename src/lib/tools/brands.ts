const MULTI_PART_SUFFIXES = ["co.uk", "org.uk"];

export function registrableDomain(host: string): string {
  const labels = host.toLowerCase().replace(/\.$/, "").split(".");
  if (labels.length < 2) return host.toLowerCase();

  const lastTwo = labels.slice(-2).join(".");
  if (MULTI_PART_SUFFIXES.includes(lastTwo) && labels.length >= 3) {
    return labels.slice(labels.length - 3).join(".");
  }

  return lastTwo;
}
