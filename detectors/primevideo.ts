import { streamingTitleOf } from './streaming-title';
import type { SiteDetector } from './types';

const PRIME_DETAIL_REGEX = /\/detail\//;

export const primeVideoDetector: SiteDetector = {
  hosts: ['www.primevideo.com'],

  matches(url: URL): boolean {
    return PRIME_DETAIL_REGEX.test(url.pathname);
  },

  extract(doc: Document, _url: URL) {
    const title = streamingTitleOf(doc, '(?:Amazon )?Prime Video');
    if (!title) return null;

    return {
      title,
      ids: {},
      sourceSite: 'www.primevideo.com',
    };
  },
};
