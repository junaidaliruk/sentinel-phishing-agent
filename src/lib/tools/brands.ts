export function registrableDomain(host: string): string {
  const labels = host.toLowerCase().replace(/\.$/, "").split(".");
  if (labels.length < 2) return host.toLowerCase();

  return labels.slice(-2).join(".");
}
