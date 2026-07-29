import { describe, it, expect } from 'vitest';
import {
  normalizeHost,
  normalizePattern,
  hostMatchesPattern,
  scopeAppliesToHost,
} from '@/src/domain/scopes';

describe('normalizeHost', () => {
  it('lowercases and strips ports and trailing dots', () => {
    expect(normalizeHost('Mail.Google.com')).toBe('mail.google.com');
    expect(normalizeHost('example.com:8080')).toBe('example.com');
    expect(normalizeHost('example.com.')).toBe('example.com');
  });

  it('extracts the hostname from a full URL', () => {
    expect(normalizeHost('https://sub.example.com/path?q=1')).toBe('sub.example.com');
  });

  it('converts unicode hosts to punycode', () => {
    expect(normalizeHost('münchen.de')).toBe('xn--mnchen-3ya.de');
  });

  it('returns empty for invalid input', () => {
    expect(normalizeHost('')).toBe('');
    expect(normalizeHost('   ')).toBe('');
  });
});

describe('normalizePattern', () => {
  it('preserves a wildcard marker', () => {
    expect(normalizePattern('*.Example.com')).toBe('*.example.com');
  });

  it('rejects bare-tld wildcards and schemes', () => {
    expect(normalizePattern('*.com')).toBe('');
    expect(normalizePattern('*')).toBe('');
    expect(normalizePattern('https://example.com')).toBe('example.com');
  });

  it('requires a dotted host', () => {
    expect(normalizePattern('localhost')).toBe('');
  });
});

describe('hostMatchesPattern', () => {
  it('matches exact hosts only', () => {
    expect(hostMatchesPattern('mail.google.com', 'mail.google.com')).toBe(true);
    expect(hostMatchesPattern('other.google.com', 'mail.google.com')).toBe(false);
  });

  it('matches base and subdomains for wildcard patterns', () => {
    expect(hostMatchesPattern('example.com', '*.example.com')).toBe(true);
    expect(hostMatchesPattern('a.example.com', '*.example.com')).toBe(true);
    expect(hostMatchesPattern('a.b.example.com', '*.example.com')).toBe(true);
    expect(hostMatchesPattern('notexample.com', '*.example.com')).toBe(false);
  });

  it('does not match unrelated hosts', () => {
    expect(hostMatchesPattern('evil-example.com', 'example.com')).toBe(false);
  });
});

describe('scopeAppliesToHost', () => {
  it('global scope always applies', () => {
    expect(scopeAppliesToHost({ kind: 'global', domains: [] }, 'anything.com')).toBe(true);
  });

  it('domain scope requires a matching pattern', () => {
    const scope = { kind: 'domains' as const, domains: ['*.example.com'] };
    expect(scopeAppliesToHost(scope, 'app.example.com')).toBe(true);
    expect(scopeAppliesToHost(scope, 'example.org')).toBe(false);
  });
});
