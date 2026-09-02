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
  manifest: ({ browser }) => {
    const base = {
      name: '__MSG_extName__',
      short_name: '__MSG_extShortName__',
      description: '__MSG_extDesc__',
      default_locale: 'en',
      permissions: ['storage', 'contextMenus', 'activeTab'] as string[],
      action: {
        default_title: '__MSG_actionTitle__',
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
    };

    if (browser === 'firefox') {
      return {
        ...base,
        sidebar_action: {
          default_panel: 'sidepanel.html',
          default_title: '__MSG_actionTitle__',
        },
        browser_specific_settings: {
          gecko: {
            id: 'slashtext@onemillionlines.com',
            strict_min_version: '121.0',
          },
        },
      };
    }

    // Chrome and Edge — native side panel.
    return {
      ...base,
      minimum_chrome_version: '120',
      permissions: [...base.permissions, 'sidePanel'],
      side_panel: {
        default_path: 'sidepanel.html',
      },
    };
  },
});
