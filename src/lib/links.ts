export type UrlResult = { ok: true; url: string } | { ok: false; error: string };

/**
 * Validates a user-entered reference URL. Bare domains ("example.com") get https:// prepended.
 * Only http(s) URLs with a plausible hostname are accepted (no javascript:, data:, etc.).
 */
export function validateUrl(input: string): UrlResult {
  const raw = (input ?? '').trim();
  if (!raw) return { ok: false, error: 'Please enter a URL.' };
  if (/\s/.test(raw)) return { ok: false, error: 'URLs cannot contain spaces.' };

  // "host:port" (localhost:3000, example.com:8080/x) is not a scheme; "javascript:…", "data:…",
  // "ftp://…" are.
  const schemeMatch = /^([a-z][a-z0-9+.-]*):(.*)$/i.exec(raw);
  const looksLikePort = !!schemeMatch && /^\d+([/?#]|$)/.test(schemeMatch[2]);
  const hasScheme = !!schemeMatch && !looksLikePort;
  if (hasScheme && !/^https?:\/\//i.test(raw)) {
    return { ok: false, error: 'Only http:// and https:// links are allowed.' };
  }
  const candidate = hasScheme ? raw : `https://${raw.replace(/^\/\//, '')}`;

  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    return { ok: false, error: 'That does not look like a valid URL.' };
  }
  const host = parsed.hostname;
  const isIp = /^\d{1,3}(\.\d{1,3}){3}$/.test(host);
  const validHost =
    host === 'localhost' ||
    isIp ||
    /^(?=.{1,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i.test(host) ||
    /^(?=.{1,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+xn--[a-z0-9-]{1,59}$/i.test(host);
  if (!validHost) return { ok: false, error: 'That does not look like a valid website address.' };
  return { ok: true, url: parsed.href };
}

/** Hostname without "www." — "" when the URL cannot be parsed. */
export function domainOf(url: string): string {
  try {
    const u = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(url) ? url : `https://${url}`);
    return u.hostname.replace(/^www\./i, '');
  } catch {
    return '';
  }
}

export const faviconUrl = (url: string): string =>
  `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domainOf(url))}&sz=32`;
