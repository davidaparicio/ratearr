# Changelog

All notable changes to Ratearr will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/), and this project adheres to [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Added
- "Did you mean?" offers up to 7 other titles, and stays available after picking one

### Changed
- **Your own TMDB API key is now required.** Add a free one in the options before looking up titles
- Refresh fetches the ratings again instead of returning the cached ones
- An invalid OMDb key and an exhausted OMDb daily limit are reported as such
- The remaining untranslated interface text is translated, and text contrast and screen-reader labels are improved
- README, privacy policy and store listing corrected: 10 sources, 5 languages, the `WXT_TMDB_API_KEY` variable, and where API keys are stored
- The popup says when the TMDB API key is missing, and offers Refresh after an error
- When OMDb gives no Rotten Tomatoes score, the popup says "Not provided by OMDb" instead of "Not found" and links to a Rotten Tomatoes search
- The missing-key message of IMDb, Rotten Tomatoes and Metacritic names OMDb, whose key they need
- The Firefox declaration is now `websiteContent` instead of `none`: titles read from pages are sent to TMDB and the rating sources
- Firefox 140 or later is now required, the first desktop version that shows the `data_collection_permissions` declaration

### Fixed
- Ratings no longer vanish when an iframe navigates or the page calls `history.replaceState`
- Popup gets its data on Chrome versions that ignore promises returned by message listeners (before 148)
- Titles with no TMDB votes no longer count as 0/10
- Allociné and SensCritique no longer show the rating of a remake or sequel from another year
- Allociné, Letterboxd and Télérama being blocked or down is retried instead of cached as "not found"
- Netflix, Prime Video and Disney+ titles are recognised in more languages and page title formats
- In-app navigation no longer looks up the previous page's title
- Allociné listing pages are no longer looked up as films, nor scores read from other films' cards
- IMDb episode pages show the ratings of the series
- IMDb, Rotten Tomatoes and Metacritic are retried when TMDB failed to give the IMDb id
- OMDb errors other than an unknown title are retried instead of cached as "not found"
- Sources turned off in the options no longer appear or count towards the score
- Enabling a source or adding an OMDb key takes effect on titles already cached
- Films and series are matched by title before year, so unrelated titles are no longer picked
- Netflix, Prime Video and right-click lookups find series as well as films
- Wikipedia articles that aren't about a film or series are no longer looked up
- Lookups no longer stay stuck on "loading", and every request has a time limit

### Security
- API keys are left out of exported settings files
- Imported settings are validated
- The unused `activeTab` permission and optional technical data collection are removed
- Links built from API data are shown only if they are https

## [1.0.3] - 2026-08-28

### Added
- Critics vs. audience comparison, and "Where to watch" (JustWatch data, via TMDB)
- Allociné's search page and Télérama's review pages are searched when the first lookup finds nothing
- Allociné, SensCritique and Télérama are searched with both the original and the English title

### Fixed
- Allociné, SensCritique, Letterboxd and Télérama no longer show the rating of an unrelated title

## [1.0.0] - 2026-08-19

### Added
- 4 rating sources, for 10 in total: SensCritique, Letterboxd, Télérama and Télérama Abonnés (both Télérama sources are off by default)
- Title detection on Netflix, Prime Video, Disney+, Letterboxd, SensCritique and Wikipedia
- Allociné ratings for TV series
- German, Spanish and Italian, for 5 languages in total
- Source weights, badge color thresholds, and a light/dark theme
- Copy and Share buttons, and the Alt+R keyboard shortcut
- Settings export and import
- LICENSE (MIT), PRIVACY.md, CHANGELOG.md
- CI workflow (GitHub Actions) — lint, i18n check, type check, tests, Chrome + Firefox builds
- Store assets directory, and multi-browser build docs in the README

### Changed
- Firefox manifest now declares `data_collection_permissions` (AMO requirement since Nov 2025)
- The popup tells an error apart from a page without a title

## [0.1.0] - 2026-08-17

### Added
- 6-source rating aggregation: TMDB, IMDb, Rotten Tomatoes, Metacritic, Allociné Presse, Allociné Spectateurs
- Popup UI with poster, aggregate score, per-source ratings, and cache age indicator
- Automatic title detection on IMDb, TMDB, and Allociné (including SPA navigation)
- Context menu: right-click selected text to look up ratings on any page
- Bilingual TMDB search (EN + FR) with "Did you mean?" disambiguation
- Audience vs. critics insight when Allociné Spectateurs rates higher than Presse
- Options page: enable/disable sources, configure API keys, cache TTL, clear cache
- Bilingual interface (EN/FR) via `_locales`
- Local caching with configurable TTL and index-based LRU pruning (300 max entries)
- Generated PNG icons (star + reel) at 16/32/48/128px

### Fixed
- Cache index race condition — serialized via promise chain with failure recovery
- SPA poll interval leak — previous intervals cleared on re-detect
- Fire-and-forget `handleTitleDetected` — all call sites catch rejections
- Tab race condition — generation counter discards stale results
- Content script `sendMessage` error on background not ready
- Expired cache entries now removed from index (not just storage)

### Security
- Message schema validation at background listener boundary
- `mediaType` allowlist check before TMDB API path construction
- Allociné `entity_id` numeric validation before URL interpolation
- OMDb response shape validation
- API key inputs use `type="password"` in options page
- Cache TTL clamped to [1, 168] hours
