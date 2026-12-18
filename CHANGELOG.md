# Changelog

All notable changes to SlashText are documented here.
The format is based on [Keep a Changelog](https://keepachangelog.com/), and the
project adheres to [Semantic Versioning](https://semver.org/).

## [1.3.2] — 2026-12-18

### Fixed
- Ignore generated extension build files and TypeScript caches.

## [1.3.1] — 2026-12-18

### Changed
- Updated dependencies: TipTap 3.x, TypeScript 7.x, Vitest 5.x, Playwright 1.66.x, eslint, prettier, dompurify, `@types/react`, `@types/node`, `@types/chrome`.

## [1.0.0] — 2026-07-29

Initial release.

### Added

- **Slash launcher** rendered in an isolated shadow root, with fuzzy search,
  keyboard navigation (arrows / `Enter` / `Tab` / `Escape`), pointer support,
  caret-anchored placement, and the ARIA combobox pattern.
- **Direct expansion** with `delimiter` and `immediate` modes, a configurable
  delimiter set, and case-sensitivity options.
- **Plain and rich-text snippets.** Rich editing via TipTap (bold, italic,
  underline, strikethrough, lists, inline code, code blocks, links) with
  DOMPurify sanitization and automatic plain-text fallback.
- **Tokens & fill-in fields:** text/dropdown inputs, `{{date}}`/`{{time}}`/
  `{{datetime}}` with a local deterministic formatter, `{{page:title|url}}`,
  `{{selection}}`, nested `{{snippet:shortcut}}` (depth-limited, cycle-checked),
  and `{{cursor}}` placement.
- **Insertion adapters** for native `input`/`textarea` and contenteditable/rich
  editors, with undo-friendly `execCommand` and safe fallbacks; open Shadow DOM
  and iframe support.
- **Side panel manager:** list, editor, folders, tags, favorites, search and
  filters, global/domain scoping, and unsaved-change protection.
- **Site controls:** temporary per-session pause and permanent per-site disable.
- **Context menus:** "Save selected text as snippet" and "Open snippet search".
- **Import/export:** versioned JSON backup/restore with conflict preview
  (keep / replace / copy) and CSV import (with column mapping) and export.
- **Onboarding** page with a local interactive launcher demo and optional
  packaged starter snippets.
- **Settings:** launcher character, theme (system/light/dark), density, locale,
  timezone, delimiters, privacy toggles, and data reset (type `RESET`).
- **Privacy protections:** hard blocks for password/payment/one-time-code fields,
  conservative heuristics, and strict data minimization.
- Automated **unit, component, and end-to-end** test suites.

### Security

- Manifest V3, `script-src 'self'` CSP, no remote code, pinned dependencies,
  and least-privilege permissions (`storage`, `sidePanel`, `contextMenus`,
  `activeTab`).
