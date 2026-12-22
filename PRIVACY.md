# Privacy Policy — Ratearr

**Last updated:** 2026-12-22

Ratearr is a browser extension that aggregates movie and TV ratings. This policy explains what data is accessed, how it is used, and what is stored.

## Data we do NOT collect

- No personal information (name, email, location, demographics)
- No browsing history: the only thing sent about the pages you visit is the film or series title on a supported page, as described below
- No analytics, telemetry, or usage tracking
- No advertising or ad-related data
- No cookies or cross-site tracking

## Data accessed during use

When you visit a supported movie page (IMDb, TMDB, Allociné, Netflix, Prime Video, Disney+, Letterboxd, SensCritique, Wikipedia) or use the right-click lookup:

- **Movie/TV title** — the title, year and type (film or series), read from the page's metadata, headings and address, or the text you selected for a right-click lookup. On IMDb and TMDB pages, the title's IMDb or TMDB ID is read from the address.

When a film or series page opens on a supported site, these details are sent automatically, without a click. They go to TMDB to identify the film or series, and the result is used to query the rating sources you have enabled (see below). No other page content is transmitted. Firefox calls this kind of data "website content" and lists it when you install the extension.

## API calls

Ratearr makes requests to the following third-party services:

| Service | Purpose | Data sent |
|---------|---------|-----------|
| [TMDB API](https://www.themoviedb.org/) | Title resolution, TMDB rating, where to watch, posters and logos | Movie/TV title, original title and year, or its IMDb or TMDB ID; your TMDB API key |
| [OMDb API](https://www.omdbapi.com/) | IMDb, Rotten Tomatoes, Metacritic ratings | IMDb ID, your OMDb API key |
| [Allociné](https://www.allocine.fr/) | Allociné Presse and Spectateurs ratings | Movie/TV title (search query) |
| [SensCritique](https://www.senscritique.com/) | SensCritique rating | Movie/TV title (GraphQL query) |
| [Letterboxd](https://letterboxd.com/) | Letterboxd rating | Movie title and year (in the page address) |
| [Télérama](https://www.telerama.fr/) | Télérama critic and subscriber ratings (disabled by default) | Movie title (search query); uses your existing Télérama session cookies |

All API calls use **HTTPS**. No data is transmitted unencrypted.

Ratearr does **not** operate a backend server. Your browser communicates directly with these APIs.

## Data stored on your device

Ratearr stores data only through your browser's extension storage (Web Extensions Storage API):

- **API keys** (TMDB, OMDb) — stored in `browser.storage.sync` so if your browser's sync is enabled for extensions, the browser copies them to your other devices through your browser account. You can clear them from the extension's options page. They are not included in exported settings files.
- **Cached ratings** — stored in `browser.storage.local`, on this device only, with a configurable TTL (default 24 hours). You can clear the cache from the options page at any time.
- **Settings** (enabled sources, weights, theme, badge thresholds, cache TTL) — stored in `browser.storage.sync`, and synced in the same way as the API keys.
- **Lookups in open tabs** (title and ratings) — stored in `browser.storage.session`, which the browser erases when it closes.

Ratearr has no servers and stores nothing outside your browser. If browser sync is enabled, the copy of your API keys and settings is held by your browser's sync service (for example Mozilla or Google), under its own privacy policy.

## Data shared with third parties

**None.** Ratearr does not share, sell, or transmit your data to any third party beyond the API calls described above, which are initiated by your browser and go directly to the API providers.

## Your controls

- **Clear cache**: Options page → Clear Cache
- **Remove API keys**: Options page → clear the key fields and save
- **Disable sources**: Options page → uncheck any source you don't want queried
- **Uninstall**: removing the extension deletes the data stored on that device. If browser sync is enabled, clear the API keys first so that the synced copy is cleared too

## Changes to this policy

Updates will be posted in this file in the repository. The "Last updated" date at the top reflects the most recent revision.

## Contact

For questions about this policy, open an issue on [GitHub](https://github.com/davidaparicio/ratearr) or contact [David Aparicio](https://github.com/davidaparicio).
