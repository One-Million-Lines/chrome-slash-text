/**
 * Launcher styles, injected into the launcher's shadow root so page CSS cannot
 * affect it and our styles cannot leak onto the page. Uses the system font
 * stack and respects reduced motion.
 */
export const launcherStyles = `
:host { all: initial; }
* { box-sizing: border-box; }

.st-panel {
  position: fixed;
  z-index: 2147483647;
  width: 340px;
  max-width: calc(100vw - 16px);
  background: var(--st-bg, #ffffff);
  color: var(--st-fg, #1a1a1a);
  border: 1px solid var(--st-border, #e2e2e5);
  border-radius: 12px;
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.18);
  font-family: system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial, sans-serif;
  font-size: 13px;
  overflow: hidden;
  animation: st-fade 140ms ease;
}
@media (prefers-reduced-motion: reduce) { .st-panel { animation: none; } }
@keyframes st-fade { from { opacity: 0; transform: translateY(-4px); } to { opacity: 1; transform: none; } }

.st-header {
  display: flex; align-items: center; gap: 6px;
  padding: 8px 12px; border-bottom: 1px solid var(--st-border, #eee);
  color: var(--st-muted, #6b7280); font-size: 11px; text-transform: uppercase; letter-spacing: 0.04em;
}
.st-header .st-q { color: var(--st-fg, #111); text-transform: none; letter-spacing: 0; font-weight: 600; }

.st-list { list-style: none; margin: 0; padding: 4px; max-height: 320px; overflow-y: auto; }

.st-row {
  display: flex; align-items: center; gap: 10px;
  padding: 8px 10px; border-radius: 8px; cursor: pointer;
}
.st-row[aria-selected="true"] { background: var(--st-accent-soft, #eef2ff); }
.st-row .st-main { flex: 1; min-width: 0; }
.st-row .st-name { font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.st-row .st-preview { color: var(--st-muted, #6b7280); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; margin-top: 2px; }
.st-badges { display: flex; gap: 4px; flex-shrink: 0; }
.st-badge {
  font-size: 10px; padding: 1px 5px; border-radius: 5px;
  background: var(--st-badge-bg, #f1f1f4); color: var(--st-muted, #555);
}
.st-keycap {
  flex-shrink: 0; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 11px;
  padding: 2px 6px; border-radius: 6px; border: 1px solid var(--st-border, #ddd);
  background: var(--st-keycap-bg, #fafafa); color: var(--st-fg, #333);
  max-width: 120px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
}
.st-empty { padding: 16px 12px; color: var(--st-muted, #6b7280); text-align: center; }
.st-footer {
  display: flex; gap: 12px; justify-content: center;
  padding: 6px 10px; border-top: 1px solid var(--st-border, #eee);
  color: var(--st-muted, #9ca3af); font-size: 11px;
}
.st-footer kbd {
  font-family: ui-monospace, monospace; background: var(--st-keycap-bg, #f3f3f5);
  border: 1px solid var(--st-border, #e2e2e5); border-radius: 4px; padding: 0 4px;
}

@media (prefers-color-scheme: dark) {
  .st-panel {
    --st-bg: #1f2023; --st-fg: #e8e8ea; --st-border: #34353a; --st-muted: #9aa0aa;
    --st-accent-soft: #2b3350; --st-badge-bg: #2a2b30; --st-keycap-bg: #26272b;
  }
}
`;
