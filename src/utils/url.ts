const SECRET_PARAM = /token|auth|session|signature|^sig$|^code$|ticket|secret|password|otp|api.?key/i;

/**
 * Absolute http(s) URL with credential-like parameters removed, so that a login token in
 * an address never reaches a CSV file. Anything that is not http(s) gives null.
 */
export function safeUrl(raw: string | null, base?: string): string | null {
  if (!raw || !URL.canParse(raw, base)) return null;
  const url = new URL(raw, base);
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
  url.username = '';
  url.password = '';
  for (const name of Array.from(url.searchParams.keys())) {
    if (SECRET_PARAM.test(name)) url.searchParams.delete(name);
  }
  // Single-page apps can carry parameters in the fragment as well: keep the route only.
  const route = url.hash.split(/[?&]/)[0]!;
  url.hash = route.includes('=') ? '' : route;
  return url.href;
}
