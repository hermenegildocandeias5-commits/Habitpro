/**
 * Protecção CSRF para Route Handlers que alteram dados: exige que o pedido venha da mesma origem.
 * (As Server Actions do Next.js já fazem esta verificação automaticamente.)
 */
export function isSameOrigin(headers: Headers, requestUrl: string): boolean {
  const origin = headers.get("origin");
  const fetchSite = headers.get("sec-fetch-site");
  if (fetchSite && fetchSite !== "same-origin") return false;
  if (!origin) return fetchSite === "same-origin";
  const host = headers.get("x-forwarded-host") ?? headers.get("host");
  try {
    const o = new URL(origin);
    if (host) return o.host === host;
    return o.host === new URL(requestUrl).host;
  } catch {
    return false;
  }
}

export function clientIp(headers: Headers): string {
  return headers.get("x-forwarded-for")?.split(",")[0]?.trim() || headers.get("x-real-ip") || "desconhecido";
}
