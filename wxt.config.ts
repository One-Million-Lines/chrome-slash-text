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
    name: '__MSG_extName__',
    short_name: '__MSG_extShortName__',
    description: '__MSG_extDesc__',
    default_locale: 'en',
    minimum_chrome_version: '120',
    permissions: ['storage', 'sidePanel', 'contextMenus', 'activeTab'],
    action: {
      default_title: '__MSG_actionTitle__',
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
        description: '__MSG_cmdOpenSnippetSearch__',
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
