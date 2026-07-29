import { ContentController } from '@/src/content/controller';

export default defineContentScript({
  matches: ['http://*/*', 'https://*/*'],
  runAt: 'document_start',
  allFrames: true,
  matchAboutBlank: true,
  matchOriginAsFallback: true,

  async main() {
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
