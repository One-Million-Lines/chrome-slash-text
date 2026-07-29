# Privacy Policy — SlashText

**Effective date:** 2026-07-29
**Summary: SlashText collects nothing and transmits nothing.**

SlashText is a local-only browser extension. It has no backend server, no user
accounts, and no analytics. This document explains, precisely, what the
extension does and does not do with your data.

## What we collect

**Nothing.** SlashText does not collect, transmit, sell, or share any personal
data or usage data. There is no server to receive it.

## What is stored, and where

All of the following is stored **only** in your browser via `chrome.storage.local`
(and `chrome.storage.session` for temporary pauses), on your device:

- Your snippets (name, shortcut, content, fields).
- Folders, tags, and favorites.
- Your settings and per-site rules.

This data never leaves your browser unless **you** explicitly export a backup
file to your own computer.

## What SlashText reads from web pages, and why

To insert snippets where you ask, the content script:

- Detects the editable field you are focused on.
- Reads a **small, bounded region of text immediately before your caret**
  (capped at 128 characters) solely to match a typed shortcut or the `/`
  launcher query.
- Reads the current page's title and URL **only** when a snippet you insert uses
  the `{{page:title}}` or `{{page:url}}` token.
- Reads the text you have **selected** only when a snippet uses `{{selection}}`,
  and only for that insertion.

SlashText **never**:

- Records or stores what you type.
- Records your keystrokes or a history of inserted snippets.
- Scans or reads the full contents of a page.
- Reads fields you are not focused on.
- Sends anything over the network.
- Loads remote code, fonts, styles, or configuration.
- Requests clipboard access.

## Sensitive fields

SlashText never activates in password fields, payment-card fields, one-time-code
fields, or other credential fields, and it applies conservative local heuristics
to avoid PIN, CVV, card-number, and security-answer fields. These protections
cannot be overridden. Telephone and numeric fields are disabled by default and
can be enabled in settings; email fields are enabled by default.

## Permissions

- `storage` — to save your snippets and settings locally.
- `sidePanel` — to show the snippet manager in Chrome's side panel.
- `contextMenus` — to add "Save selected text as snippet" and "Open snippet search".
- `activeTab` — to know the current site's host **only when you open the panel**,
  so you can pause or disable SlashText for that site.
- Content scripts on `http`/`https` pages — to insert snippets into editable fields.

SlashText requests no host-wide browsing permissions such as `tabs`, `history`,
`cookies`, `webRequest`, or remote host access.

## Data export and deletion

- You can export a complete JSON backup at any time from **Backup & data**.
- You can erase everything (snippets, folders, tags, settings) with the
  **Reset all data** action. No copy is kept anywhere else.

## Changes

Because there is no data collection, this policy is unlikely to change in ways
that affect your privacy. Any changes will be reflected in this file and the
changelog.

## Contact

Open an issue on the project's repository for any privacy question.
