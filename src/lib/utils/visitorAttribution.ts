export const DIRECT_SOURCE = "direct-or-unknown";

/** Keep only external HTTP(S) hostnames and a same-origin path, without URL queries. */
export function normalizeVisitorAttribution(
  input: { referrer?: string; landingPath?: string },
  origin: string
) {
  const site = new URL(origin);
  let source = DIRECT_SOURCE;
  try {
    const referrer = new URL(input.referrer ?? "");
    const host = referrer.hostname.toLowerCase().replace(/^www\./, "");
    const siteHost = site.hostname.toLowerCase().replace(/^www\./, "");
    if (
      ["http:", "https:"].includes(referrer.protocol) &&
      host !== siteHost &&
      host.length <= 253
    ) {
      source = host;
    }
  } catch {
    /* No referrer is a direct or unknown visit. */
  }

  let landingPath = "/";
  const path = input.landingPath ?? "/";
  if (path.startsWith("/") && !path.startsWith("//") && !/[\\\u0000-\u001f\u007f]/.test(path)) {
    const url = new URL(path, site);
    if (url.origin === site.origin) landingPath = url.pathname;
  }
  return { source, landingPath };
}

export function getVisitorDay(now = new Date()) {
  const date = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul" }).format(now);
  const expires = new Date(new Date(`${date}T00:00:00+09:00`).getTime() + 24 * 60 * 60 * 1000);
  return { date, expires };
}
