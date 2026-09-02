import { ContentController } from '@/src/content/controller';

// Guard key: ensures only one controller runs per window context even if the
// content script is injected more than once (e.g. after an extension update
// or in pages that create same-origin about:blank iframes).
const GUARD_KEY = '__slashtext_active__';

export default defineContentScript({
  matches: ['http://*/*', 'https://*/*'],
  runAt: 'document_start',
  allFrames: true,
  matchAboutBlank: true,
  matchOriginAsFallback: true,

  async main() {
    const win = window as unknown as Record<string, unknown>;
    if (win[GUARD_KEY]) return;
    win[GUARD_KEY] = true;

    // The launcher and modals render inside their own shadow roots, so no
    // page-level CSS injection is required.
    const controller = new ContentController();
    // Defer until the document is interactive enough to have a body/editors.
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => void controller.start(), { once: true });
    } else {
      void controller.start();
    }
  },
});
