import { describe, it, expect, afterEach } from 'vitest';
import { openFillForm } from '@/src/launcher/fill-form';
import type { FillField } from '@/src/domain/models';

function getShadow(): ShadowRoot {
  const host = Array.from(document.body.children).find((el) => (el as HTMLElement).shadowRoot);
  if (!host) throw new Error('fill-form host not found');
  return (host as HTMLElement).shadowRoot!;
}

afterEach(() => {
  document.body.innerHTML = '';
});

describe('openFillForm', () => {
  it('collects entered values on submit', async () => {
    const fields: FillField[] = [
      { kind: 'input', key: 'first', label: 'First', required: false, multiline: false },
      { kind: 'select', key: 'tone', label: 'Tone', required: false, options: [
        { label: 'Formal', value: 'formal' },
        { label: 'Casual', value: 'casual' },
      ] },
    ];
    const promise = openFillForm(fields, 'Greeting');
    const shadow = getShadow();

    const input = shadow.querySelector('#st-f-first') as HTMLInputElement;
    input.value = 'Alex';
    const select = shadow.querySelector('#st-f-tone') as HTMLSelectElement;
    select.value = 'casual';

    (shadow.querySelector('form') as HTMLFormElement).requestSubmit();

    const result = await promise;
    expect(result).toEqual({ first: 'Alex', tone: 'casual' });
  });

  it('blocks submit when a required field is empty, then succeeds', async () => {
    const fields: FillField[] = [
      { kind: 'input', key: 'name', label: 'Name', required: true, multiline: false },
    ];
    const promise = openFillForm(fields, 'Test');
    const shadow = getShadow();
    const form = shadow.querySelector('form') as HTMLFormElement;

    form.requestSubmit();
    // Still open: the error is shown and the form host remains in the DOM.
    expect(getShadow().querySelector('.st-error')?.textContent).toMatch(/required/i);

    (shadow.querySelector('#st-f-name') as HTMLInputElement).value = 'Sam';
    form.requestSubmit();

    expect(await promise).toEqual({ name: 'Sam' });
  });

  it('returns null when cancelled', async () => {
    const promise = openFillForm(
      [{ kind: 'input', key: 'a', label: 'A', required: false, multiline: false }],
      'Test',
    );
    const shadow = getShadow();
    const cancel = Array.from(shadow.querySelectorAll('button')).find((b) => b.textContent === 'Cancel');
    (cancel as HTMLButtonElement).click();
    expect(await promise).toBeNull();
  });
});
