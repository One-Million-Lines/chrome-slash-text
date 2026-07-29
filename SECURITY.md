# Security Policy — SlashText

## Reporting a vulnerability

If you discover a security vulnerability, please **do not open a public issue**.
Instead, report it privately via the repository's security advisory feature
(GitHub → Security → Report a vulnerability) or by contacting the maintainers
directly. Please include:

- A description of the issue and its impact.
- Steps to reproduce or a proof of concept.
- Affected version(s).

We aim to acknowledge reports within a few days and to ship a fix promptly.

## Threat model and assumptions

SlashText is a local-only Manifest V3 extension with no backend. Its security
posture rests on the following:

- **No remote code.** Nothing is loaded from a CDN or evaluated at runtime.
  There is no `eval`, no `new Function`, and no dynamic import from a URL. All
  dependencies are pinned in the lockfile and bundled at build time.
- **Strict CSP.** Extension pages use `script-src 'self'; object-src 'none'`.
- **HTML sanitization.** Rich content is sanitized with DOMPurify both on save
  and immediately before insertion. Only a small allow-list of tags/attributes
  is permitted; scripts, event handlers, styles, images, and unsafe URL schemes
  are stripped. Inserted links are restricted to `http`/`https`/`mailto` and get
  `rel="noopener noreferrer"`.
- **Input validation.** Every stored entity and every runtime message is
  validated with Zod on both ends. Imported files are treated as untrusted:
  JSON imports are capped at 10 MB, CSV at 5 MB, individual snippet text at
  250 KB, and fill fields at 50 per snippet.
- **No catastrophic regex / recursion.** Token expansion is depth-limited (5
  levels) with cycle detection; matching operates on a bounded caret buffer.
- **Least privilege.** Permissions are limited to `storage`, `sidePanel`,
  `contextMenus`, and `activeTab`. No `tabs`, `history`, `cookies`,
  `webRequest`, `clipboardRead`, `identity`, or remote host permissions.
- **Sensitive-field protection.** Password, payment, and one-time-code fields are
  hard-blocked and cannot be overridden.

### Out of scope

- The security of the pages you visit or of other extensions you install.
- Data you deliberately export to your own filesystem.
- Chrome/Chromium platform vulnerabilities.

## Supported versions

The latest released version receives security fixes.

## Verification

- `pnpm test` runs privacy/security-relevant unit tests (sanitization,
  sensitive-field detection, schema/import validation).
- The built package contains no telemetry SDK, no analytics endpoints, and no
  remote assets — this can be verified by inspecting `.output/chrome-mv3`.
