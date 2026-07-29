import { defineConfig } from 'wxt';
import tailwindcss from '@tailwindcss/vite';

// WXT configuration. See https://wxt.dev/api/config.html
export default defineConfig({
  srcDir: '.',
  outDir: 'dist',
  modules: ['@wxt-dev/module-react'],
  vite: () => ({
    plugins: [tailwindcss()],
  }),
  manifest: {
    name: 'SlashText – Text Expander & Snippets',
    short_name: 'SlashText',
    description:
      'Save reusable text snippets and insert them anywhere with a keyboard-first slash launcher. Local-only, private, offline.',
    minimum_chrome_version: '120',
    permissions: ['storage', 'sidePanel', 'contextMenus', 'activeTab'],
    action: {
      default_title: 'Open SlashText',
    },
    side_panel: {
      default_path: 'sidepanel.html',
    },
    commands: {
      'open-snippet-search': {
        suggested_key: {
          default: 'Ctrl+Shift+Period',
          mac: 'Command+Shift+Period',
        },
        description: 'Open snippet search',
      },
      _execute_action: {
        suggested_key: {
          default: 'Ctrl+Shift+U',
          mac: 'Command+Shift+U',
        },
      },
    },
    content_security_policy: {
      extension_pages: "script-src 'self'; object-src 'none';",
    },
  },
});
