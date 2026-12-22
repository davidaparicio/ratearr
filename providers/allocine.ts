import { dbg } from '../utils/debug';
import { fetchWithTimeout, pageExists } from '../utils/http';
import { rankByTitleMatch, yearsCompatible } from '../utils/normalize';
import type { MediaType, RatingResult, ResolvedTitle } from '../utils/types';
import { firstFound } from './first-found';
import type { RatingProvider } from './types';

const ALLOCINE_BASE = 'https://www.allocine.fr';

interface AllocineRatings {
  presse?: { value: number; count?: number };
  spectateurs?: { value: number; count?: number };
  url: string;
}

export function parseAllocineHtml(html: string, pageUrl: string): AllocineRatings | null {
  const result: AllocineRatings = { url: pageUrl };

  // Pattern: rating-item-content → "Presse" or "Spectateurs" label → stareval-note with score
  const ratingBlocks = html.match(/rating-item[\s\S]*?(?=rating-item|$)/gi);
  if (!ratingBlocks) return null;

  // Cards of other films further down use the same markup. The page's own
  // ratings come first, as Presse, Spectateurs, then the user's friends.
  const seen = new Set<string>();
  for (const block of ratingBlocks) {
    if (block.includes('js-user-friends-rating')) break;
    const noteMatch = block.match(/stareval-note[^>]*>([^<]+)/);
    if (!noteMatch) continue;
    const label = block.match(/(Presse|Spectateur)s?\s/i)?.[1]?.toLowerCase();
    if (!label) continue;
    if (seen.has(label) || (label === 'presse' && seen.has('spectateur'))) break;
    seen.add(label);

    const rawScore = noteMatch[1]!.trim();
    if (rawScore === '--' || rawScore === '') continue;
    const value = parseFloat(rawScore.replace(',', '.'));
    if (Number.isNaN(value)) continue;

    const countMatch = block.match(/stareval-review[^>]*>\s*(\d[\d\s]*)\s*(?:notes|critiques)/i);
    const count = countMatch ? parseInt(countMatch[1]!.replace(/\s/g, ''), 10) : undefined;

    if (label === 'presse') {
      result.presse = { value, count };
    } else {
      result.spectateurs = { value, count };
    }
  }

  if (!result.presse && !result.spectateurs) return null;
  return result;
}

export interface AutocompleteResult {
  entity_type: string;
  entity_id: string;
  label: string;
  original_label?: string;
  data?: { year?: string };
}

function autocompleteYear(r: AutocompleteResult): number | undefined {
  return r.data?.year ? parseInt(r.data.year, 10) : undefined;
}

export function pickBestAutocompleteMatch(
  results: AutocompleteResult[],
  title: string,
  entityFilter: string,
  year?: number,
): AutocompleteResult | null {
  const matches = results.filter(
    (r) => r.entity_type === entityFilter && yearsCompatible(autocompleteYear(r), year),
  );
  if (matches.length === 0) return null;

  const ranked = rankByTitleMatch(matches, title, year, {
    getTitle: (r) => r.label || '',
    getAltTitle: (r) => r.original_label || '',
    getYear: autocompleteYear,
  });

  const best = ranked[0]!;
  if (best.score === 0) return null;

  return best.item;
}

function buildAllocineUrl(entityId: string, mediaType: MediaType): string {
  if (mediaType === 'tv') {
    return `${ALLOCINE_BASE}/series/ficheserie_gen_cserie=${entityId}.html`;
  }
  return `${ALLOCINE_BASE}/film/fichefilm_gen_cfilm=${entityId}.html`;
}

async function searchByAutocomplete(
  title: string,
  mediaType: MediaType,
  year?: number,
): Promise<string | null> {
  const entityFilter = mediaType === 'tv' ? 'series' : 'movie';
  const url = new URL(`${ALLOCINE_BASE}/_/autocomplete/${entityFilter}`);
  url.searchParams.set('q', title);

  const resp = await fetchWithTimeout(url.toString());
  if (!pageExists(resp, 'allocine')) return null;
  const json = await resp.json();
  const results: AutocompleteResult[] = json.results || [];
  dbg(
    'allocine',
    `autocomplete "${title}" → ${results.length} results`,
    results.map((r) => `${r.label} (${r.data?.year}) id:${r.entity_id}`),
  );

  const best = pickBestAutocompleteMatch(results, title, entityFilter, year);
  if (!best) {
    dbg('allocine', 'autocomplete: no match above threshold');
    return null;
  }
  dbg('allocine', `autocomplete picked: "${best.label}" (${best.data?.year}) id:${best.entity_id}`);

  if (!/^\d+$/.test(best.entity_id)) return null;
  return buildAllocineUrl(best.entity_id, mediaType);
}

interface SearchPageEntity {
  id: string;
  title: string;
  year?: number;
}

export function parseSearchPageEntities(
  html: string,
  title: string,
  mediaType: MediaType,
  year?: number,
): string | null {
  const match = html.match(/var jsEntities\s*=\s*({[\s\S]*?});\s*(?:var|<\/script>)/);
  if (!match) return null;

  let entities: Record<string, unknown>;
  try {
    entities = JSON.parse(match[1]!);
  } catch {
    return null;
  }

  const prefix = mediaType === 'tv' ? 'TVSeries:' : 'Movie:';
  const candidates: SearchPageEntity[] = [];
  for (const [key, val] of Object.entries(entities)) {
    let decoded: string;
    try {
      decoded = atob(key);
    } catch {
      continue;
    }
    if (!decoded.startsWith(prefix)) continue;
    const entity = val as { title?: string; releaseDate?: string };
    if (!entity.title) continue;
    const releaseYear = entity.releaseDate?.match(/^(\d{4})/)?.[1];
    const candidateYear = releaseYear ? parseInt(releaseYear, 10) : undefined;
    if (!yearsCompatible(candidateYear, year)) continue;
    candidates.push({
      id: decoded.slice(prefix.length),
      title: entity.title,
      year: candidateYear,
    });
  }

  // Sequels and remakes all contain the title: rank instead of taking the first hit.
  const best = rankByTitleMatch(candidates, title, year, {
    getTitle: (c) => c.title,
    getAltTitle: () => '',
    getYear: (c) => c.year,
  })[0];
  if (!best || best.score === 0) return null;
  dbg(
    'allocine',
    `search page picked: "${best.item.title}" (${best.item.year}) id:${best.item.id}`,
  );
  return best.item.id;
}

async function searchByPage(
  title: string,
  mediaType: MediaType,
  year?: number,
): Promise<string | null> {
  const url = `${ALLOCINE_BASE}/rechercher/?q=${encodeURIComponent(title)}`;
  const resp = await fetchWithTimeout(url);
  if (!pageExists(resp, 'allocine')) return null;

  const html = await resp.text();
  const entityId = parseSearchPageEntities(html, title, mediaType, year);
  if (!entityId) {
    dbg('allocine', 'search page: no match');
    return null;
  }
  return buildAllocineUrl(entityId, mediaType);
}

async function searchAllocine(
  title: string,
  mediaType: MediaType,
  year?: number,
): Promise<string | null> {
  return firstFound([searchByAutocomplete, searchByPage], (search) =>
    search(title, mediaType, year),
  );
}

export const allocineProvider: RatingProvider = {
  id: 'allocine',
  produces: ['allocine-presse', 'allocine-spectateurs'],

  isConfigured(): boolean {
    return true;
  },

  async fetchRatings(resolved: ResolvedTitle): Promise<RatingResult[]> {
    const titlesToTry = resolved.localizedTitle
      ? [resolved.localizedTitle, resolved.title]
      : [resolved.title];

    const pageUrl = await firstFound(titlesToTry, (t) =>
      searchAllocine(t, resolved.mediaType, resolved.year),
    );

    if (!pageUrl) {
      return [
        { status: 'unavailable', source: 'allocine-presse', reasonKey: 'err_not_found' },
        { status: 'unavailable', source: 'allocine-spectateurs', reasonKey: 'err_not_found' },
      ];
    }

    const resp = await fetchWithTimeout(pageUrl);
    if (!resp.ok) {
      return [
        { status: 'unavailable', source: 'allocine-presse', reasonKey: 'err_network' },
        { status: 'unavailable', source: 'allocine-spectateurs', reasonKey: 'err_network' },
      ];
    }

    const html = await resp.text();
    const ratings = parseAllocineHtml(html, pageUrl);

    const results: RatingResult[] = [];

    if (ratings?.presse) {
      results.push({
        status: 'ok',
        rating: {
          source: 'allocine-presse',
          value: ratings.presse.value,
          scale: 5,
          count: ratings.presse.count,
          url: ratings.url,
        },
      });
    } else {
      results.push({
        status: 'unavailable',
        source: 'allocine-presse',
        reasonKey: 'err_not_found',
      });
    }

    if (ratings?.spectateurs) {
      results.push({
        status: 'ok',
        rating: {
          source: 'allocine-spectateurs',
          value: ratings.spectateurs.value,
          scale: 5,
          count: ratings.spectateurs.count,
          url: ratings.url,
        },
      });
    } else {
      results.push({
        status: 'unavailable',
        source: 'allocine-spectateurs',
        reasonKey: 'err_not_found',
      });
    }

    return results;
  },
};
