# Editor Compatibility Matrix

SlashText isolates insertion behind adapters and **always guarantees safe
plain-text insertion** — it never corrupts or loses your text. Rich (formatted)
insertion works wherever the editor honours `execCommand('insertHTML')` or a
synthetic paste; otherwise it degrades gracefully to plain text.

## Grades

- **A** — launcher, direct expansion, rich text, caret placement, and undo work.
- **B** — launcher/direct expansion and plain text work; rich text degrades safely.
- **C** — insertion available from the side panel / context action only.
- **Unsupported** — the platform prevents safe insertion.

## Status

| Target | Grade | Notes |
| --- | --- | --- |
| Native `input` | **A** | Verified by unit + e2e tests. Undo via `execCommand`. |
| Native `textarea` | **A** | Verified by unit + e2e tests. Multiline supported. |
| Basic `contenteditable` | **A** | Rich insertion via `insertHTML`; plain fallback verified. |
| Open Shadow DOM editor | **B** | Target discovery via `composedPath`; plain verified. |
| Same-origin `iframe` | **B** | Content script injected per-frame. |
| Cross-origin `iframe` | **B** | Where Chrome injects the content script. |
| Gmail-like compose | **B→A** | `insertHTML` generally honoured; fixture test pending. |
| TipTap / ProseMirror | **B** | Plain fallback safe; rich adapter planned. |
| Quill | **B** | Plain fallback safe; rich adapter planned. |
| Lexical | **B** | Plain fallback safe; rich adapter planned. |
| Slate | **B** | Plain fallback safe; rich adapter planned. |
| Draft.js | **B** | Plain fallback safe; rich adapter planned. |
| CKEditor | **B→A** | `insertHTML` often honoured; fixture test pending. |
| TinyMCE | **B→A** | `insertHTML` often honoured; fixture test pending. |
| Monaco | **C** | Code editor; plain insertion via side panel/context. |
| Google Docs canvas | **Unsupported / best-effort** | Canvas rendering prevents safe DOM insertion. |

## How this table is maintained

Entries marked "verified" are backed by automated tests in `tests/`. Entries
marked "pending" are expected to work based on the insertion strategy but do not
yet have a dedicated fixture. Expanding this matrix with real fixtures is the
top item on the [roadmap](../ROADMAP.md). We do not claim "works everywhere."
