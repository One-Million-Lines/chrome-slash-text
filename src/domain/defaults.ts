import type { Settings } from './models';

/**
 * Default delimiters for direct expansion: Space, Enter, Tab, and common
 * punctuation. Stored as literal characters; Enter is "\n", Tab is "\t".
 */
export const DEFAULT_DELIMITERS = [' ', '\n', '\t', '.', ',', ';', ':', '!', '?'];

export const DEFAULT_SETTINGS: Settings = {
  enabledGlobally: true,
  launcherCharacter: '/',
  openLauncherOnEmptyQuery: true,
  selectWithTab: false,
  theme: 'system',
  density: 'comfortable',
  locale: '',
  timezone: '',
  defaultExpansionMode: 'launcher_only',
  delimiters: [...DEFAULT_DELIMITERS],
  preserveDelimiter: true,
  defaultCaseSensitive: false,
  preserveTabAfterExpansion: false,
  disabledHosts: [],
  disableInTelephoneFields: true,
  disableInEmailFields: false,
  disableInNumericFields: true,
};
