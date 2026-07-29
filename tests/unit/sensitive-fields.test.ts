import { describe, it, expect } from 'vitest';
import { evaluateField, getEditableKind, collectFieldSignals } from '@/src/privacy/sensitive-fields';

const settings = {
  disableInTelephoneFields: true,
  disableInEmailFields: false,
  disableInNumericFields: true,
};

function input(attrs: Record<string, string>): HTMLInputElement {
  const el = document.createElement('input');
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  return el;
}

describe('getEditableKind', () => {
  it('recognizes text inputs and textareas', () => {
    expect(getEditableKind(input({ type: 'text' }))).toBe('input');
    expect(getEditableKind(document.createElement('textarea'))).toBe('textarea');
  });

  it('recognizes contenteditable', () => {
    const div = document.createElement('div');
    div.setAttribute('contenteditable', 'true');
    expect(getEditableKind(div)).toBe('contenteditable');
  });

  it('rejects non-text inputs and contenteditable=false', () => {
    expect(getEditableKind(input({ type: 'checkbox' }))).toBeNull();
    const div = document.createElement('div');
    div.setAttribute('contenteditable', 'false');
    expect(getEditableKind(div)).toBeNull();
  });
});

describe('evaluateField hard blocks', () => {
  it('blocks password inputs', () => {
    expect(evaluateField(input({ type: 'password' }), settings).eligible).toBe(false);
  });

  it('blocks payment and credential autocomplete tokens', () => {
    for (const token of ['current-password', 'new-password', 'one-time-code', 'cc-number', 'cc-csc', 'cc-exp']) {
      const el = input({ type: 'text', autocomplete: token });
      expect(evaluateField(el, settings).eligible, token).toBe(false);
    }
  });

  it('blocks disabled and readonly fields', () => {
    expect(evaluateField(input({ type: 'text', disabled: '' }), settings).eligible).toBe(false);
    expect(evaluateField(input({ type: 'text', readonly: '' }), settings).eligible).toBe(false);
  });
});

describe('evaluateField heuristic blocks', () => {
  it('blocks fields whose name/id/label indicate secrets', () => {
    expect(evaluateField(input({ type: 'text', name: 'cvv' }), settings).eligible).toBe(false);
    expect(evaluateField(input({ type: 'text', id: 'card-number' }), settings).eligible).toBe(false);
    expect(evaluateField(input({ type: 'text', 'aria-label': 'One time code' }), settings).eligible).toBe(false);
    expect(evaluateField(input({ type: 'text', placeholder: 'Enter your PIN' }), settings).eligible).toBe(false);
  });

  it('blocks telephone fields by default', () => {
    expect(evaluateField(input({ type: 'tel' }), settings).eligible).toBe(false);
    expect(evaluateField(input({ type: 'text', name: 'phone' }), settings).eligible).toBe(false);
  });

  it('allows telephone fields when the setting is off', () => {
    const relaxed = { ...settings, disableInTelephoneFields: false };
    expect(evaluateField(input({ type: 'tel' }), relaxed).eligible).toBe(true);
  });
});

describe('evaluateField allowed fields', () => {
  it('allows plain text and email fields by default', () => {
    expect(evaluateField(input({ type: 'text', name: 'subject' }), settings).eligible).toBe(true);
    expect(evaluateField(input({ type: 'email' }), settings).eligible).toBe(true);
  });

  it('blocks email fields when configured', () => {
    const strict = { ...settings, disableInEmailFields: true };
    expect(evaluateField(input({ type: 'email' }), strict).eligible).toBe(false);
  });

  it('blocks numeric fields when configured', () => {
    expect(evaluateField(input({ type: 'number' }), settings).eligible).toBe(false);
  });
});

describe('collectFieldSignals', () => {
  it('gathers label text via aria-label and ancestor labels', () => {
    const label = document.createElement('label');
    label.textContent = 'Credit Card';
    const el = input({ type: 'text' });
    label.appendChild(el);
    expect(collectFieldSignals(el)).toContain('credit card');
  });
});
