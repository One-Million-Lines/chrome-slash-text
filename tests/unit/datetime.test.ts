import { describe, it, expect } from 'vitest';
import { formatDateTime } from '@/src/utils/datetime';

describe('formatDateTime', () => {
  const date = new Date('2026-07-29T14:05:09Z'); // a Wednesday

  it('formats common date patterns in UTC', () => {
    expect(formatDateTime(date, 'YYYY-MM-DD', 'en-US', 'UTC')).toBe('2026-07-29');
    expect(formatDateTime(date, 'DD/MM/YYYY', 'en-US', 'UTC')).toBe('29/07/2026');
  });

  it('formats 24h and 12h time', () => {
    expect(formatDateTime(date, 'HH:mm:ss', 'en-US', 'UTC')).toBe('14:05:09');
    expect(formatDateTime(date, 'hh:mm A', 'en-US', 'UTC')).toBe('02:05 PM');
  });

  it('honours the timezone', () => {
    // 14:05 UTC is 10:05 in New York (EDT, summer).
    expect(formatDateTime(date, 'HH:mm', 'en-US', 'America/New_York')).toBe('10:05');
  });

  it('formats localized month and weekday names', () => {
    expect(formatDateTime(date, 'MMMM', 'en-US', 'UTC')).toBe('July');
    expect(formatDateTime(date, 'dddd', 'en-US', 'UTC')).toBe('Wednesday');
    expect(formatDateTime(date, 'ddd', 'en-US', 'UTC')).toBe('Wed');
  });

  it('falls back to local time for an invalid timezone', () => {
    const out = formatDateTime(date, 'YYYY', 'en-US', 'Not/AZone');
    expect(out).toMatch(/^\d{4}$/);
  });

  it('handles midnight correctly', () => {
    const midnight = new Date('2026-01-01T00:00:00Z');
    expect(formatDateTime(midnight, 'HH:mm', 'en-US', 'UTC')).toBe('00:00');
    expect(formatDateTime(midnight, 'hh:mm A', 'en-US', 'UTC')).toBe('12:00 AM');
  });
});
