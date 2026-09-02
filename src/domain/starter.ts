/**
 * Loads packaged starter snippets from the extension bundle (never the network)
 * and converts them into full Snippet records. Auto-generates fill fields from
 * {{input:*}} / {{select:*}} tokens so they appear in the editor.
 */
import type { ExpansionMode, FillField, Snippet, SnippetFormat } from './models';
import { newId, nowIso } from './ids';
import { extractTokens } from './tokens';
import { t } from '../utils/i18n';

interface StarterDef {
  name: string;
  shortcut?: string;
  format: SnippetFormat;
  plainText: string;
  expansionMode: ExpansionMode;
}

function labelize(key: string): string {
  const localized: Record<string, string> = {
    first_name: t('starterFirstNameLabel'),
    your_name: t('starterYourNameLabel'),
    title: t('starterTitleLabel'),
    calendar_link: t('starterCalendarLinkLabel'),
    full_name: t('starterFullNameLabel'),
    street: t('starterStreetLabel'),
    city: t('starterCityLabel'),
    country: t('starterCountryLabel'),
  };
  if (localized[key]) return localized[key];
  return key.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

export function fieldsFromContent(plainText: string): FillField[] {
  const fields: FillField[] = [];
  const seen = new Set<string>();
  for (const token of extractTokens(plainText)) {
    if ((token.type === 'input' || token.type === 'select') && token.key && !seen.has(token.key)) {
      seen.add(token.key);
      if (token.type === 'input') {
        fields.push({ kind: 'input', key: token.key, label: labelize(token.key), required: false, multiline: false });
      } else {
        fields.push({ kind: 'select', key: token.key, label: labelize(token.key), options: [{ label: t('commonOption1'), value: t('commonOption1') }], required: false });
      }
    }
  }
  return fields;
}

export function starterDefToSnippet(def: StarterDef): Snippet {
  const now = nowIso();
  return {
    id: newId(),
    name: def.name,
    shortcut: def.shortcut,
    format: def.format,
    plainText: def.plainText,
    fields: fieldsFromContent(def.plainText),
    tagIds: [],
    favorite: false,
    enabled: true,
    scope: { kind: 'global', domains: [] },
    expansion: { mode: def.expansionMode, caseSensitive: false },
    createdAt: now,
    updatedAt: now,
  };
}

export async function loadStarterSnippets(): Promise<Snippet[]> {
  const url = chrome.runtime.getURL('starter-snippets.json');
  const res = await fetch(url);
  const data = (await res.json()) as { snippets: StarterDef[] };
  return data.snippets.map(localizeStarterDef).map(starterDefToSnippet);
}

function localizeStarterDef(def: StarterDef): StarterDef {
  const keys: Record<string, { name: string; plainText?: string }> = {
    ';hi': { name: 'starterEmailGreetingName', plainText: 'starterEmailGreetingText' },
    ';sig': { name: 'starterSignatureName', plainText: 'starterSignatureText' },
    ';ack': { name: 'starterSupportAckName', plainText: 'starterSupportAckText' },
    ';meet': { name: 'starterMeetingLinkName', plainText: 'starterMeetingLinkText' },
    ';date': { name: 'starterCurrentDateName' },
    ';name': { name: 'starterMyNameName' },
    ';addr': { name: 'starterMyAddressName', plainText: 'starterMyAddressText' },
  };
  const key = def.shortcut ? keys[def.shortcut] : undefined;
  if (!key) return def;
  return {
    ...def,
    name: t(key.name),
    plainText: key.plainText ? t(key.plainText) : def.plainText,
  };
}
