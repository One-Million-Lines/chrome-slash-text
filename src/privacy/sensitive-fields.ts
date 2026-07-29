/**
 * Sensitive-field detection (spec §7).
 *
 * Determines whether the extension may activate in a given editable element.
 * Hard blocks (passwords, payment credentials, one-time codes, disabled /
 * read-only fields) can never be overridden. Heuristic blocks are conservative
 * and derived from local signals only (id, name, labels, ARIA). No field
 * contents are ever read here.
 */

export type EditableKind = 'input' | 'textarea' | 'contenteditable';

export interface EligibilitySettings {
  disableInTelephoneFields: boolean;
  disableInEmailFields: boolean;
  disableInNumericFields: boolean;
}

export interface BlockResult {
  eligible: boolean;
  /** Machine-readable reason for a block (for debug logs only). */
  reason?: string;
  kind?: EditableKind;
}

/** Text-like input types that can receive expanded text. */
const TEXT_INPUT_TYPES = new Set([
  'text',
  'search',
  'url',
  'email',
  'tel',
  'number',
  'password',
  '',
]);

/** Autocomplete tokens that hard-block activation (credentials + payment). */
const BLOCKED_AUTOCOMPLETE = new Set([
  'current-password',
  'new-password',
  'one-time-code',
  'cc-number',
  'cc-csc',
  'cc-exp',
  'cc-exp-month',
  'cc-exp-year',
]);

export function getEditableKind(el: Element | null): EditableKind | null {
  if (!el) return null;
  const tag = el.tagName;

  if (tag === 'TEXTAREA') return 'textarea';

  if (tag === 'INPUT') {
    const type = (el.getAttribute('type') ?? '').toLowerCase();
    return TEXT_INPUT_TYPES.has(type) ? 'input' : null;
  }

  // contenteditable (including inside open shadow roots)
  const ce = el.getAttribute?.('contenteditable');
  if (ce === 'false') return null;
  if (ce === '' || ce === 'true' || ce === 'plaintext-only') return 'contenteditable';
  if ((el as HTMLElement).isContentEditable) return 'contenteditable';

  return null;
}

function isDisabledOrReadonly(el: Element): boolean {
  const input = el as HTMLInputElement;
  if (input.disabled) return true;
  if (input.readOnly) return true;
  if (el.hasAttribute('disabled')) return true;
  if (el.getAttribute('aria-disabled') === 'true') return true;
  if (el.getAttribute('aria-readonly') === 'true') return true;
  return false;
}

/** Collect lowercased identifying text from an element for heuristic checks. */
export function collectFieldSignals(el: Element): string {
  const parts: string[] = [];
  const push = (v: string | null | undefined) => {
    if (v) parts.push(v);
  };

  push(el.getAttribute('id'));
  push(el.getAttribute('name'));
  push(el.getAttribute('placeholder'));
  push(el.getAttribute('aria-label'));
  push(el.getAttribute('autocomplete'));

  // aria-labelledby referenced text
  const labelledBy = el.getAttribute('aria-labelledby');
  if (labelledBy) {
    const doc = el.ownerDocument;
    for (const id of labelledBy.split(/\s+/)) {
      push(doc?.getElementById(id)?.textContent ?? '');
    }
  }

  // Associated <label> elements
  const labels = (el as HTMLInputElement).labels;
  if (labels) {
    for (const label of Array.from(labels)) push(label.textContent);
  }

  // Ancestor label
  const ancestorLabel = el.closest?.('label');
  if (ancestorLabel) push(ancestorLabel.textContent);

  return parts.join(' ').toLowerCase();
}

/** Heuristic patterns that indicate a hard-sensitive field. */
const SENSITIVE_PATTERNS: Array<{ re: RegExp; reason: string }> = [
  { re: /pass(word|wd|phrase)|passwd/, reason: 'password' },
  { re: /(^|[^a-z])pin([^a-z]|$)/, reason: 'pin' },
  { re: /cvv|cvc|card.?verification|security.?code/, reason: 'cvv' },
  { re: /card.?number|cc.?num|credit.?card|card.?no\b/, reason: 'card-number' },
  { re: /one.?time|(^|[^a-z])otp([^a-z]|$)|verification.?code|auth.?code|2fa|mfa/, reason: 'otp' },
  { re: /security.?(question|answer)|secret.?(question|answer)/, reason: 'security-answer' },
];

const TELEPHONE_PATTERN = /phone|telephone|(^|[^a-z])tel([^a-z]|$)|mobile|(^|[^a-z])cell/;

/**
 * Evaluate whether the extension may activate in `el`.
 * Returns `{ eligible: false, reason }` when blocked.
 */
export function evaluateField(el: Element, settings: EligibilitySettings): BlockResult {
  const kind = getEditableKind(el);
  if (!kind) return { eligible: false, reason: 'not-editable' };

  if (isDisabledOrReadonly(el)) return { eligible: false, reason: 'disabled-or-readonly', kind };

  // Hard block: password input type.
  if (kind === 'input' && (el.getAttribute('type') ?? '').toLowerCase() === 'password') {
    return { eligible: false, reason: 'password', kind };
  }

  // Hard block: autocomplete credential/payment tokens.
  const autocomplete = (el.getAttribute('autocomplete') ?? '').toLowerCase();
  if (autocomplete) {
    for (const token of autocomplete.split(/\s+/)) {
      if (BLOCKED_AUTOCOMPLETE.has(token)) return { eligible: false, reason: `autocomplete:${token}`, kind };
    }
  }

  const signals = collectFieldSignals(el);

  // Heuristic hard blocks (not user-overridable).
  for (const { re, reason } of SENSITIVE_PATTERNS) {
    if (re.test(signals)) return { eligible: false, reason: `heuristic:${reason}`, kind };
  }

  const inputType = kind === 'input' ? (el.getAttribute('type') ?? '').toLowerCase() : '';

  // Configurable field-type blocks.
  if (settings.disableInEmailFields && inputType === 'email') {
    return { eligible: false, reason: 'email-disabled', kind };
  }
  if (settings.disableInNumericFields && inputType === 'number') {
    return { eligible: false, reason: 'numeric-disabled', kind };
  }
  if (inputType === 'tel' && settings.disableInTelephoneFields) {
    return { eligible: false, reason: 'telephone-disabled', kind };
  }
  if (settings.disableInTelephoneFields && TELEPHONE_PATTERN.test(signals) && inputType !== 'email') {
    return { eligible: false, reason: 'telephone-heuristic', kind };
  }

  return { eligible: true, kind };
}
