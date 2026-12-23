import { dbg } from '../utils/debug';
import { fetchWithTimeout } from '../utils/http';
import type { Settings } from '../utils/settings';
import type { Rating, RatingResult, ResolvedTitle, SourceId } from '../utils/types';
import type { RatingProvider } from './types';

const OMDB_BASE = 'https://www.omdbapi.com/';

interface OmdbRating {
  Source: string;
  Value: string;
}

interface OmdbResponse {
  Response: string;
  Title?: string;
  imdbRating?: string;
  imdbVotes?: string;
  imdbID?: string;
  Ratings?: OmdbRating[];
  Error?: string;
}

interface SourceExtractor {
  source: SourceId;
  extract: (data: OmdbResponse) => { value: number; scale: number; count?: number } | null;
}

const SOURCE_EXTRACTORS: SourceExtractor[] = [
  {
    source: 'imdb',
    extract: (data) => {
      if (!data.imdbRating || data.imdbRating === 'N/A') return null;
      const value = parseFloat(data.imdbRating);
      if (Number.isNaN(value)) return null;
      return { value, scale: 10, count: parseVoteCount(data.imdbVotes) };
    },
  },
  {
    source: 'rottentomatoes',
    extract: (data) => {
      const entry = data.Ratings?.find((r) => r.Source === 'Rotten Tomatoes');
      if (!entry) return null;
      const match = entry.Value.match(/^(\d+)%$/);
      return match ? { value: parseInt(match[1]!, 10), scale: 100 } : null;
    },
  },
  {
    source: 'metacritic',
    extract: (data) => {
      const entry = data.Ratings?.find((r) => r.Source === 'Metacritic');
      if (!entry) return null;
      const match = entry.Value.match(/^(\d+)\/100$/);
      return match ? { value: parseInt(match[1]!, 10), scale: 100 } : null;
    },
  },
];

/** The errors that are OMDb's final answer; any other may be gone on the next attempt. */
const FINAL_ERRORS = /not found|incorrect imdb id/i;

function rottenTomatoesSearchUrl(title: string): string {
  return `https://www.rottentomatoes.com/search?search=${encodeURIComponent(title)}`;
}

/** OMDb answered, but without a rating for `source`. */
function missingRating(source: SourceId, title?: string): RatingResult {
  if (source !== 'rottentomatoes') {
    return { status: 'unavailable', source, reasonKey: 'err_not_found' };
  }
  // The film may well have a score on Rotten Tomatoes itself, so offer a search.
  return {
    status: 'unavailable',
    source,
    reasonKey: 'err_not_provided_omdb',
    ...(title && { url: rottenTomatoesSearchUrl(title) }),
  };
}

export function parseOmdbResponse(
  data: OmdbResponse,
  imdbId?: string,
  title?: string,
): RatingResult[] {
  if (data.Response === 'False') {
    const isFinal = FINAL_ERRORS.test(data.Error ?? '');
    return SOURCE_EXTRACTORS.map(({ source }) =>
      isFinal
        ? missingRating(source, title)
        : { status: 'unavailable' as const, source, reasonKey: 'err_network' },
    );
  }

  // Rotten Tomatoes is in English, like OMDb's title; ours may not be.
  const rtTitle = data.Title || title;

  return SOURCE_EXTRACTORS.map(({ source, extract }) => {
    const parsed = extract(data);
    if (parsed) {
      const rating: Rating = { source, ...parsed };
      if (source === 'imdb' && imdbId) rating.url = `https://www.imdb.com/title/${imdbId}/`;
      if (source === 'rottentomatoes' && rtTitle) rating.url = rottenTomatoesSearchUrl(rtTitle);
      if (source === 'metacritic' && title)
        rating.url = `https://www.metacritic.com/search/${encodeURIComponent(title)}/`;
      return { status: 'ok' as const, rating };
    }
    return missingRating(source, rtTitle);
  });
}

function parseVoteCount(votes?: string): number | undefined {
  if (!votes || votes === 'N/A') return undefined;
  const cleaned = votes.replace(/,/g, '');
  const n = parseInt(cleaned, 10);
  return Number.isNaN(n) ? undefined : n;
}

export const omdbProvider: RatingProvider = {
  id: 'omdb',
  produces: ['imdb', 'rottentomatoes', 'metacritic'],

  isConfigured(settings: Settings): boolean {
    return !!settings.omdbApiKey;
  },

  async fetchRatings(resolved: ResolvedTitle, settings: Settings): Promise<RatingResult[]> {
    if (!resolved.imdbId) {
      dbg('omdb', 'no imdbId, skipping');
      return this.produces.map((source: SourceId) => ({
        status: 'unavailable' as const,
        source,
        // A failed id lookup is retried later; a title without an id is final.
        reasonKey: resolved.imdbIdFailed ? 'err_network' : 'err_not_found',
      }));
    }

    dbg('omdb', `fetching ${resolved.imdbId}`);
    const url = new URL(OMDB_BASE);
    url.searchParams.set('i', resolved.imdbId);
    url.searchParams.set('apikey', settings.omdbApiKey);

    const resp = await fetchWithTimeout(url.toString());
    // OMDb answers both a bad key and an exhausted daily quota with 401.
    if (resp.status === 401) {
      const error = ((await resp.json().catch(() => ({}))) as OmdbResponse).Error ?? '';
      const reasonKey = /limit/i.test(error) ? 'err_rate_limit' : 'err_bad_key';
      dbg('omdb', `401: ${error}`);
      return this.produces.map((source: SourceId) => ({
        status: 'unavailable' as const,
        source,
        reasonKey,
      }));
    }
    if (!resp.ok) throw new Error(`omdb_http_${resp.status}`);
    const data: OmdbResponse = await resp.json();
    dbg(
      'omdb',
      `response: imdbRating:${data.imdbRating} ratings:${data.Ratings?.map((r) => `${r.Source}=${r.Value}`).join(', ')}`,
    );

    if (typeof data.Response !== 'string') {
      return this.produces.map((source: SourceId) => ({
        status: 'unavailable' as const,
        source,
        reasonKey: 'err_parse',
      }));
    }

    return parseOmdbResponse(data, resolved.imdbId, resolved.title);
  },
};
