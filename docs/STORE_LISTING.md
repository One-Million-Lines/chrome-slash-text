# Chrome Web Store Listing

Draft copy for the store listing. Screenshots and a short demo video are tracked
on the [roadmap](../ROADMAP.md).

## Name

SlashText – Text Expander & Snippets

## Short description (≤132 chars)

Insert reusable text anywhere with a keyboard-first slash launcher. Local-only,
private, offline. No account, no tracking.

## Detailed description

Type less without giving your writing to another service.

SlashText is a fast, modern text expander that lives entirely in your browser.
Save snippets once and drop them into any text box, email, form, or rich editor
with a keyboard-first slash launcher — or with your own direct shortcuts.

WHAT YOU CAN DO
• Type “/” in any editable field, search your snippets, and press Enter to insert.
• Use direct shortcuts like “;sig” that expand on a space.
• Add fill-in fields and dropdowns, dates and times, the page title/URL, your
  selected text, nested snippets, and a final cursor position.
• Write plain or rich text (bold, italic, lists, links, code) with a safe
  plain-text fallback everywhere.
• Organize with folders, tags, favorites, and powerful search.
• Scope snippets to all sites or specific domains, and pause or disable SlashText
  per site.
• Back up and restore everything as JSON, or import/export CSV.

PRIVATE BY DESIGN
• No account. No servers. No analytics. No tracking. Ever.
• Everything is stored locally in your browser.
• It reads only a tiny region around your cursor to match shortcuts, and never
  records what you type.
• It never activates in password, payment, or one-time-code fields.
• No remote code, no CDN, works fully offline.

OPEN SOURCE
SlashText is MIT-licensed and open source.

## Category

Productivity

## Permission justifications

- **storage** — Save your snippets, folders, tags, and settings locally on your device.
- **sidePanel** — Show the snippet manager in Chrome's side panel.
- **contextMenus** — Add "Save selected text as snippet" and "Open snippet search" to the right-click menu.
- **activeTab** — Detect the current site's address only when you open the panel, so you can pause or disable SlashText for that site.
- **Host access (http/https pages)** — Insert your snippets into editable fields on the page. SlashText does not read page content beyond a small area around your cursor and never transmits anything.

## Single purpose

SlashText lets users store reusable text snippets and insert them into editable
fields on web pages via a slash launcher or direct shortcuts. It does this
entirely locally.

## Data usage disclosures

- Does this item collect user data? **No.**
- The extension does not sell or transfer user data, does not use data for
  unrelated purposes, and does not use data for creditworthiness or lending.
