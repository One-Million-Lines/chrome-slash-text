# SlashText Roadmap

This is a living list of planned work, known limitations, and ideas — organized
so it doubles as a backlog. Everything here preserves the core promise:
**local-only, private, no backend, no tracking.**

Legend: 🅿️ high priority · 🅼 medium · 🅻 nice-to-have · 🔬 needs research

---

## 1. Correctness & editor compatibility

The insertion engine is the highest-risk area. v1 guarantees safe plain-text
insertion everywhere and rich insertion where `execCommand('insertHTML')` is
honoured. The following deepen real-world coverage:

- 🅿️ **Expand the e2e editor fixture matrix.** Add real fixtures/tests for
  ProseMirror/TipTap, Quill, Lexical, Slate, Draft.js, CKEditor, TinyMCE, Monaco,
  a Gmail-like compose surface, nested same-origin iframes, and a cross-origin
  iframe. Generate [`docs/COMPATIBILITY.md`](./docs/COMPATIBILITY.md) from test
  results rather than by hand.
- 🅿️ **Editor-specific rich adapters.** For framework editors that ignore
  `execCommand`, add optional adapters that dispatch a synthetic paste
  (`DataTransfer` with `text/html`) or use the editor's own model where a stable
  public hook exists. Keep each behind a tested capability probe.
- 🅼 **Undo fidelity.** Verify and, where needed, improve single-step undo of an
  expansion across the graded editors; document per-editor behaviour.
- 🅼 **Caret geometry** for complex inputs (RTL, wrapped textareas, transformed
  containers) and multi-line contenteditable edge cases.
- 🔬 **Google Docs canvas** — document as best-effort/unsupported with evidence.

## 2. Performance & scale

- 🅼 **Large-library benchmarks** (100 / 1,000 / 5,000 / 10,000 snippets) wired
  into CI, asserting the spec budgets (matching < 2 ms p95/keystroke, launcher
  < 50 ms, search < 50 ms for 10k).
- 🅻 Precompiled shortcut lookup structure (trie/keyed map) for immediate-mode
  matching at very large scale.
- 🅻 Virtualized snippet list in the side panel for very large libraries.

## 3. Features (still 100% local)

From the spec's "possible later additions" plus additional ideas:

- 🅿️ **Optional encrypted backups** using the Web Crypto API (passphrase-derived
  key), for safer exports.
- 🅼 **Multiple snippets sharing one shortcut**, resolved via a small choice menu.
- 🅼 **User-defined locale/date presets** and more format tokens (ordinals,
  week numbers, relative dates like "+3 days").
- 🅼 **Manual snippet ordering within folders** (drag-and-drop) surfaced in the UI
  (the data model already carries an `order` field for folders).
- 🅼 **Rich token affordances in the editor** — inline chips for tokens instead of
  raw `{{…}}` text, with validation as you type.
- 🅻 **Local-only typo-correction packs** (opt-in).
- 🅻 **Snippet usage without analytics** — a purely local "recently used" ordering
  that never leaves the device and can be disabled/cleared.
- 🅻 **Per-snippet keyboard hint** and a cheatsheet view.
- 🅻 **Image-free templates library** expansion (more starter packs by role:
  support, sales, dev).
- 🔬 **Optional Chrome Sync for small settings only**, clearly labelled as
  Google-managed sync (never snippet bodies unless explicitly chosen).

## 4. Cross-browser

- 🅼 **Firefox build** using the same core packages (WXT supports it; `dev:firefox`
  and `build:firefox` scripts already exist). Validate side panel / `browser.*`
  differences and MV3 background behaviour.
- 🅻 Microsoft Edge and Brave verification passes in the release matrix.

## 5. Accessibility & UX polish

- 🅼 Full WCAG 2.2 AA audit of the side panel and onboarding (contrast, focus
  order, screen-reader labelling) with automated axe checks in CI.
- 🅼 Reduced-motion and high-contrast theme passes.
- 🅻 Localization/i18n of the UI strings (the date engine is already locale-aware).
- 🅻 Compact density refinements and keyboard shortcuts within the manager.

## 6. Quality, tooling & release

- 🅿️ **CI pipeline** running lint, type-check, unit/component tests, build, and a
  dependency + license audit on every PR (starter workflow in `.github/`).
- 🅼 **e2e in CI** via headless Chromium (with `xvfb` where needed) across the
  editor fixtures.
- 🅼 **Coverage reporting** and a minimum threshold for `src/domain` and
  `src/insertion`.
- 🅼 **Store assets** — screenshots, a short demo GIF/video, and a polished
  listing (draft in [`docs/STORE_LISTING.md`](./docs/STORE_LISTING.md)).
- 🅻 Automated release: version bump, changelog, and `pnpm zip` artifact.

## 7. Known limitations in v1

- Rich insertion in model-based editors (ProseMirror/TipTap/Quill/Lexical/Slate/
  Draft) falls back to plain text when the editor rejects `insertHTML`. This is
  safe (no data loss) but not yet grade A everywhere.
- Site controls read the current host via `activeTab`, which is granted when you
  open the panel; after switching tabs the panel may need to be reopened to
  reflect the newly focused site.
- `{{selection}}` is captured at trigger time; using it via the `/` launcher
  (which requires typing, collapsing the selection) yields an empty value —
  it is most useful with the "replace selection" flows.
- Temporary pause is per-host for the browser session (not strictly per-tab).
- The onboarding "try it" field is a self-contained demo because content scripts
  cannot run on extension pages.

---

### Contributing to the roadmap

Have an idea that keeps SlashText local and private? Open an issue. Anything that
requires a server, telemetry, or account is explicitly out of scope.


### USER Feedback
Another thing that could be useful later is dynamic values like date/time, and maybe a right-click option to save selected text as a new snippet.