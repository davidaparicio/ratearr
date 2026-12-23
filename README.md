# Ratearr

A browser extension that aggregates movie and TV show ratings from multiple sources into a single view. Open a film or series on IMDb, Netflix, Allociné or another supported site and see a unified rating badge without leaving the page.

## Features

- **Automatic detection** on 9 sites: IMDb, TMDB, Allociné, Netflix, Prime Video, Disney+, Letterboxd, SensCritique, and Wikipedia (English, French, German, Spanish, Italian)
- **Right-click lookup** — select any title text and get ratings via the context menu
- **10 rating sources** (see [Rating sources](#rating-sources))
- **Aggregated score** displayed as a color-coded badge on the extension icon, with adjustable source weights and color thresholds
- **"Did you mean?" disambiguation** with bilingual TMDB search
- **Critics vs. audience comparison**, plus a note when Allociné's audience rates higher than its critics
- **Where to watch** — streaming, rental and purchase options (JustWatch data, via TMDB)
- **Copy or share** the ratings
- **Configurable** — enable/disable individual sources, choose a light or dark theme, set cache duration, manage API keys, export/import settings
- **Keyboard shortcut** — Alt+R opens the popup
- **5 languages** — English, French, German, Spanish, Italian (i18n via `_locales`)
- **Cross-browser** — Chrome, Firefox, Edge, Opera, Safari (via [WXT](https://wxt.dev/))

## Rating sources

| Source | Fetched from | Needs | Covers |
|--------|--------------|-------|--------|
| TMDB | TMDB API | TMDB key | Films and series |
| IMDb | OMDb API | OMDb key | Films and series |
| Rotten Tomatoes | OMDb API | OMDb key | Films and series |
| Metacritic | OMDb API | OMDb key | Films and series |
| Allociné Presse (critics) | allocine.fr | — | Films and series |
| Allociné Spectateurs (audience) | allocine.fr | — | Films and series |
| SensCritique | SensCritique API | — | Films and series |
| Letterboxd | letterboxd.com | — | Films only |
| Télérama (critic) | telerama.fr | Off by default | Films only |
| Télérama Abonnés (subscribers) | telerama.fr | Off by default | Films only |

Every lookup starts by finding the title on TMDB, so **a TMDB key is required whichever sources you use**. The IMDb, Rotten Tomatoes and Metacritic ratings appear only when OMDb has them for the title. When it has no Rotten Tomatoes score, the popup says "Not provided by OMDb" and links to a Rotten Tomatoes search.

## Getting Started

### Prerequisites

- Node.js (LTS recommended)
- A [TMDB API key](https://www.themoviedb.org/settings/api) (free, required for every lookup)
- An [OMDb API key](https://www.omdbapi.com/apikey.aspx) (optional, for the IMDb, Rotten Tomatoes and Metacritic ratings)

### Install dependencies

```bash
npm install
```

### Configure API keys

Enter your TMDB and OMDb keys in the extension's options page.

For development, you can instead supply a default TMDB key at build time, used when none is set in the options:

```bash
cp .env.example .env.local   # then fill in WXT_TMDB_API_KEY
```

The OMDb key has no environment variable; it can only be set in the options page.

> **Warning:** `WXT_TMDB_API_KEY` is written in plain text into the built extension. Leave it unset (no `.env` or `.env.local` value) when building a package to publish.

### Development

```bash
npm run dev            # Chrome with hot reload
npm run dev:firefox    # Firefox with hot reload
```

### Build

WXT supports 5 browsers out of the box. Use the `-b` flag to target a specific browser:

| Browser | Build | Zip | Manifest |
|---------|-------|-----|----------|
| **Chrome** (default) | `npm run build` | `npm run zip` | MV3 |
| **Firefox** | `npm run build:firefox` | `npm run zip:firefox` | MV2 |
| **Edge** | `npx wxt build -b edge` | `npx wxt zip -b edge` | MV3 |
| **Opera** | `npx wxt build -b opera` | `npx wxt zip -b opera` | MV3 |
| **Safari** | `npx wxt build -b safari` | `npx wxt zip -b safari` | MV2 |

You can also force a manifest version with `--mv2` or `--mv3` (e.g., `npx wxt build -b firefox --mv3`).

Safari requires an extra step after building: convert the output with Xcode's `xcrun safari-web-extension-converter` to create a macOS/iOS app wrapper.

### Tests

```bash
npm test               # Run tests once
npm run test:watch     # Watch mode
```

### Type checking

```bash
npm run compile
```

### Install in your browser

**Chrome / Edge / Opera:** go to `chrome://extensions` (or `edge://extensions`, `opera://extensions`), enable "Developer mode", click "Load unpacked", and select the `.output/<browser>-mv3/` folder.

**Firefox:** go to `about:debugging#/runtime/this-firefox`, click "Load Temporary Add-on", and select any file inside `.output/firefox-mv2/`.

**Safari:** run `xcrun safari-web-extension-converter .output/safari-mv2/`, build the generated Xcode project, then enable the extension in Safari preferences.

## Architecture

```
entrypoints/
  detect.content.ts   Content script — detects movie/TV pages and extracts title info
  background.ts       Service worker — orchestrates lookups, caching, badge updates
  popup/              Extension popup UI
  options/            Settings page UI
detectors/            One title extractor per supported site, plus shared JSON-LD parsing
providers/            Rating fetchers (TMDB, OMDb, Allociné, SensCritique, Letterboxd, Télérama)
utils/                Shared types, aggregation, caching, i18n, normalization
```

The extension detects a movie or TV title on supported sites, resolves it via TMDB, then fetches ratings from all enabled providers in parallel. Results are cached in `browser.storage.local` (24 hours by default, configurable from 1 to 168) and displayed in the popup with an aggregated score badge.

## Tech Stack

- [WXT](https://wxt.dev/) — cross-browser extension framework
- TypeScript
- Vitest — testing

## Privacy

See [PRIVACY.md](PRIVACY.md) for the full privacy policy. In short: no tracking, no analytics, and no Ratearr server. Titles on supported pages, and titles you look up, go from your browser directly to TMDB and the rating services.

- **API keys and settings** are kept in `browser.storage.sync`. If you have your browser's sync turned on for extensions, the browser copies them to your other devices through your browser account. API keys are left out of exported settings files.
- **Cached ratings** are kept in `browser.storage.local`, on your device only.

## License

MIT — see [LICENSE](LICENSE) for details.
