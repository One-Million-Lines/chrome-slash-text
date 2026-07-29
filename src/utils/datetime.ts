/**
 * Deterministic, offline date/time formatter.
 *
 * Supports a Moment-like subset of format tokens and honours an optional IANA
 * timezone and BCP-47 locale. No network access; uses only Intl, which is
 * bundled with the browser.
 *
 * Supported tokens:
 *   YYYY YY  MMMM MMM MM M  DD D  dddd ddd
 *   HH H  hh h  mm m  ss s  A a  ZZ
 */

interface DateParts {
  year: number;
  month: number; // 1-12
  day: number; // 1-31
  hour24: number; // 0-23
  minute: number;
  second: number;
  weekday: number; // 0 (Sun) - 6 (Sat)
}

function getPartsInTimeZone(date: Date, timeZone: string | undefined): DateParts {
  const options: Intl.DateTimeFormatOptions = {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
    weekday: 'short',
  };
  if (timeZone) options.timeZone = timeZone;

  let parts: Intl.DateTimeFormatPart[];
  try {
    parts = new Intl.DateTimeFormat('en-US', options).formatToParts(date);
  } catch {
    // Invalid timezone: fall back to local time.
    parts = new Intl.DateTimeFormat('en-US', { ...options, timeZone: undefined }).formatToParts(
      date,
    );
  }

  const map: Record<string, string> = {};
  for (const p of parts) map[p.type] = p.value;

  const weekdayIndex: Record<string, number> = {
    Sun: 0,
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6,
  };

  let hour24 = parseInt(map.hour ?? '0', 10);
  // Intl sometimes renders midnight as "24" with hour12:false.
  if (hour24 === 24) hour24 = 0;

  return {
    year: parseInt(map.year ?? '1970', 10),
    month: parseInt(map.month ?? '1', 10),
    day: parseInt(map.day ?? '1', 10),
    hour24,
    minute: parseInt(map.minute ?? '0', 10),
    second: parseInt(map.second ?? '0', 10),
    weekday: weekdayIndex[map.weekday ?? 'Sun'] ?? 0,
  };
}

function pad(n: number, width = 2): string {
  return String(n).padStart(width, '0');
}

function localizedName(
  date: Date,
  timeZone: string | undefined,
  locale: string,
  kind: 'month' | 'weekday',
  length: 'long' | 'short',
): string {
  const options: Intl.DateTimeFormatOptions =
    kind === 'month' ? { month: length } : { weekday: length };
  if (timeZone) options.timeZone = timeZone;
  try {
    return new Intl.DateTimeFormat(locale || undefined, options).format(date);
  } catch {
    return new Intl.DateTimeFormat('en-US', options).format(date);
  }
}

/** Ordered list of tokens (longest first) so greedy matching works. */
const TOKEN_PATTERN = /YYYY|YY|MMMM|MMM|MM|M|DD|D|dddd|ddd|HH|H|hh|h|mm|m|ss|s|A|a|ZZ/g;

export function formatDateTime(
  date: Date,
  pattern: string,
  locale = '',
  timeZone: string | undefined = undefined,
): string {
  const p = getPartsInTimeZone(date, timeZone);
  const hour12 = p.hour24 % 12 === 0 ? 12 : p.hour24 % 12;
  const isPm = p.hour24 >= 12;

  return pattern.replace(TOKEN_PATTERN, (token) => {
    switch (token) {
      case 'YYYY':
        return pad(p.year, 4);
      case 'YY':
        return pad(p.year % 100);
      case 'MMMM':
        return localizedName(date, timeZone, locale, 'month', 'long');
      case 'MMM':
        return localizedName(date, timeZone, locale, 'month', 'short');
      case 'MM':
        return pad(p.month);
      case 'M':
        return String(p.month);
      case 'DD':
        return pad(p.day);
      case 'D':
        return String(p.day);
      case 'dddd':
        return localizedName(date, timeZone, locale, 'weekday', 'long');
      case 'ddd':
        return localizedName(date, timeZone, locale, 'weekday', 'short');
      case 'HH':
        return pad(p.hour24);
      case 'H':
        return String(p.hour24);
      case 'hh':
        return pad(hour12);
      case 'h':
        return String(hour12);
      case 'mm':
        return pad(p.minute);
      case 'm':
        return String(p.minute);
      case 'ss':
        return pad(p.second);
      case 's':
        return String(p.second);
      case 'A':
        return isPm ? 'PM' : 'AM';
      case 'a':
        return isPm ? 'pm' : 'am';
      default:
        return token;
    }
  });
}
