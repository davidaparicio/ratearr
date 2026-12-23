# Ratearr — AMO (addons.mozilla.org) Submission Plan

## Pre-submission checklist

### Already done

- [x] `manifest.json` with gecko id `ratearr@davidaparicio.fr`
- [x] `data_collection_permissions` declared (`required: ["websiteContent"]`, because titles read from pages are sent to TMDB and the rating sources)
- [x] `strict_min_version: "140.0"` (first desktop version that supports `data_collection_permissions`)
- [x] `web-ext lint` passes (0 errors, 1 warning: `data_collection_permissions` needs Firefox 142 on Android)
- [x] LICENSE file (MIT)
- [x] PRIVACY.md (lists all 6 API services and 9 detection sites)
- [x] Build: `npm run build:firefox` produces `.output/firefox-mv2/` (~130 KB)
- [x] 346 tests passing
- [x] All strings i18n'd (5 locales: EN, FR, ES, DE, IT)

### Before submitting a version (manual steps)

- [ ] **Bump version** in `package.json` (currently `1.0.3`) and move the changelog's Unreleased entries under it
- [ ] **Unset `WXT_TMDB_API_KEY`** (no value in `.env` or `.env.local`): a key set there is written in plain text into the package
- [ ] **Package the extension**: `npm run zip:firefox` → produces `.output/ratearr-X.Y.Z-firefox.zip` and `.output/ratearr-X.Y.Z-sources.zip`
- [ ] **Take screenshots** (1280×800 recommended):
  - Popup with ratings for a popular movie (Inception, Gladiator)
  - Popup in dark mode
  - Options page showing source toggles and weights
  - Context menu "Get movie rating" on selected text
- [ ] **Check the source code ZIP** (`-sources.zip` above) — required because WXT bundles the code:
  - Includes `package-lock.json` for reproducible builds
  - README with build instructions:
    ```
    OS: any (macOS/Linux/Windows)
    Node: 24.x (tested with 24.14.0)
    npm install
    npm run build:firefox
    ```

## AMO listing information

| Field | Value |
|-------|-------|
| **Name** | EN: Ratearr - Your Movie TV Show Binge-Watch Companion<br>FR: Ratearr - Compagnon de binge-watch cinéma/série TV<br>DE, ES, IT: Ratearr |
| **Summary** | EN: Aggregated movie & TV ratings from 10 sources: TMDB, IMDb, Rotten Tomatoes, Metacritic, Allociné, SensCritique, Letterboxd, Télérama. <br>FR, DE, ES, IT: the `extDescription` text in `public/_locales/` |
| **Description** | See below (EN and FR) |
| **Categories** | Entertainment, Search Tools |
| **License** | MIT |
| **Support** | https://github.com/davidaparicio/ratearr/issues |
| **Homepage** | https://www.ratearr.com |
| **Privacy policy** | Paste content of PRIVACY.md |
| **Requires payment** | No |
| **Experimental** | No |

### Suggested description

```
Ratearr shows you aggregated movie & TV ratings from 10 sources in one popup.

RATING SOURCES
• TMDB
• IMDb, Rotten Tomatoes, Metacritic (through OMDb, when it has them; otherwise a link to search Rotten Tomatoes)
• Allociné (Presse + Spectateurs)
• SensCritique
• Letterboxd (films only)
• Télérama (critic + subscribers, films only, off by default)

API KEYS
Ratearr needs a free TMDB API key: every lookup starts there. IMDb, Rotten Tomatoes and Metacritic also need an OMDb API key. You add both on the settings page, which links to where to get them.

DETECTION SITES
Works automatically on: IMDb, TMDB, Allociné, Netflix, Prime Video, Disney+, Letterboxd, SensCritique, Wikipedia (EN/FR/ES/DE/IT).

Also works via right-click → "Get movie rating" on text you select on any page.

FEATURES
• Aggregate score out of 10, with adjustable source weights
• Critics vs. audience comparison
• Where to watch (JustWatch data, via TMDB)
• Keyboard shortcut (Alt+R)
• Dark mode (auto/light/dark)
• Copy or share ratings
• Export/import settings (API keys are left out)
• Badge color thresholds (green/yellow/red)
• 5 languages: English, French, German, Spanish, Italian

PRIVACY
No analytics, no tracking, no Ratearr server. Titles on supported pages, and titles you look up, go from your browser directly to TMDB and the rating services. Your API keys and settings are kept in your browser's extension storage, and are copied to your other devices if Firefox Sync is on for add-ons. Cached ratings stay on your device.

OPEN SOURCE
MIT license — https://github.com/davidaparicio/ratearr
```

### Suggested description (French)

```
Ratearr réunit dans une seule popup les notes de films et séries de 10 sources.

SOURCES DE NOTES
• TMDB
• IMDb, Rotten Tomatoes, Metacritic (via OMDb, quand il les fournit ; sinon, un lien de recherche sur Rotten Tomatoes)
• Allociné (Presse + Spectateurs)
• SensCritique
• Letterboxd (films uniquement)
• Télérama (critique + abonnés, films uniquement, désactivé par défaut)

CLÉS API
Ratearr a besoin d'une clé API TMDB gratuite : toute recherche commence par là. IMDb, Rotten Tomatoes et Metacritic nécessitent aussi une clé API OMDb. Les deux se saisissent dans les paramètres, qui indiquent où les obtenir.

SITES RECONNUS
Fonctionne automatiquement sur : IMDb, TMDB, Allociné, Netflix, Prime Video, Disney+, Letterboxd, SensCritique, Wikipédia (EN/FR/ES/DE/IT).

Fonctionne aussi sur n'importe quelle page : sélectionnez un titre, puis faites un clic droit.

FONCTIONNALITÉS
• Note globale sur 10, avec un poids réglable pour chaque source
• Comparaison entre critiques et public
• Où regarder (données JustWatch, via TMDB)
• Raccourci clavier (Alt+R)
• Mode sombre (auto/clair/sombre)
• Copie ou partage des notes
• Export/import des paramètres (sans les clés API)
• Seuils de couleur du badge (vert/jaune/rouge)
• 5 langues : anglais, français, allemand, espagnol, italien

CONFIDENTIALITÉ
Aucun outil d'analyse, aucun traçage, aucun serveur Ratearr. Les titres des pages reconnues et ceux que vous recherchez vont directement de votre navigateur à TMDB et aux services de notes. Vos clés API et paramètres sont conservés dans le stockage des extensions du navigateur, et copiés sur vos autres appareils si Firefox Sync est activé pour les modules. Les notes en cache restent sur votre appareil.

OPEN SOURCE
Licence MIT — https://github.com/davidaparicio/ratearr
```

### Reviewer notes

```
This extension uses WXT (https://wxt.dev) as its build framework, which
bundles TypeScript source into the output. Source code is attached for review.

To build from source:
  npm install
  npm run build:firefox

The extension requires a user-provided TMDB API key (free), configured in the
options page: every lookup starts by resolving the title on TMDB, so without
it no ratings are shown. An OMDb key is optional; without it the IMDb, Rotten
Tomatoes and Metacritic ratings are unavailable.

No remote code is loaded. All API calls are data-only (JSON/HTML) over HTTPS.
The manifest declares websiteContent because titles are read from supported pages
and sent automatically. The extension has no server and no analytics. Data sent, always to the rating
services: the title, year or IMDb/TMDB ID being looked up, and the user's own API
keys, each to its own service (TMDB, OMDb). Télérama requests, off by default,
include the user's existing Télérama cookies. API keys and settings are kept in
storage.sync; cached ratings in storage.local.
```

## Submission steps

1. Go to https://addons.mozilla.org/developers/addon/submit/distribution
2. Choose "On this site" (AMO distribution)
3. Upload `.output/ratearr-X.Y.Z-firefox.zip`
4. Fix any validator errors (should be none — `web-ext lint` already passes)
5. Upload source code ZIP
6. Fill in listing information (table above)
7. Paste privacy policy from PRIVACY.md
8. Add reviewer notes
9. Upload screenshots
10. Submit

## After submission

- AMO review typically takes 1–5 days for new extensions
- Check email for review outcome
- If rejected, fix issues and resubmit as a new version (not a new add-on)
- Once approved, update the website (ratearr.com / ratearr.fr) with the AMO link
