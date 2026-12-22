import { getDetector } from '../detectors/registry';
import type { Msg } from '../utils/messages';
import type { TitleQuery } from '../utils/types';

export default defineContentScript({
  // Whole hosts, not just title paths: content scripts are only injected on a
  // document load, so on these SPA sites a title reached by in-app navigation
  // would otherwise never be seen. Detectors' matches() filter the URLs.
  matches: [
    '*://*.imdb.com/*',
    '*://www.allocine.fr/*',
    '*://www.themoviedb.org/*',
    '*://www.netflix.com/*',
    '*://www.primevideo.com/*',
    '*://www.disneyplus.com/*',
    '*://letterboxd.com/*',
    '*://www.senscritique.com/*',
    '*://en.wikipedia.org/wiki/*',
    '*://fr.wikipedia.org/wiki/*',
    '*://es.wikipedia.org/wiki/*',
    '*://de.wikipedia.org/wiki/*',
    '*://it.wikipedia.org/wiki/*',
  ],
  main() {
    let lastUrl = location.href;
    let debounceTimer: ReturnType<typeof setTimeout> | undefined;
    let activePoll: ReturnType<typeof setInterval> | undefined;

    // SPAs change the URL before the title metadata, so right after an in-app
    // navigation the page still describes the previous title.
    let metadata = readMetadata();
    /** Metadata that doesn't describe the current page (yet), usually the previous page's. */
    let staleMetadata: string | undefined;

    function readMetadata(): string {
      const og = document.querySelector<HTMLMetaElement>('meta[property="og:title"]')?.content;
      return JSON.stringify([document.title, og]);
    }

    function detect() {
      clearInterval(activePoll);
      activePoll = undefined;

      const url = new URL(location.href);
      const detector = getDetector(url.hostname);
      if (!detector?.matches(url)) {
        // e.g. an in-site navigation from a title to a listing page
        clearDetection();
        return;
      }

      const extractFresh = () => {
        const result = detector.extract(document, url);
        // An id comes from the URL, so it is right whatever the metadata says.
        if (result?.ids.imdb || result?.ids.tmdb) return result;
        return readMetadata() === staleMetadata ? null : result;
      };

      const query = extractFresh();
      if (query) {
        staleMetadata = undefined;
        sendDetection(query);
        return;
      }

      // Metadata may be updated late on SPAs — poll up to ~3s
      let attempts = 0;
      activePoll = setInterval(() => {
        attempts++;
        const result = extractFresh();
        if (result) {
          clearInterval(activePoll);
          activePoll = undefined;
          staleMetadata = undefined;
          sendDetection(result);
        } else if (attempts >= 10) {
          clearInterval(activePoll);
          activePoll = undefined;
          // Unchanged metadata usually means a sub-page of the same title: use
          // it, and look again if it changes after all (see onLocationChange).
          staleMetadata ??= readMetadata();
          const unchanged = detector.extract(document, url);
          if (unchanged) sendDetection(unchanged);
          else clearDetection();
        }
      }, 300);
    }

    // Whether the panel currently shows a title this script detected; only then
    // is there anything to clear (and a context-menu lookup is left alone).
    let hasDetection = false;

    function sendDetection(query: TitleQuery) {
      hasDetection = true;
      browser.runtime.sendMessage({ kind: 'title-detected', query } satisfies Msg).catch(() => {});
    }

    function clearDetection() {
      if (!hasDetection) return;
      hasDetection = false;
      browser.runtime.sendMessage({ kind: 'title-cleared' } satisfies Msg).catch(() => {});
    }

    function onLocationChange() {
      if (location.href === lastUrl) {
        const current = readMetadata();
        if (current === metadata) return;
        metadata = current;
        // The title arrived after we gave up waiting for it.
        if (staleMetadata !== undefined && !activePoll) detect();
        return;
      }
      if (new URL(location.href).pathname !== new URL(lastUrl).pathname) staleMetadata = metadata;
      lastUrl = location.href;
      metadata = readMetadata();
      clearTimeout(debounceTimer);
      debounceTimer = setTimeout(detect, 300);
    }

    // Initial detection
    detect();

    // SPA navigation: listen for URL changes via multiple signals
    const observer = new MutationObserver(() => onLocationChange());
    observer.observe(document.querySelector('head') || document.documentElement, {
      childList: true,
      subtree: true,
    });

    window.addEventListener('popstate', () => onLocationChange());

    // Also check periodically for SPA pushState (no event fired)
    setInterval(() => onLocationChange(), 1000);
  },
});
