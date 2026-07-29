# Local Text Shortcut Expander — Product and Engineering Specification

Status: implementation-ready  
Target: Google Chrome and Chromium browsers  
Platform: Chrome Extension, Manifest V3  
Working title: **SlashText – Text Expander & Snippets** 
Product model: local-only, offline-first, no account, no proprietary backend, no telemetry
Chrome extension name: SlashText – Text Expander & Snippets

---

## 1. Product summary

Build a fast, modern Chrome extension that lets users save reusable text snippets and insert them into text fields and rich-text editors on websites.

The primary interaction is a keyboard-first slash launcher:

1. The user focuses an editable field.
2. The user types `/`.
3. A compact command palette appears near the caret.
4. The user types to filter snippets.
5. Arrow keys choose a snippet and `Enter` inserts it.

Users may also enable direct expansion for individual snippets. For example, typing `;sig` followed by Space expands it immediately into a signature.

All snippets, preferences, site rules, and packaged starter content remain inside the browser. The extension must not require login, call a product API, load remote code, send analytics, or transmit what the user types.

### Product promise

> Type less without giving your writing to another service.

### Primary users

- Customer support agents writing repeated replies
- Sales and recruiting professionals personalizing outreach
- Ecommerce operators responding to customers
- Marketers reusing campaign text
- Developers inserting commands, code fragments, or issue templates
- Anyone repeatedly completing browser forms

---

## 2. Research synthesis

The supplied products and comparable extensions establish the following expectations.

| Product | Notable capabilities | Relevant to this product | Excluded because it needs a service or conflicts with scope |
| --- | --- | --- | --- |
| Snipman | Shortcuts, variables, global/domain snippets, search, Vault, analytics, teams, suggestions, sensitive-field avoidance | Shortcuts, variables, domains, search, privacy rules | Hosted Vault, teams, cross-user analytics, ambient suggestions |
| Text Blaze | Rich text, fill-in forms, dropdowns, dates, formulas, keyboard automation, search, context menu, team sharing | Rich text, fill-in fields, dates, launcher, context menu | Hosted sharing, complex workflow automation, arbitrary formulas/scripts |
| Magical | Slash-driven discovery, variables, tags, form filling, cross-tab data transfer, template packs | Slash launcher, variables, tags, packaged starter snippets | AI, cross-tab scraping/transfer, accounts, teams |
| ProKeys | Plain/rich text, local storage, date/time macros, dynamic fields, nested functionality | Local storage, date/time tokens, rich text | Arbitrary JavaScript and clipboard macros by default |
| Web Text Expander | Search-as-you-type, fillable placeholders, quick add, broad editor support | Search, fillable fields, right-click creation | Team plan and hosted sync |
| Snippet Buddy | Rich text, custom fields, folders, device-local data, optional sync | Rich text, fields, folders, local-first approach | Cloud sync |
| Auto Text Expander | Simple direct abbreviations and JSON migration | Reliable basic expansion and import/export | Legacy UI and plain-text-only limitations |

### Competitive conclusion

The strongest local-only product is not a smaller team platform. It is a focused personal tool with:

- Excellent compatibility with modern web editors
- A fast slash launcher that does not require memorizing every shortcut
- Optional direct expansion for remembered shortcuts
- Plain and rich-text snippets
- Fill-in fields and deterministic local variables
- Site-aware organization and controls
- Easy import/export
- Strict privacy and minimal permissions

---

## 3. Product principles

1. **Local by default and by architecture.** No product server exists.
2. **Invisible until requested.** No permanent widgets inside websites.
3. **Keyboard first, mouse friendly.**
4. **Reliable insertion beats feature count.**
5. **Safe around sensitive fields.**
6. **No arbitrary code execution.**
7. **No silent page scraping.**
8. **Portable data.** Users can export everything at any time.
9. **Progressive complexity.** A basic snippet requires only a name, shortcut, and content.
10. **Graceful degradation.** Unsupported editors must not lose or corrupt user text.

---

## 4. Scope

### 4.1 Required for version 1

- Manifest V3 extension
- Side panel snippet library and editor
- Slash launcher beside the active caret
- Optional direct shortcut expansion
- Plain-text and rich-text snippets
- Fill-in text fields, dropdowns, and date fields
- Built-in date, time, page title, page URL, selected text, and cursor tokens
- Folders, tags, favorites, and search
- Global and domain-specific snippets
- Per-site and temporary session disabling
- Context-menu actions to create a snippet from selected text and open search
- JSON backup/restore and CSV import/export
- Sensitive-field protections
- Support for native inputs, textareas, contenteditable, open Shadow DOM, and same/cross-origin frames in which Chrome injects the extension
- Local packaged starter snippets offered during onboarding
- Dark/light/system themes
- Keyboard and screen-reader accessibility
- Automated tests for token parsing, matching, insertion, storage migration, and major editor fixtures

### 4.2 Explicitly out of scope

- User accounts
- A proprietary backend
- Telemetry, behavioral analytics, pixels, crash-report uploads, or remote logs
- Team workspaces, invitations, roles, or collaborative editing
- Cloud snippet libraries or a remotely updated Vault
- AI writing or remote LLM calls
- Reading contacts, email, CRM records, or other tabs
- Automatic extraction of names or company data from pages
- Arbitrary JavaScript, `eval`, user scripts, or programmable network calls
- Keystroke automation such as simulated Tab/Enter workflows
- Password, payment-card, one-time-code, or credential autofill
- Browser-native pages such as `chrome://`, the Chrome Web Store, extension pages belonging to other extensions, and other URLs where Chrome forbids content scripts
- Desktop applications outside the browser
- Mobile Chrome
- Images embedded as binary data in snippets for version 1

### 4.3 Possible later additions that remain local-only

- Optional encrypted backup files using Web Crypto
- Multiple snippets sharing one shortcut, with a choice menu
- Local-only typo correction packs
- Additional editor-specific adapters
- User-defined locale presets for date/time
- A Firefox build using the same core packages
- Optional Chrome Sync for small settings only, clearly identified as Google-managed synchronization

---

## 5. Core user stories

### First run

- As a new user, I can understand the product and create my first snippet in under one minute.
- As a new user, I can optionally install a packaged starter set without contacting a server.
- As a privacy-conscious user, I can see exactly what is stored and which page access is required.

### Create and manage

- I can create a snippet with a name, shortcut, content, format, folder, tags, and site scope.
- I receive an immediate warning if a direct shortcut conflicts with another enabled snippet.
- I can duplicate, edit, favorite, move, archive, or delete a snippet.
- I can search by name, shortcut, content, folder, or tag.
- I can use the manager entirely with the keyboard.

### Insert

- I can type `/` in an editable field and find a snippet by fuzzy search.
- I can select a result with arrow keys and insert it with `Enter`.
- I can dismiss the launcher with `Escape` without changing my text.
- I can type an enabled direct shortcut and a delimiter to expand it.
- If a snippet needs values, I can complete a small form before insertion.
- After insertion, the caret moves to `{{cursor}}`, or to the end when no cursor token exists.
- Rich text is preserved in editors that support it and safely converted to plain text elsewhere.

### Site controls

- I can make a snippet global or restrict it to selected domains.
- I can disable the extension permanently for the current site.
- I can pause it for the current tab/session without changing permanent settings.
- The extension never activates in sensitive or unsupported fields.

### Portability

- I can export a complete, versioned JSON backup.
- I can restore a backup without silently overwriting conflicts.
- I can import a simple CSV from another text-expander product by mapping columns.

---

## 6. Functional requirements

### 6.1 Snippet model

Each snippet has:

- Unique stable UUID
- Name
- Optional direct shortcut
- Plain or rich content
- Structured token definitions
- Folder ID or no folder
- Zero or more tags
- Favorite flag
- Enabled flag
- Global or domain-specific scope
- Expansion mode
- Case-sensitivity setting
- Created and updated timestamps

Rules:

- Names are required, trimmed, and 1–120 characters.
- Direct shortcuts are optional, 1–40 visible characters, contain no whitespace, and cannot be `/`.
- Shortcuts are unique within overlapping site scopes unless the snippet uses `launcher_only`.
- Snippet content may be empty only while a draft is open; saving requires content or at least one valid token.
- A snippet can be globally available or use an allowlist of host patterns.
- Folder deletion moves contained snippets to “Unfiled”; it does not delete snippets.
- Tag names are case-insensitively unique.

### 6.2 Expansion modes

Each snippet uses one of:

- `launcher_only`: discoverable through `/` and the side panel; never expands while typing.
- `delimiter`: expands when its shortcut is followed by a configured delimiter.
- `immediate`: expands as soon as the complete shortcut is typed. This is advanced and off by default.

Default mode: `launcher_only`.

For `delimiter`, default delimiters are Space, Enter, Tab, period, comma, semicolon, colon, exclamation mark, and question mark.

Behavior after a delimiter-triggered expansion:

- Space and ordinary punctuation are preserved after the inserted snippet.
- Enter inserts the snippet and then a newline only when the target editor accepts it.
- Tab is consumed and does not move focus unless the user has enabled “preserve Tab after expansion.”
- Backspace or `Ctrl/Cmd+Z` immediately after insertion must undo the entire expansion where the editor supports undo.

### 6.3 Slash launcher

Activation:

- Default launcher character: `/`.
- Show only inside an eligible editable target.
- Trigger at the start of an empty line or after whitespace.
- Do not trigger when `/` is immediately preceded by a letter, number, another slash, `:`, or a URL-like sequence.
- Do not trigger during IME composition.
- The launcher character remains visible until insertion or dismissal.

Filtering:

- Text after `/` on the current token is the query.
- Search name and shortcut first, then tags and content.
- Prefix matches rank above fuzzy matches.
- Favorites rank above non-favorites at the same match quality.
- Domain-specific matches rank above global matches at the same match quality.
- Show at most 8 results without scrolling.
- Empty query shows favorites, then alphabetically sorted available snippets.

Keyboard behavior:

- `ArrowDown` / `ArrowUp`: move selection
- `Enter`: choose result
- `Tab`: choose result if setting enabled; otherwise retain normal Tab behavior
- `Escape`: close and leave typed text unchanged
- `Backspace`: update query; close once the `/` is removed
- `Cmd/Ctrl+Enter`: open the chosen snippet in the side panel

Pointer behavior:

- Click selects and inserts.
- Clicking outside closes the launcher without changing text.

Placement:

- Anchor near the caret when a caret rectangle can be measured.
- Otherwise anchor to the editable element.
- Keep within viewport bounds.
- Reposition on scroll, resize, zoom, and editor layout changes.
- Render in an extension-owned Shadow DOM container to isolate styles.
- Never cover the active line when sufficient space exists above or below.

### 6.4 Direct expansion matching

Maintain an in-memory lookup map in each content-script frame.

On eligible `beforeinput`/`input` events:

1. Ignore synthetic events generated by the extension.
2. Ignore composition events.
3. Read only the bounded text immediately before the caret, never the entire document.
4. Compare the last token with enabled shortcuts available on the current host.
5. If a delimiter completes a match, replace only the shortcut text.
6. If no match exists, do nothing.

The rolling buffer must be bounded to `maxShortcutLength + 2`, with a hard maximum of 128 UTF-16 code units.

Matching must support Unicode. Case-insensitive matching uses locale-independent Unicode case folding.

### 6.5 Snippet content

#### Plain text

- Preserve line breaks and tabs.
- Normalize internal line endings to `\n`.
- Insert plain text into every supported editor.

#### Rich text

Version 1 supports:

- Paragraphs and line breaks
- Bold, italic, underline, and strikethrough
- Ordered and unordered lists
- Inline code and code blocks
- Links with `http`, `https`, or `mailto` URLs

Do not support:

- Images
- Embedded media
- Scripts
- Inline event attributes
- Remote stylesheets
- Arbitrary CSS

Store rich content as sanitized HTML plus a generated plain-text fallback. Sanitize both on save and immediately before insertion.

If the target is an `input` or `textarea`, insert the plain-text fallback. If it is a rich `contenteditable`, attempt rich insertion and fall back to plain text if the editor rejects or transforms the fragment.

### 6.6 Tokens and fill-in fields

Token syntax in exported/imported content:

| Token | Meaning |
| --- | --- |
| `{{input:first_name}}` | User-entered text field |
| `{{select:tone}}` | User-selected option |
| `{{date:YYYY-MM-DD}}` | Current local date |
| `{{time:HH:mm}}` | Current local time |
| `{{datetime:YYYY-MM-DD HH:mm}}` | Current local date and time |
| `{{page:title}}` | Active page title |
| `{{page:url}}` | Active page URL |
| `{{selection}}` | Text selected in the active editor |
| `{{snippet:signature}}` | Nested snippet referenced by stable shortcut |
| `{{cursor}}` | Final caret position |

Fill-in field metadata is stored separately:

```ts
type FillField =
  | {
      kind: "input";
      key: string;
      label: string;
      defaultValue?: string;
      placeholder?: string;
      required: boolean;
      multiline: boolean;
    }
  | {
      kind: "select";
      key: string;
      label: string;
      options: Array<{ label: string; value: string }>;
      defaultValue?: string;
      required: boolean;
    };
```

Token rules:

- Field keys match `[a-z][a-z0-9_]{0,39}`.
- Repeated occurrences of the same field key share one entered value.
- A snippet containing fill-in fields opens a local modal before insertion.
- The form is ordered by first token appearance.
- `Enter` submits from a single-line field; `Cmd/Ctrl+Enter` submits from a multiline field.
- `Escape` cancels and leaves the typed trigger unchanged.
- At most one `{{cursor}}` token is allowed.
- Nested snippets are limited to five levels.
- Circular nested references are rejected during save and import.
- Missing nested snippets produce a visible validation error and block insertion.
- Page tokens read only the current tab/frame title or URL already available to the extension.
- Unknown tokens are inserted literally rather than silently discarded.

Use a deterministic date formatter implemented locally. Do not depend on an online date service. Store the user’s locale and timezone preference in settings; defaults are browser locale and system timezone.

### 6.7 Domain scoping

Supported scope patterns:

- Exact host: `mail.google.com`
- Host plus subdomains: `*.example.com`

Do not accept schemes, paths, query strings, regular expressions, or public suffix wildcards such as `*.com`.

Scope evaluation:

- Normalize hosts to lowercase ASCII/Punycode.
- Exact patterns match only that host.
- Wildcard patterns match subdomains and the base domain.
- Domain-specific snippets appear only on matching hosts.
- Permanent disabled-site rules override snippet scope.
- Temporary tab/session pauses override all snippets until the tab closes or session pause is removed.

### 6.8 Search and organization

Manager search covers:

- Name
- Shortcut
- Plain-text content
- Folder
- Tags
- Domain patterns

Filters:

- All / favorites / disabled
- Folder
- Tag
- Global / site-specific
- Plain / rich
- Has fill-in fields

Sort:

- Name
- Recently updated
- Shortcut
- Manual order within a folder

No usage analytics, “time saved,” top snippets, or activity history will be collected.

### 6.9 Side panel

The Chrome side panel is the primary management UI.

Layout:

1. Header: product name, global search, add button
2. Sidebar or compact dropdown: All, Favorites, folders, tags
3. Snippet list: name, shortcut, format icon, scope indicator
4. Editor/detail view
5. Footer: pause status, settings, import/export

Responsive behavior:

- Comfortable from 320 px to 600 px width.
- At narrow widths, list and editor become separate views.
- Unsaved changes require confirmation before leaving.

Editor sections:

- Name and shortcut
- Expansion mode
- Content editor with token-insert menu
- Fill-field configuration
- Folder and tags
- Global/domain scope
- Enable/disable
- Save, duplicate, delete

### 6.10 Toolbar action and popup

Clicking the toolbar icon opens the side panel.

No separate full popup is required. If browser compatibility requires a popup fallback, it contains only:

- Search snippets
- Add snippet
- Pause on this site
- Open manager

### 6.11 Context menus

Create:

- “Save selected text as snippet”
- “Open snippet search”

“Save selected text as snippet” must:

- Exist only when text is selected.
- Open the side panel after an explicit user action.
- Prefill a new unsaved snippet.
- Not persist the selected text until the user presses Save.

Do not create one context-menu item per snippet; large libraries would become unusable.

### 6.12 Onboarding

First-run page:

1. Explain local-only storage and page access in plain language.
2. Demonstrate `/` in an interactive local test field.
3. Let the user create a first snippet.
4. Offer optional packaged starter snippets:
   - Email greeting
   - Signature
   - Support acknowledgement
   - Meeting link placeholder
   - Current date example
5. Explain that browser-restricted pages are unsupported.
6. Link to import for existing users.

Starter content ships inside the extension package and is copied only after user confirmation.

### 6.13 Import and export

#### Lossless JSON

Export filename:

`text-shortcuts-backup-YYYY-MM-DD.json`

Top-level format:

```json
{
  "format": "text-shortcut-expander",
  "schemaVersion": 1,
  "exportedAt": "2026-07-29T10:00:00.000Z",
  "appVersion": "1.0.0",
  "settings": {},
  "folders": [],
  "tags": [],
  "snippets": []
}
```

Requirements:

- Validate the complete file before writing any imported data.
- Show counts and conflicts in a preview step.
- Conflict choices: keep existing, replace existing, import as copy.
- Apply the import as an atomic logical transaction with rollback on failure.
- Reject oversized, malformed, or unsupported-version files with a useful message.
- Preserve unknown top-level fields when practical, but ignore executable or unsafe content.

#### CSV

Export UTF-8 CSV with columns:

`name,shortcut,content,format,folder,tags,domains,expansion_mode,enabled`

CSV import:

- Preview the first rows.
- Allow mapping source columns to name, shortcut, content, folder, tags, and domains.
- Require content; derive name from shortcut when absent.
- Import CSV content as plain text.
- Support comma, semicolon, and tab delimiters.
- Never interpret spreadsheet formulas or HTML from CSV.

### 6.14 Settings

General:

- Enabled globally
- Launcher character
- Open launcher on empty query
- Select with Tab
- Theme: system/light/dark
- UI density
- Locale
- Timezone

Direct expansion:

- Default expansion mode for new snippets
- Delimiter set
- Preserve delimiter
- Case sensitivity default

Privacy and sites:

- Permanently disabled hosts
- Disable in telephone fields
- Disable in email-address fields
- Disable in numeric fields
- Clear temporary pauses

Data:

- Export JSON
- Import JSON
- Import/export CSV
- Reset all extension data

Reset requires typing `RESET` and creates no automatic remote backup.

---

## 7. Sensitive-field and privacy behavior

### 7.1 Hard blocks

Never activate in:

- `input[type=password]`
- Fields whose autocomplete token is `current-password`, `new-password`, `one-time-code`, `cc-number`, `cc-csc`, `cc-exp`, or another payment credential
- Read-only or disabled fields
- Elements with `contenteditable="false"`
- Browser UI and restricted URLs

### 7.2 Heuristic blocks

Also block fields when accessible name, nearby label, `name`, or `id` strongly indicates:

- Password
- PIN
- CVV/CVC
- Card number
- One-time passcode
- Security answer

Heuristics must be conservative, locally evaluated, documented, and covered by tests. Users cannot override hard blocks.

Telephone fields are disabled by default but may be enabled in settings. Email-address fields remain enabled by default because inserting addresses is a common text-expander use case.

### 7.3 Data minimization

- Never store typed field content.
- Never record key sequences.
- Never record inserted snippet history.
- Never send data over the network.
- Never inspect fields that are not focused.
- Read only a bounded region around the active caret for shortcut matching.
- Selected text is held in memory only until the create form is saved or dismissed.
- Do not request clipboard access in version 1.
- Set `chrome.storage.local` access to trusted extension contexts and provide data to content scripts through narrow message types.

---

## 8. Technical architecture

### 8.1 Technology choices

- Manifest V3
- TypeScript in strict mode
- WXT, latest stable release, for extension entry points and builds
- React, latest stable release, for side panel, onboarding, and launcher UI
- Vite through WXT
- Tailwind CSS, latest stable release, with extension-scoped styles
- TipTap for the rich snippet editor
- DOMPurify, bundled locally, for HTML sanitization
- Zod for runtime schemas and import validation
- MiniSearch or Fuse.js for local manager/launcher search
- Vitest for unit and component tests
- Playwright with a persistent Chromium context for end-to-end extension tests
- ESLint and Prettier
- pnpm with a committed lockfile

Do not load libraries, fonts, scripts, styles, or configuration from a CDN. Pin dependencies in the lockfile and bundle everything required at build time.

### 8.2 Extension contexts

#### Service worker

Responsibilities:

- Own persistent storage access
- Validate all storage mutations
- Build and distribute a compact snippet snapshot
- Handle context menus
- Handle side-panel opening and keyboard commands
- Coordinate imports, exports, migrations, and reset
- Broadcast storage revision changes to content-script frames

The service worker must not be treated as persistent. Every event handler awaits an initialization promise that loads the current revision and settings.

#### Content script

Run at `document_start` on HTTP and HTTPS pages, in all eligible frames.

Responsibilities:

- Detect eligible editable targets
- Track composition and bounded text around the caret
- Match direct shortcuts
- Open and position the slash launcher
- Request the current host-filtered snippet snapshot
- Insert resolved content
- Enforce sensitive-field rules
- Maintain only in-memory session state

#### Side panel

Responsibilities:

- Snippet CRUD
- Search, filters, folders, tags
- Settings
- Import/export
- Site pause controls

#### Onboarding page

Responsibilities:

- First-run education
- Interactive test editor
- Starter snippet installation

### 8.3 Recommended repository layout

```text
/
├── entrypoints/
│   ├── background.ts
│   ├── content/
│   │   ├── index.ts
│   │   └── style.css
│   ├── sidepanel/
│   │   ├── index.html
│   │   ├── main.tsx
│   │   └── App.tsx
│   └── onboarding/
│       ├── index.html
│       └── main.tsx
├── src/
│   ├── domain/
│   │   ├── models.ts
│   │   ├── schemas.ts
│   │   ├── tokens.ts
│   │   ├── scopes.ts
│   │   └── matching.ts
│   ├── storage/
│   │   ├── repository.ts
│   │   ├── keys.ts
│   │   └── migrations/
│   ├── insertion/
│   │   ├── target.ts
│   │   ├── native-input.ts
│   │   ├── contenteditable.ts
│   │   ├── rich-text.ts
│   │   └── events.ts
│   ├── launcher/
│   ├── components/
│   ├── messaging/
│   ├── privacy/
│   ├── import-export/
│   └── utils/
├── tests/
│   ├── unit/
│   ├── fixtures/
│   └── e2e/
├── public/
│   ├── icons/
│   └── starter-snippets.json
├── wxt.config.ts
├── package.json
├── pnpm-lock.yaml
└── README.md
```

### 8.4 Manifest requirements

Conceptual manifest:

```json
{
  "manifest_version": 3,
  "minimum_chrome_version": "120",
  "permissions": ["storage", "sidePanel", "contextMenus"],
  "content_scripts": [
    {
      "matches": ["http://*/*", "https://*/*"],
      "js": ["content-script.js"],
      "css": ["content-style.css"],
      "run_at": "document_start",
      "all_frames": true,
      "match_about_blank": true,
      "match_origin_as_fallback": true
    }
  ],
  "background": {
    "service_worker": "background.js",
    "type": "module"
  },
  "side_panel": {
    "default_path": "sidepanel.html"
  },
  "action": {
    "default_title": "Open Text Shortcut Expander"
  },
  "commands": {
    "open-snippet-search": {
      "suggested_key": {
        "default": "Ctrl+Shift+Period",
        "mac": "Command+Shift+Period"
      },
      "description": "Open snippet search"
    }
  }
}
```

Build tooling may generate filenames, but the effective permissions must remain minimal. Do not add `tabs`, `history`, `clipboardRead`, `webRequest`, `cookies`, `identity`, `unlimitedStorage`, or remote host access unless a separately approved feature requires it.

### 8.5 Storage design

Use `chrome.storage.local` as the authoritative store. Do not use page `localStorage`.

Key strategy:

```text
meta
settings
folder:<uuid>
tag:<uuid>
snippet:<uuid>
index:snippets
index:folders
index:tags
```

The repository:

- Validates every read and write with Zod.
- Writes individual entities rather than rewriting the complete library.
- Maintains a monotonic `dataRevision`.
- Repairs stale indexes from entity keys when needed.
- Debounces editor autosave, but the explicit Save action resolves only after persistence succeeds.
- Listens to `chrome.storage.onChanged`.
- Surfaces quota errors without discarding the unsaved editor state.

Expected storage fits within Chrome’s standard local quota. Do not request `unlimitedStorage` in version 1. Display storage used in Data settings and warn at 80%.

Suggested models:

```ts
type SnippetFormat = "plain" | "rich";
type ExpansionMode = "launcher_only" | "delimiter" | "immediate";

interface Snippet {
  id: string;
  name: string;
  shortcut?: string;
  format: SnippetFormat;
  plainText: string;
  sanitizedHtml?: string;
  fields: FillField[];
  folderId?: string;
  tagIds: string[];
  favorite: boolean;
  enabled: boolean;
  scope: {
    kind: "global" | "domains";
    domains: string[];
  };
  expansion: {
    mode: ExpansionMode;
    caseSensitive: boolean;
    delimiterOverride?: string[];
  };
  createdAt: string;
  updatedAt: string;
}

interface AppMeta {
  schemaVersion: number;
  dataRevision: number;
  installedAt: string;
  lastMigratedAt?: string;
}
```

### 8.6 Messaging

Use a discriminated union for all runtime messages. Validate incoming messages on both sides.

Required message families:

- `snapshot:getForHost`
- `snapshot:changed`
- `snippet:create`
- `snippet:update`
- `snippet:delete`
- `site:setPaused`
- `site:getState`
- `panel:open`
- `selection:prefillCreate`
- `data:import`
- `data:export`

Messages must never contain arbitrary executable code. Content scripts receive only the fields needed for matching and insertion.

### 8.7 Snippet resolution pipeline

```mermaid
flowchart TD
    A["Choose snippet"] --> B{"Needs user fields?"}
    B -- Yes --> C["Collect local values"]
    B -- No --> D["Resolve deterministic tokens"]
    C --> D
    D --> E["Resolve nested snippets"]
    E --> F["Sanitize output"]
    F --> G{"Target supports rich text?"}
    G -- Yes --> H["Insert HTML fragment"]
    G -- No --> I["Insert plain text"]
    H --> J["Place caret and dispatch events"]
    I --> J
```

Resolution must finish before modifying the target. If resolution fails, preserve the original trigger and show an error.

---

## 9. Insertion engine

Insertion reliability is the highest-risk engineering area and must be isolated behind adapters.

### 9.1 Target discovery

Use `event.composedPath()` to locate:

- `input` types that accept text
- `textarea`
- Elements with an effective `contenteditable` state
- Editable descendants inside open Shadow DOM

Do not rely only on `document.activeElement`, because focus may be inside an open shadow root or iframe.

### 9.2 Native input and textarea

Algorithm:

1. Record `selectionStart`, `selectionEnd`, scroll position, and trigger range.
2. Dispatch cancellable `beforeinput` where appropriate.
3. Use `setRangeText(replacement, start, end, "end")`.
4. Place caret at the resolved cursor offset.
5. Dispatch an `InputEvent("input")` with `bubbles: true`, `composed: true`, and `inputType: "insertReplacementText"`.
6. Dispatch `change` only on blur; do not dispatch it immediately.

If the page blocks the operation, abort without destroying the trigger.

### 9.3 Contenteditable and rich editors

Algorithm:

1. Confirm the Selection belongs to the target and has a valid Range.
2. Resolve the exact trigger range in the current text node(s).
3. Prefer `beforeinput`/native editor behavior when available.
4. Use a Selection/Range fragment insertion adapter.
5. Use the browser’s insertion command only as a tested compatibility fallback when it improves undo behavior.
6. Insert sanitized HTML for rich targets and text nodes for plain output.
7. Restore selection at `{{cursor}}` or the end.
8. Dispatch a composed bubbling `input` event.

Never replace `innerHTML` for the entire editor. Never serialize and rewrite the whole editable region.

### 9.4 Editor compatibility targets

The test suite must include fixtures or real pages for:

- Native `input`
- Native `textarea`
- Basic `contenteditable`
- Gmail-like rich compose surface
- Google Docs canvas/editor behavior, documented as best-effort if inaccessible
- ProseMirror / TipTap
- Quill
- Lexical
- Slate
- Draft.js
- CKEditor
- TinyMCE
- Monaco text area behavior where applicable
- Open Shadow DOM editor
- Nested same-origin iframe
- Cross-origin iframe fixture with content-script injection

Compatibility grades:

- A: launcher, direct expansion, rich text, caret, and undo work
- B: launcher/direct expansion and plain text work; rich text degrades safely
- C: insertion available only from side panel/context action
- Unsupported: platform prevents safe insertion

Publish and maintain a compatibility matrix from test results. Do not claim “works everywhere.”

### 9.5 IME, mobile, and accessibility input

- Suspend matching from `compositionstart` through `compositionend`.
- Do not expand from speech input or autofill events unless a real typed trigger exists.
- Preserve Unicode grapheme clusters when calculating visible shortcut boundaries.
- Do not intercept screen-reader navigation keys outside an open launcher.

---

## 10. UI and visual design

### Direction

- Calm, compact productivity UI
- Neutral surfaces with one accent color
- 8 px spacing system
- 10–12 px corner radius
- Clear focus rings
- No gradients required
- System font stack; no remote font
- Motion limited to 120–180 ms and disabled by `prefers-reduced-motion`

### Launcher result row

Show:

- Snippet name
- Shortcut in a keycap
- One-line content preview
- Folder or domain badge only when useful
- Fill-field or rich-text indicator

Do not show:

- Usage counts
- Promotional messages
- Upgrade prompts
- AI buttons

### Empty states

Every empty state must provide one obvious action:

- No snippets: “Create your first snippet”
- No search results: “Create snippet from this text”
- Empty folder: “Move or create a snippet here”

### Notifications

Use non-blocking toasts for saves, imports, pause changes, and recoverable failures. Destructive actions use a confirmation dialog and an undo toast when practical.

---

## 11. Accessibility

Target WCAG 2.2 AA for extension-owned UI.

Requirements:

- Every action is keyboard reachable.
- Launcher uses the ARIA combobox/listbox pattern.
- Active result uses `aria-activedescendant`.
- Focus remains in the website editor while navigating launcher results where practical.
- Modal focus is trapped and restored on close.
- Visible focus indicator has at least 3:1 contrast.
- Text and control contrast meet AA.
- Color is never the only status indicator.
- Icons have accessible names or are hidden from assistive technology.
- Zoom to 200% does not hide essential controls.
- Reduced motion is respected.

---

## 12. Security requirements

- Manifest V3 only.
- Extension-page CSP at least `script-src 'self'; object-src 'none'`.
- No remote code, dynamic imports from URLs, `eval`, `new Function`, or inline executable scripts.
- Bundle and pin all dependencies.
- Sanitize HTML on input and output.
- Permit only safe link schemes; add `rel="noopener noreferrer"` to inserted links where appropriate.
- Never expose extension internals as web-accessible resources unless necessary.
- Validate every message sender and payload.
- Treat imported files as untrusted.
- Limit JSON import size to 10 MB and CSV import size to 5 MB.
- Limit individual snippet text to 250 KB and total fill fields to 50.
- Protect against recursive token expansion and catastrophic regular expressions.
- Use no secrets or API keys.
- Provide a privacy policy that accurately states there is no collection or transmission.
- Run dependency audit and license check in CI.

---

## 13. Performance requirements

- Content-script compressed bundle target: under 150 KB excluding shared lazy chunks.
- Side-panel code and rich editor load only when the panel opens.
- No full DOM observers.
- No polling loops.
- No document-wide text scanning.
- Matching work per keystroke: target under 2 ms at the 95th percentile with 5,000 snippets.
- Launcher visible within 50 ms after `/` on a typical desktop.
- Search results update within 50 ms for 10,000 snippets.
- Initial host snapshot under 250 ms after content-script initialization.
- Content-script steady-state memory under 15 MB per frame for a 5,000-snippet library.
- Reposition launcher at most once per animation frame.
- Debounce storage writes from editor changes by 400–800 ms.

Performance tests must include 100, 1,000, 5,000, and 10,000 snippet datasets.

---

## 14. Error handling

User-visible failures must explain what remains safe.

Examples:

- “This editor blocked formatted insertion. Plain text was inserted instead.”
- “The snippet could not be inserted. Your shortcut text was left unchanged.”
- “Storage is nearly full. Export a backup or remove large snippets.”
- “Import was not applied because 3 records are invalid.”
- “Chrome does not allow extensions on this page.”

Do not expose stack traces to users. Keep a local, memory-only debug log available only while a user-enabled debug session is active. The debug log must never include field contents or snippet bodies.

---

## 15. Testing strategy

### Unit tests

- Shortcut validation and collision detection
- Domain normalization and matching
- Launcher activation grammar
- Unicode and grapheme handling
- Token parsing and resolution
- Nested snippet cycle detection
- Date/time formatting
- Sanitization
- Import schemas and migration
- Sensitive-field detection
- Search ranking

### Component tests

- Side-panel list/editor
- Fill-in modal
- Launcher keyboard behavior
- Import preview and conflicts
- Settings persistence
- Accessible names and focus management

### Integration tests

- Service-worker restart during read/write
- Storage revision broadcasting
- Concurrent edits from two extension views
- Quota failure
- Schema migration
- Context menu to prefilled draft
- Site pause and permanent disable

### End-to-end tests

For every editor fixture:

- Insert plain snippet from slash launcher
- Expand direct shortcut
- Replace selected text
- Insert multiline content
- Resolve fields and tokens
- Preserve surrounding text
- Place cursor correctly
- Undo expansion
- Cancel launcher without mutation
- Cancel fill form without mutation
- Verify composition events do not expand

### Privacy tests

- Password and payment fields never activate
- Typed content is absent from storage
- No outbound network requests occur during core workflows
- No telemetry endpoints exist in the built package
- No remote assets or code exist
- Content script reads only the active target’s bounded context

### Release browser matrix

- Current stable Chrome
- Current Chrome Beta
- Current Microsoft Edge stable
- Brave stable as best effort

---

## 16. Acceptance criteria

Version 1 is complete only when:

1. A fresh install works without login or network access.
2. A user can create and insert a plain snippet in a native input within one minute.
3. `/` opens a searchable launcher and `Enter` inserts the selected snippet.
4. A direct delimiter shortcut expands without losing surrounding text.
5. Fill-in fields, date/time tokens, nesting, selection, page title/URL, and cursor placement work.
6. Rich snippets insert formatting into at least basic contenteditable, Gmail-like, TipTap, and Quill fixtures.
7. Plain fallback works when rich insertion is unavailable.
8. Password, payment, and one-time-code fields are hard blocked.
9. Global/domain scoping and temporary/permanent site disabling work.
10. JSON export followed by reset and import reproduces all user data.
11. CSV import has a preview and mapping step.
12. The extension makes no product-network requests and includes no telemetry SDK.
13. All unit and integration tests pass.
14. End-to-end Grade A or B compatibility is documented for the targeted editor fixtures.
15. Lighthouse/accessibility checks and manual keyboard testing find no critical issue.
16. Chrome Web Store packaging passes Manifest V3 validation.
17. The final repository includes setup, test, build, and release documentation.

---

## 17. Build plan for the coding agent

### Milestone 1 — Foundation

- Scaffold WXT + React + TypeScript project.
- Add strict linting, formatting, tests, and CI.
- Create manifest, service worker, side panel, onboarding, and content-script entry points.
- Define Zod schemas, storage repository, revisioning, and migrations.

Exit: extension loads unpacked; data survives browser restart.

### Milestone 2 — Basic snippets

- Build side-panel list and plain snippet editor.
- Add folders, tags, favorites, scope, and search.
- Implement JSON backup/restore.
- Implement native input, textarea, and basic contenteditable insertion.

Exit: CRUD and manual insertion pass end-to-end tests.

### Milestone 3 — Launcher and direct expansion

- Implement caret-anchored slash launcher.
- Implement host-filtered in-memory shortcut index.
- Add delimiter and immediate matching.
- Add pause and disabled-site controls.

Exit: launcher and direct expansion meet latency and undo requirements in core fixtures.

### Milestone 4 — Dynamic snippets

- Add token parser/resolver.
- Add fill-in form and field editor.
- Add date/time, page, selection, cursor, and nested tokens.
- Validate cycles and missing references.

Exit: all token acceptance tests pass without target mutation on failure.

### Milestone 5 — Rich text and compatibility

- Add TipTap editor and sanitizer.
- Implement rich insertion and plain fallback.
- Add editor fixtures and compatibility adapters.
- Add open Shadow DOM and iframe coverage.

Exit: compatibility matrix is generated from test evidence.

### Milestone 6 — Polish and release

- Add onboarding, starter snippets, context menus, CSV migration, and accessibility polish.
- Complete security/privacy tests and dependency audit.
- Optimize bundles and large-library performance.
- Produce Chrome Web Store package, screenshots, privacy disclosure, and release checklist.

Exit: every acceptance criterion is satisfied.

---

## 18. Coding constraints

The implementation agent must:

- Keep domain logic framework-independent and covered by unit tests.
- Keep insertion adapters separate from UI code.
- Use `apply`-style immutable updates or explicit repository methods; do not mutate storage objects implicitly.
- Avoid a global state library until React context/hooks become demonstrably insufficient.
- Never add a backend “temporarily.”
- Never add analytics for debugging.
- Never weaken sensitive-field blocking to make a demo pass.
- Never claim support for an editor without an automated or documented manual test.
- Preserve existing user data through every schema migration.
- Use semantic commit messages and keep milestones independently runnable.

---

## 19. Definition of done

Deliver:

- Production source code
- Locked dependencies
- Unpacked development build
- Chrome Web Store ZIP
- Unit, component, integration, and E2E test suites
- Editor compatibility matrix
- `README.md` with install/build/test instructions
- `PRIVACY.md` with an accurate no-collection statement
- `SECURITY.md` with reporting instructions and threat assumptions
- `CHANGELOG.md`
- Store listing copy and permission explanations

The result should feel like a native part of Chrome: fast, quiet, dependable, and fully useful while offline.

---

## 20. Research references

- [Chrome Side Panel API](https://developer.chrome.com/docs/extensions/reference/api/sidePanel)
- [Chrome content scripts](https://developer.chrome.com/docs/extensions/develop/concepts/content-scripts)
- [Chrome Storage API and quotas](https://developer.chrome.com/docs/extensions/reference/api/storage)
- [Chrome extension commands](https://developer.chrome.com/docs/extensions/reference/api/commands)
- [Chrome permission guidance](https://developer.chrome.com/docs/extensions/develop/concepts/declare-permissions)
- [Manifest V3 service-worker migration](https://developer.chrome.com/docs/extensions/develop/migrate/to-service-workers)
- [ProKeys Chrome Web Store listing](https://chromewebstore.google.com/detail/prokeys/ekfnbpgmmeahnnlpjibofkobpdkifapn)
- [Web Text Expander Chrome Web Store listing](https://chromewebstore.google.com/detail/web-text-expander-text-sh/cmdcnfnhdcaoklhdlmdjfaoandbdcklh)
- [Snippet Buddy Chrome Web Store listing](https://chromewebstore.google.com/detail/snippet-buddy-text-expand/oenjapgnpokngmhboaoodikfkplallap)
- [Auto Text Expander Chrome Web Store listing](https://chromewebstore.google.com/detail/free-auto-text-expander-f/dnppahfbgjfocdedfhmgclgpicenjolg)
- [Magical product comparison and feature overview](https://www.getmagical.com/alternatives/textexpander-alternative)
- The Snipman and Text Blaze descriptions supplied with this brief
