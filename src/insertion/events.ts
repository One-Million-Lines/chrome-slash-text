/**
 * Synthetic event helpers for insertion. All events dispatched by the extension
 * are tagged so our own input listeners can ignore them and avoid feedback loops.
 */

const SYNTHETIC_FLAG = '__slashtextSynthetic';

interface TaggableEvent extends Event {
  [SYNTHETIC_FLAG]?: boolean;
}

export function isSyntheticEvent(event: Event): boolean {
  return (event as TaggableEvent)[SYNTHETIC_FLAG] === true;
}

/** Dispatch a bubbling, composed input event marked as synthetic. */
export function dispatchInputEvent(
  target: Element,
  inputType = 'insertReplacementText',
  data: string | null = null,
): void {
  const event = new InputEvent('input', {
    bubbles: true,
    composed: true,
    cancelable: false,
    inputType,
    data,
  }) as TaggableEvent;
  event[SYNTHETIC_FLAG] = true;
  target.dispatchEvent(event);
}

/** Dispatch a change event (used on blur for native inputs that rely on it). */
export function dispatchChangeEvent(target: Element): void {
  const event = new Event('change', { bubbles: true }) as TaggableEvent;
  event[SYNTHETIC_FLAG] = true;
  target.dispatchEvent(event);
}
