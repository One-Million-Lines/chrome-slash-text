/**
 * Domain (host) scope normalization and matching.
 *
 * Supported patterns:
 *   - Exact host:            "mail.google.com"
 *   - Host plus subdomains:  "*.example.com"
 *
 * Schemes, paths, query strings, regular expressions, and public-suffix
 * wildcards such as "*.com" are not accepted.
 */

/**
 * Normalize a host to lowercase ASCII/Punycode. Returns an empty string for
 * inputs that are not valid hosts (e.g. IP-with-port, empty).
 */
export function normalizeHost(input: string): string {
  if (!input) return '';
  let host = input.trim().toLowerCase();
  // Strip a scheme and path if a full URL was passed.
  const schemeMatch = host.match(/^[a-z][a-z0-9+.-]*:\/\//);
  if (schemeMatch) {
    try {
      host = new URL(input).hostname.toLowerCase();
    } catch {
      return '';
    }
  }
  // Drop a trailing dot (fully-qualified form) and any port.
  host = host.replace(/\.$/, '').replace(/:\d+$/, '');
  if (!host) return '';
  try {
    // URL constructor performs IDNA/Punycode conversion for us.
    const u = new URL(`http://${host}`);
    return u.hostname.toLowerCase();
  } catch {
    return '';
  }
}

/**
 * Normalize a domain pattern. Preserves a leading "*." wildcard marker.
 * Returns an empty string when the pattern is invalid.
 */
export function normalizePattern(pattern: string): string {
  const trimmed = pattern.trim().toLowerCase();
  if (trimmed.startsWith('*.')) {
    const base = normalizeHost(trimmed.slice(2));
    if (!base || !base.includes('.')) return '';
    return `*.${base}`;
  }
  const host = normalizeHost(trimmed);
  if (!host || !host.includes('.')) return '';
  return host;
}

/**
 * Does `host` match the given `pattern`?
 *   - Exact patterns match only that host.
 *   - "*.example.com" matches example.com and any subdomain of it.
 */
export function hostMatchesPattern(host: string, pattern: string): boolean {
  const h = normalizeHost(host);
  if (!h) return false;
  const p = normalizePattern(pattern);
  if (!p) return false;
  if (p.startsWith('*.')) {
    const base = p.slice(2);
    return h === base || h.endsWith(`.${base}`);
  }
  return h === p;
}

/** Does `host` match any of the supplied patterns? */
export function hostMatchesAny(host: string, patterns: string[]): boolean {
  return patterns.some((p) => hostMatchesPattern(host, p));
}

/**
 * Is a snippet with the given scope available on `host`?
 * Global snippets are always available; domain snippets require a match.
 */
export function scopeAppliesToHost(
  scope: { kind: 'global' | 'domains'; domains: string[] },
  host: string,
): boolean {
  if (scope.kind === 'global') return true;
  return hostMatchesAny(host, scope.domains);
}
