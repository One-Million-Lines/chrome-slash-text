# SlashText – Text Expander & Snippets

A fast, modern, **local-only** text expander for Google Chrome and Chromium browsers. Save reusable snippets and insert them into any text field or rich editor with a keyboard-first slash launcher.

> **Type less without giving your writing to another service.**

- ⚡ **Slash launcher** — type `/` in any editable field, fuzzy-search your snippets, insert with `Enter`.
- ⌨️ **Direct shortcuts** — optional `;sig`-style expansion on a delimiter.
- 🧩 **Dynamic content** — fill-in fields, dropdowns, dates/times, page title/URL, selected text, nested snippets, and a final cursor position.
- ✍️ **Plain & rich text** — bold, italic, lists, links, code, with safe plain-text fallback anywhere.
- 🗂️ **Organize** — folders, tags, favorites, search, and global or per-site scoping.
- 🔒 **Private by architecture** — no account, no server, no telemetry, no network calls. Everything stays in your browser.
- ♿ **Accessible** — full keyboard support and an ARIA combobox launcher.

---

## Privacy in one paragraph

SlashText has **no backend**. It never sends what you type anywhere, never loads remote code, and collects **zero** analytics. Snippets, settings, and site rules live in `chrome.storage.local` on your machine. It reads only a small bounded region around your caret to match shortcuts, and never activates in password, payment, or one-time-code fields. See [PRIVACY.md](./PRIVACY.md).

---

## Install (development)

Requirements: **Node ≥ 20** and **pnpm**.

```bash
pnpm install
pnpm build          # produces .output/chrome-mv3
```

Then load it in Chrome:

1. Open `chrome://extensions`.
2. Enable **Developer mode**.
3. Click **Load unpacked** and select `dist/chrome-mv3`.

For live-reloading development:

```bash
pnpm dev            # launches Chrome with the extension and HMR
```

## Build a Chrome Web Store package

```bash
pnpm zip            # produces dist/slashtext-{version}-chrome.zip
```

## Bump the version & release

```bash
pnpm release:patch  # 1.0.0 → 1.0.1  (bumps, builds, zips, copies to release/)
pnpm release:minor  # 1.0.0 → 1.1.0
pnpm release:major  # 1.0.0 → 2.0.0
pnpm release 1.2.3  # set exact version
```

This bumps `package.json`, `pnpm-lock.yaml`, and `src/version.ts`, then runs a
full production build and puts the zip in `release/`.

---

## Usage

- **Open the manager** — click the toolbar icon to open the side panel.
- **Create a snippet** — name it, optionally give it a shortcut, choose plain or rich, and add content. Use **Insert token** for dates, fill-in fields, cursor position, and more.
- **Insert while typing** — focus any editable field, type `/`, filter, and press `Enter`. Or enable a direct shortcut (e.g. `;sig` + space).
- **Scope it** — make a snippet global or restrict it to specific hosts (`example.com` or `*.example.com`).
- **Pause or disable** — use **Site controls** to pause SlashText for the current browser session or disable it permanently on a site.
- **Back up** — **Backup & data** exports a full JSON backup or a CSV, and imports both with a preview and conflict handling.

### Tokens

| Token | Meaning |
| --- | --- |
| `{{input:first_name}}` | Text you type into a form before insertion |
| `{{select:tone}}` | A dropdown choice |
| `{{date:YYYY-MM-DD}}` | Current local date (customizable format) |
| `{{time:HH:mm}}` | Current local time |
| `{{datetime:YYYY-MM-DD HH:mm}}` | Current local date and time |
| `{{page:title}}` / `{{page:url}}` | Active page title / URL |
| `{{selection}}` | Text selected in the editor |
| `{{snippet:shortcut}}` | Insert another snippet (nested) |
| `{{cursor}}` | Where the caret lands after insertion |

---

## Development

```bash
pnpm dev            # dev build with HMR
pnpm compile        # type-check (tsc --noEmit)
pnpm lint           # eslint
pnpm format         # prettier --write
pnpm test           # unit + component tests (Vitest)
pnpm test:e2e       # end-to-end tests (Playwright) — run `pnpm build` first
pnpm build          # production build → dist/chrome-mv3/
pnpm zip            # Chrome Web Store zip → dist/slashtext-{version}-chrome.zip
pnpm package        # build + copy zip to release/
pnpm release:patch  # bump patch, build, zip, archive
pnpm release:minor  # bump minor, build, zip, archive
pnpm release:major  # bump major, build, zip, archive
pnpm verify         # compile + lint + test + build
```

### Project layout

```
entrypoints/        Extension entry points (background, content, sidepanel, onboarding)
src/domain/         Framework-independent core: models, schemas, tokens, scopes, matching
src/storage/        chrome.storage repository, revisioning, migrations
src/insertion/      Editor insertion adapters (native input, contenteditable, caret)
src/launcher/       The slash launcher and fill-in modal (framework-free, shadow DOM)
src/privacy/        Sensitive-field detection
src/import-export/  JSON + CSV backup/restore
src/ui/             Side-panel data hooks, actions, search
tests/              Unit, component (Vitest) and e2e (Playwright) tests
```

### Architecture notes

- **Service worker is the single writer.** UI reads the repository directly (fast, validated) and performs every mutation through typed, Zod-validated messages so the worker can bump a monotonic `dataRevision` and notify content scripts.
- **Content scripts receive only a compact, host-filtered snapshot** — never the whole library. Full snippet content is fetched on demand only when you actually insert.
- **The launcher is framework-free** and rendered in an extension-owned shadow root to stay small (content-script bundle well under 150 KB) and isolated from page styles.
- **Insertion is isolated behind adapters** and prefers `execCommand` for native undo, always degrading safely to plain text — it never rewrites the whole editor.

See [docs/COMPATIBILITY.md](./docs/COMPATIBILITY.md) for the editor compatibility matrix.

---

## Contributing

Issues and pull requests are welcome. Please run `pnpm lint && pnpm compile && pnpm test` before submitting. See [SECURITY.md](./SECURITY.md) for reporting vulnerabilities and [ROADMAP.md](./ROADMAP.md) for planned work.

## License

[MIT](./LICENSE)
