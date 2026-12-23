export type MediaType = 'movie' | 'tv';

export type SourceId =
  | 'tmdb'
  | 'imdb'
  | 'rottentomatoes'
  | 'metacritic'
  | 'allocine-presse'
  | 'allocine-spectateurs'
  | 'senscritique'
  | 'letterboxd'
  | 'telerama'
  | 'telerama-abonnes';

export type ProviderId = 'tmdb' | 'omdb' | 'allocine' | 'senscritique' | 'letterboxd' | 'telerama';

export interface RatingSourceMeta {
  id: SourceId;
  labelKey: string;
  scale: number;
  providerId: ProviderId;
}

export interface Rating {
  source: SourceId;
  value: number;
  scale: number;
  count?: number;
  url?: string;
}

export type RatingResult =
  | { status: 'ok'; rating: Rating }
  | {
      status: 'unavailable';
      source: SourceId;
      reasonKey: string;
      /** Where to look the rating up by hand. */
      url?: string;
    };

export interface TitleQuery {
  title: string;
  originalTitle?: string;
  year?: number;
  mediaType?: MediaType;
  ids: { imdb?: string; tmdb?: number };
  sourceSite: string;
}

export interface ResolvedTitle {
  tmdbId: number;
  imdbId?: string;
  /** The IMDb id couldn't be fetched, as opposed to the title not having one. */
  imdbIdFailed?: boolean;
  mediaType: MediaType;
  title: string;
  /** Original-language title, when it differs from `title` (tried as a fallback search). */
  localizedTitle?: string;
  year?: number;
  posterPath?: string;
}

export interface TitleCandidate {
  tmdbId: number;
  mediaType: MediaType;
  title: string;
  originalTitle?: string;
  year?: number;
  posterPath?: string;
}

export interface RatingsPanelData {
  resolved: ResolvedTitle;
  results: RatingResult[];
  aggregate?: { value: number; scale: 10; sourcesUsed: number };
  watchProviders?: WatchProviderData;
  alternatives?: TitleCandidate[];
  /** Stable, ordered list including the resolved title, for navigating between suggestions. */
  candidates?: TitleCandidate[];
  fetchedAt: number;
  fromCache: boolean;
}

export interface WatchProvider {
  provider_id: number;
  provider_name: string;
  logo_path: string;
}

export interface WatchProviderData {
  link: string;
  flatrate?: WatchProvider[];
  rent?: WatchProvider[];
  buy?: WatchProvider[];
  country: string;
}

export interface CacheEntry {
  v: 1;
  fetchedAt: number;
  data: RatingsPanelData;
}
