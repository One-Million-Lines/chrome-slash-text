/**
 * Stable identifier + timestamp helpers.
 * Uses the Web Crypto UUID generator available in all extension contexts.
 */

export function newId(): string {
  // crypto.randomUUID is available in service workers, content scripts, and pages.
  return crypto.randomUUID();
}

export function nowIso(): string {
  return new Date().toISOString();
}
