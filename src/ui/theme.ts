import type { ThemePreference } from '../domain/models';

/** Apply the theme by setting a data attribute the stylesheet reacts to. */
export function applyTheme(theme: ThemePreference): void {
  const el = document.documentElement;
  el.setAttribute('data-theme', theme);
  if (theme === 'dark') {
    el.style.colorScheme = 'dark';
  } else if (theme === 'light') {
    el.style.colorScheme = 'light';
  } else {
    el.style.colorScheme = 'light dark';
  }
}
