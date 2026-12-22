import { streamingTitleOf } from './streaming-title';
import type { SiteDetector } from './types';

const NETFLIX_TITLE_REGEX = /\/title\/(\d+)/;

export const netflixDetector: SiteDetector = {
  hosts: ['www.netflix.com'],

  matches(url: URL): boolean {
    return NETFLIX_TITLE_REGEX.test(url.pathname);
  },

  extract(doc: Document, _url: URL) {
    const title = streamingTitleOf(doc, 'Netflix');
    if (!title) return null;

    return {
      title,
      ids: {},
      sourceSite: 'www.netflix.com',
    };
  },
};
