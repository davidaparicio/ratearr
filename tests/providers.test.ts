import { afterEach, describe, expect, it, vi } from 'vitest';
import { omdbProvider, parseOmdbResponse } from '../providers/omdb';
import { parseTmdbDetail } from '../providers/tmdb';
import { DEFAULT_SETTINGS } from '../utils/settings';
import type { RatingResult } from '../utils/types';
import inceptionFixture from './fixtures/omdb-inception.json';
import naFixture from './fixtures/omdb-na-ratings.json';
import notFoundFixture from './fixtures/omdb-not-found.json';

describe('parseOmdbResponse', () => {
  it('parses a full response with all three sources', () => {
    const results = parseOmdbResponse(inceptionFixture, 'tt1375666');
    expect(results).toHaveLength(3);

    const imdb = results.find((r) => r.status === 'ok' && r.rating.source === 'imdb');
    expect(imdb).toBeDefined();
    if (imdb?.status === 'ok') {
      expect(imdb.rating.value).toBe(8.8);
      expect(imdb.rating.scale).toBe(10);
      expect(imdb.rating.count).toBe(2500000);
      expect(imdb.rating.url).toBe('https://www.imdb.com/title/tt1375666/');
    }

    const rt = results.find((r) => r.status === 'ok' && r.rating.source === 'rottentomatoes');
    expect(rt).toBeDefined();
    if (rt?.status === 'ok') {
      expect(rt.rating.value).toBe(87);
      expect(rt.rating.scale).toBe(100);
    }

    const mc = results.find((r) => r.status === 'ok' && r.rating.source === 'metacritic');
    expect(mc).toBeDefined();
    if (mc?.status === 'ok') {
      expect(mc.rating.value).toBe(74);
      expect(mc.rating.scale).toBe(100);
    }
  });

  it('returns all unavailable for a not-found response', () => {
    const results = parseOmdbResponse(notFoundFixture);
    expect(results).toHaveLength(3);
    expect(results.every((r) => r.status === 'unavailable')).toBe(true);
  });

  it('handles N/A ratings gracefully', () => {
    const results = parseOmdbResponse(naFixture, 'tt9999999');
    expect(results).toHaveLength(3);
    const imdb = results.find(
      (r) => 'source' in r && r.status === 'unavailable' && r.source === 'imdb',
    );
    expect(imdb).toBeDefined();
  });
});

describe('parseOmdbResponse — no Rotten Tomatoes score', () => {
  const withoutRt = {
    ...inceptionFixture,
    Ratings: inceptionFixture.Ratings.filter((r) => r.Source !== 'Rotten Tomatoes'),
  };
  const rtOf = (results: RatingResult[]) =>
    results.find((r) => r.status === 'unavailable' && r.source === 'rottentomatoes');

  it('says OMDb did not provide it and links to a search, keeping the other ratings', () => {
    const results = parseOmdbResponse(withoutRt, 'tt1375666', 'Inception');
    expect(rtOf(results)).toEqual({
      status: 'unavailable',
      source: 'rottentomatoes',
      reasonKey: 'err_not_provided_omdb',
      url: 'https://www.rottentomatoes.com/search?search=Inception',
    });
    expect(results.filter((r) => r.status === 'ok')).toHaveLength(2);
  });

  it("searches for OMDb's English title rather than a localized one", () => {
    const data = { ...withoutRt, Title: 'Spirited Away & Co' };
    expect(rtOf(parseOmdbResponse(data, 'tt0245429', 'Le Voyage de Chihiro'))).toMatchObject({
      url: 'https://www.rottentomatoes.com/search?search=Spirited%20Away%20%26%20Co',
    });
  });

  it('does the same when OMDb does not know the title', () => {
    const results = parseOmdbResponse(notFoundFixture, 'tt1', 'Inception');
    expect(rtOf(results)).toMatchObject({
      reasonKey: 'err_not_provided_omdb',
      url: 'https://www.rottentomatoes.com/search?search=Inception',
    });
    expect(results[0]).toMatchObject({ source: 'imdb', reasonKey: 'err_not_found' });
  });

  it('reports any other OMDb error as temporary', () => {
    for (const data of [
      { Response: 'False', Error: 'Error getting data.' },
      { Response: 'False' },
    ]) {
      const results = parseOmdbResponse(data, 'tt1375666', 'Inception');
      expect(results.map((r) => r.status === 'unavailable' && r.reasonKey)).toEqual([
        'err_network',
        'err_network',
        'err_network',
      ]);
    }
  });
});

describe('omdbProvider.fetchRatings — HTTP 401', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  const resolved = {
    tmdbId: 1,
    imdbId: 'tt1375666',
    mediaType: 'movie' as const,
    title: 'Inception',
  };
  const settings = { ...DEFAULT_SETTINGS, omdbApiKey: 'key' };

  function stub401(error: string) {
    vi.stubGlobal(
      'fetch',
      vi.fn(
        async () =>
          new Response(JSON.stringify({ Response: 'False', Error: error }), { status: 401 }),
      ),
    );
  }

  it('reports an invalid key as such, not as a network error', async () => {
    stub401('Invalid API key!');
    const results = await omdbProvider.fetchRatings(resolved, settings);
    expect(results.map((r) => r.status === 'unavailable' && r.reasonKey)).toEqual([
      'err_bad_key',
      'err_bad_key',
      'err_bad_key',
    ]);
  });

  it('reports the daily request limit', async () => {
    stub401('Request limit reached!');
    const results = await omdbProvider.fetchRatings(resolved, settings);
    expect(
      results.every((r) => r.status === 'unavailable' && r.reasonKey === 'err_rate_limit'),
    ).toBe(true);
  });
});

describe('parseTmdbDetail', () => {
  it('returns the rating of a title with votes', () => {
    expect(parseTmdbDetail({ vote_average: 7.46, vote_count: 12 })).toMatchObject({
      status: 'ok',
      rating: { value: 7.5, count: 12 },
    });
  });

  it('treats a title without votes as unrated, not as 0 / 10', () => {
    expect(parseTmdbDetail({ vote_average: 0, vote_count: 0 })).toMatchObject({
      status: 'unavailable',
      source: 'tmdb',
    });
  });
});
