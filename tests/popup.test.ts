import { readFileSync } from 'node:fs';
import { parseHTML } from 'linkedom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import type { RatingResult } from '../utils/types';

type Messages = Record<
  string,
  { message: string; placeholders?: Record<string, { content: string }> }
>;

const LOCALES = ['en', 'fr', 'de', 'es', 'it'];

/** browser.i18n.getMessage over a real locale file, with $NAME$ placeholders. */
function getMessageFrom(locale: string) {
  const messages: Messages = JSON.parse(
    readFileSync(`public/_locales/${locale}/messages.json`, 'utf-8'),
  );
  return (key: string, substitutions: string | string[] = []) => {
    const entry = messages[key];
    if (!entry) return '';
    const values = [substitutions].flat();
    return entry.message.replace(/\$(\w+)\$/g, (_, name: string) => {
      const content = entry.placeholders?.[name.toLowerCase()]?.content ?? '';
      return values[Number(content.slice(1)) - 1] ?? '';
    });
  };
}

/** Opens the popup on a tab whose ratings are `results`; returns its document. */
async function openPopup(results: RatingResult[], locale = 'en'): Promise<Document> {
  fakeBrowser.reset();
  const { document } = parseHTML('<html><body><div id="app"></div></body></html>');
  vi.stubGlobal('document', document);
  (fakeBrowser.i18n as unknown as Record<string, unknown>).getMessage = getMessageFrom(locale);
  const tabs = fakeBrowser.tabs as unknown as Record<string, unknown>;
  const runtime = fakeBrowser.runtime as unknown as Record<string, unknown>;
  tabs.query = vi.fn(async () => [{ id: 1 }]);
  runtime.sendMessage = vi.fn(async () => ({
    kind: 'panel-data',
    state: 'ready',
    data: {
      resolved: { tmdbId: 1, mediaType: 'movie', title: 'Inception' },
      results,
      fetchedAt: Date.now(),
      fromCache: false,
    },
  }));
  vi.resetModules();
  await import('../entrypoints/popup/main');
  await vi.waitFor(() => expect(document.querySelector('.ratings-list')).not.toBeNull());
  return document as unknown as Document;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

const searchUrl = 'https://www.rottentomatoes.com/search?search=Inception';

describe('popup — Rotten Tomatoes score missing from OMDb', () => {
  const missing: RatingResult = {
    status: 'unavailable',
    source: 'rottentomatoes',
    reasonKey: 'err_not_provided_omdb',
    url: searchUrl,
  };

  it('says so and links to a Rotten Tomatoes search', async () => {
    const doc = await openPopup([missing]);
    expect(doc.querySelector('.rating-reason')!.textContent).toBe('Not provided by OMDb');
    const link = doc.querySelector('.rating-row a')!;
    expect(link.getAttribute('href')).toBe(searchUrl);
    expect(link.getAttribute('aria-label')).toBe('Open on Rotten Tomatoes');
  });

  it('does not render a link that is not https', async () => {
    const doc = await openPopup([{ ...missing, url: 'javascript:alert(1)' }]);
    expect(doc.querySelector('.rating-row a')).toBeNull();
  });

  it.each(LOCALES)('names OMDb in %s', async (locale) => {
    const doc = await openPopup([missing], locale);
    expect(doc.querySelector('.rating-reason')!.textContent).toContain('OMDb');
  });
});

describe('popup — OMDb key missing', () => {
  it.each(LOCALES)('names OMDb for each of its sources in %s', async (locale) => {
    const doc = await openPopup(
      (['imdb', 'rottentomatoes', 'metacritic'] as const).map((source) => ({
        status: 'unavailable',
        source,
        reasonKey: 'err_no_key',
      })),
      locale,
    );
    const reasons = [...doc.querySelectorAll('.rating-reason')].map((el) => el.textContent);
    expect(reasons).toHaveLength(3);
    for (const reason of reasons) expect(reason).toContain('OMDb');
  });
});
