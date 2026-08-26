/**
 * Fill-in field modal (spec §6.6). Collects values for a snippet's fields before
 * insertion. Rendered in an extension-owned shadow root with a trapped focus
 * loop. Resolves to the entered values, or null when cancelled.
 */
import type { FillField } from '../domain/models';
import { t } from '../utils/i18n';

const modalStyles = `
:host { all: initial; }
* { box-sizing: border-box; }
.st-overlay {
  position: fixed; inset: 0; z-index: 2147483647;
  background: rgba(0,0,0,0.35); display: flex; align-items: center; justify-content: center;
  font-family: system-ui, -apple-system, Segoe UI, Roboto, sans-serif;
}
.st-modal {
  width: 420px; max-width: calc(100vw - 32px); max-height: calc(100vh - 32px); overflow-y: auto;
  background: #fff; color: #16181d; border-radius: 12px; padding: 20px;
  box-shadow: 0 20px 60px rgba(0,0,0,0.35);
}
.st-title { font-size: 15px; font-weight: 700; margin: 0 0 4px; }
.st-sub { font-size: 12px; color: #6b7280; margin: 0 0 16px; }
.st-field { margin-bottom: 14px; }
.st-field label { display: block; font-size: 12px; font-weight: 600; margin-bottom: 4px; }
.st-field input, .st-field textarea, .st-field select {
  width: 100%; font: inherit; font-size: 13px; padding: 8px 10px;
  border: 1px solid #d4d4d8; border-radius: 8px; background: #fff; color: inherit;
}
.st-field textarea { min-height: 72px; resize: vertical; }
.st-field .st-req { color: #dc2626; }
.st-error { color: #dc2626; font-size: 11px; margin-top: 4px; min-height: 14px; }
.st-actions { display: flex; justify-content: flex-end; gap: 8px; margin-top: 8px; }
.st-btn {
  font: inherit; font-size: 13px; font-weight: 600; padding: 8px 14px; border-radius: 8px;
  border: 1px solid transparent; cursor: pointer;
}
.st-btn.secondary { background: #f3f4f6; color: #374151; border-color: #e5e7eb; }
.st-btn.primary { background: #4f46e5; color: #fff; }
.st-hint { font-size: 11px; color: #9ca3af; margin-right: auto; align-self: center; }
@media (prefers-color-scheme: dark) {
  .st-modal { background: #1f2023; color: #e8e8ea; }
  .st-field input, .st-field textarea, .st-field select { background: #26272b; border-color: #3a3b40; color: #e8e8ea; }
  .st-btn.secondary { background: #2a2b30; color: #d1d5db; border-color: #3a3b40; }
}
`;

export function openFillForm(
  fields: FillField[],
  snippetName: string,
): Promise<Record<string, string> | null> {
  return new Promise((resolve) => {
    const host = document.createElement('div');
    const root = host.attachShadow({ mode: 'open' });
    const style = document.createElement('style');
    style.textContent = modalStyles;
    root.appendChild(style);

    const overlay = document.createElement('div');
    overlay.className = 'st-overlay';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-label', t('fillFormAriaLabel', snippetName));

    const modal = document.createElement('div');
    modal.className = 'st-modal';

    const title = document.createElement('h2');
    title.className = 'st-title';
    title.textContent = snippetName || t('fillFormDefaultTitle');
    const sub = document.createElement('p');
    sub.className = 'st-sub';
    sub.textContent = t('fillFormSubtitle');
    modal.append(title, sub);

    const controls = new Map<string, HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>();
    const errorEls = new Map<string, HTMLDivElement>();

    const form = document.createElement('form');
    for (const field of fields) {
      const wrap = document.createElement('div');
      wrap.className = 'st-field';
      const id = `st-f-${field.key}`;
      const label = document.createElement('label');
      label.setAttribute('for', id);
      label.innerHTML = field.required
        ? `${escapeText(field.label)} <span class="st-req" aria-hidden="true">*</span>`
        : escapeText(field.label);
      wrap.appendChild(label);

      let control: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;
      if (field.kind === 'select') {
        const select = document.createElement('select');
        for (const opt of field.options) {
          const o = document.createElement('option');
          o.value = opt.value;
          o.textContent = opt.label;
          if (field.defaultValue === opt.value) o.selected = true;
          select.appendChild(o);
        }
        control = select;
      } else if (field.multiline) {
        const ta = document.createElement('textarea');
        if (field.placeholder) ta.placeholder = field.placeholder;
        if (field.defaultValue) ta.value = field.defaultValue;
        control = ta;
      } else {
        const input = document.createElement('input');
        input.type = 'text';
        if (field.placeholder) input.placeholder = field.placeholder;
        if (field.defaultValue) input.value = field.defaultValue;
        control = input;
      }
      control.id = id;
      if (field.required) control.setAttribute('aria-required', 'true');
      controls.set(field.key, control);
      wrap.appendChild(control);

      const err = document.createElement('div');
      err.className = 'st-error';
      err.setAttribute('aria-live', 'polite');
      errorEls.set(field.key, err);
      wrap.appendChild(err);

      form.appendChild(wrap);
    }

    const actions = document.createElement('div');
    actions.className = 'st-actions';
    const hint = document.createElement('span');
    hint.className = 'st-hint';
    hint.textContent = t('fillFormShortcutHint');
    const cancel = document.createElement('button');
    cancel.type = 'button';
    cancel.className = 'st-btn secondary';
    cancel.textContent = t('commonCancel');
    const submit = document.createElement('button');
    submit.type = 'submit';
    submit.className = 'st-btn primary';
    submit.textContent = t('commonInsert');
    actions.append(hint, cancel, submit);
    form.appendChild(actions);
    modal.appendChild(form);
    overlay.appendChild(modal);
    root.appendChild(overlay);
    (document.body ?? document.documentElement).appendChild(host);

    const previouslyFocused = document.activeElement as HTMLElement | null;

    const cleanup = (result: Record<string, string> | null) => {
      document.removeEventListener('keydown', onKeydown, true);
      host.remove();
      previouslyFocused?.focus?.();
      resolve(result);
    };

    const collect = (): Record<string, string> | null => {
      const values: Record<string, string> = {};
      let valid = true;
      for (const field of fields) {
        const control = controls.get(field.key)!;
        const value = control.value ?? '';
        const err = errorEls.get(field.key)!;
        if (field.required && value.trim() === '') {
          err.textContent = t('fillFormRequiredError');
          valid = false;
        } else {
          err.textContent = '';
        }
        values[field.key] = value;
      }
      return valid ? values : null;
    };

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const values = collect();
      if (values) cleanup(values);
    });
    cancel.addEventListener('click', () => cleanup(null));
    overlay.addEventListener('mousedown', (e) => {
      if (e.target === overlay) cleanup(null);
    });

    const focusables = () =>
      Array.from(
        modal.querySelectorAll<HTMLElement>('input, textarea, select, button'),
      ).filter((el) => !el.hasAttribute('disabled'));

    const onKeydown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        cleanup(null);
        return;
      }
      if (e.key === 'Enter') {
        const target = e.composedPath()[0] as HTMLElement;
        const isTextarea = target?.tagName === 'TEXTAREA';
        if (!isTextarea || e.metaKey || e.ctrlKey) {
          e.preventDefault();
          const values = collect();
          if (values) cleanup(values);
        }
        return;
      }
      if (e.key === 'Tab') {
        // Trap focus within the modal.
        const items = focusables();
        if (items.length === 0) return;
        const first = items[0]!;
        const last = items[items.length - 1]!;
        const active = root.activeElement as HTMLElement | null;
        if (e.shiftKey && active === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && active === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener('keydown', onKeydown, true);

    // Focus the first control.
    const firstControl = fields.length ? controls.get(fields[0]!.key) : submit;
    (firstControl ?? submit).focus();
  });
}

function escapeText(s: string): string {
  const div = document.createElement('div');
  div.textContent = s;
  return div.innerHTML;
}
