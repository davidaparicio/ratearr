import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  allocineProvider,
  parseSearchPageEntities,
  pickBestAutocompleteMatch,
} from '../providers/allocine';
import { firstFound } from '../providers/first-found';
import { letterboxdProvider } from '../providers/letterboxd';
import { filterAndRankProducts } from '../providers/senscritique';
import { teleramaProvider } from '../providers/telerama';
import type { RatingProvider } from '../providers/types';
import { DEFAULT_SETTINGS } from '../utils/settings';
import type { ResolvedTitle } from '../utils/types';

const inception: ResolvedTitle = { tmdbId: 1, mediaType: 'movie', title: 'Inception', year: 2010 };

afterEach(() => vi.unstubAllGlobals());

/** Reason keys as the pipeline sees them: a rejection becomes a network error. */
async function reasons(provider: RatingProvider): Promise<(string | undefined)[]> {
  try {
    const results = await provider.fetchRatings(inception, DEFAULT_SETTINGS);
    return results.map((r) => (r.status === 'unavailable' ? r.reasonKey : undefined));
  } catch {
    return provider.produces.map(() => 'err_network');
  }
}

describe.each([allocineProvider, letterboxdProvider, teleramaProvider])(
  '$id HTTP failures',
  (p) => {
    it.each([403, 429, 503])('HTTP %i is a retryable network error', async (status) => {
      vi.stubGlobal('fetch', async () => new Response('', { status }));
      expect(new Set(await reasons(p))).toEqual(new Set(['err_network']));
    });

    it('HTTP 404 is "not found"', async () => {
      vi.stubGlobal('fetch', async () => new Response('', { status: 404 }));
      expect(new Set(await reasons(p))).toEqual(new Set(['err_not_found']));
    });
  },
);

describe('firstFound', () => {
  it('returns a later result despite an earlier failure', async () => {
    const attempt = async (n: number) => {
      if (n === 1) throw new Error('down');
      return n;
    };
    expect(await firstFound([1, 2], attempt)).toBe(2);
  });

  it('rethrows when one attempt failed and the others found nothing', async () => {
    const attempt = async (n: number) => {
      if (n === 1) throw new Error('down');
      return null;
    };
    await expect(firstFound([1, 2], attempt)).rejects.toThrow('down');
  });
});

describe('titles from another year', () => {
  const autocomplete = (label: string, year?: string) => [
    { entity_type: 'movie', entity_id: '1', label, data: { year } },
  ];

  it('Allociné autocomplete rejects a remake or sequel', () => {
    expect(
      pickBestAutocompleteMatch(autocomplete('Suspiria', '2018'), 'Suspiria', 'movie', 1977),
    ).toBeNull();
    expect(
      pickBestAutocompleteMatch(
        autocomplete('Dune : Deuxième partie', '2024'),
        'Dune',
        'movie',
        1984,
      ),
    ).toBeNull();
  });

  it('accepts a year one off, or unknown on either side', () => {
    expect(
      pickBestAutocompleteMatch(autocomplete('Suspiria', '1978'), 'Suspiria', 'movie', 1977),
    ).not.toBeNull();
    expect(
      pickBestAutocompleteMatch(autocomplete('Suspiria'), 'Suspiria', 'movie', 1977),
    ).not.toBeNull();
    expect(
      pickBestAutocompleteMatch(autocomplete('Suspiria', '2018'), 'Suspiria', 'movie'),
    ).not.toBeNull();
  });

  it('Allociné search page rejects a remake', () => {
    const entities = { [btoa('Movie:42')]: { title: 'Suspiria', releaseDate: '2018-11-14' } };
    const html = `<script>var jsEntities = ${JSON.stringify(entities)};</script>`;
    expect(parseSearchPageEntities(html, 'Suspiria', 'movie', 1977)).toBeNull();
    expect(parseSearchPageEntities(html, 'Suspiria', 'movie', 2018)).toBe('42');
  });

  it('SensCritique rejects a remake', () => {
    const product = {
      id: 1,
      title: 'Suspiria',
      originalTitle: null,
      year_of_production: 2018,
      rating: 6,
      url: '/x',
      slug: 'x',
      universe: 1,
    };
    expect(filterAndRankProducts([{ product }], 'Suspiria', 'movie', 1977)).toBeNull();
    expect(filterAndRankProducts([{ product }], 'Suspiria', 'movie', 2018)?.id).toBe(1);
  });
});
