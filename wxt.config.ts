import { defineConfig } from 'wxt';

export default defineConfig({
  manifest: ({ browser }) => ({
    name: '__MSG_extName__',
    description: '__MSG_extDescription__',
    default_locale: 'en',
    permissions: ['storage', 'contextMenus'],
    icons: {
      16: 'icon/icon-16.png',
      32: 'icon/icon-32.png',
      48: 'icon/icon-48.png',
      128: 'icon/icon-128.png',
    },
    host_permissions: [
      'https://api.themoviedb.org/*',
      'https://www.omdbapi.com/*',
      'https://www.allocine.fr/*',
      'https://apollo.senscritique.com/*',
      'https://letterboxd.com/*',
      'https://www.telerama.fr/*',
    ],
    commands: {
      [browser === 'firefox' ? '_execute_browser_action' : '_execute_action']: {
        suggested_key: { default: 'Alt+R', mac: 'Alt+R' },
        description: '__MSG_commandOpenPopup__',
      },
    },
    ...(browser === 'firefox' && {
      browser_specific_settings: {
        gecko: {
          id: 'ratearr@davidaparicio.fr',
          // First desktop version with the built-in data consent that reads the key below.
          strict_min_version: '140.0',
          data_collection_permissions: {
            // Titles read from pages are sent to TMDB and the rating sources.
            required: ['websiteContent'],
          },
        },
      },
    }),
  }),
});
