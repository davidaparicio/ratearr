import { parseHTML } from 'linkedom';
import { describe, expect, it } from 'vitest';
import { disneyPlusDetector } from '../detectors/disneyplus';
import { netflixDetector } from '../detectors/netflix';
import { primeVideoDetector } from '../detectors/primevideo';
import { getDetector } from '../detectors/registry';

describe('netflixDetector', () => {
  it('matches /title/ URLs', () => {
    expect(netflixDetector.matches(new URL('https://www.netflix.com/title/70131314'))).toBe(true);
  });

  it('does not match browse URLs', () => {
    expect(netflixDetector.matches(new URL('https://www.netflix.com/browse'))).toBe(false);
  });

  it('does not match search URLs', () => {
    expect(netflixDetector.matches(new URL('https://www.netflix.com/search?q=test'))).toBe(false);
  });

  it('is found by registry', () => {
    expect(getDetector('www.netflix.com')).toBe(netflixDetector);
  });
});

describe('disneyPlusDetector — entity URLs', () => {
  it('matches /browse/entity- title URLs', () => {
    expect(
      disneyPlusDetector.matches(
        new URL('https://www.disneyplus.com/browse/entity-7df81cf5-6be5-4e05-9ff6-da33baf0b94d'),
      ),
    ).toBe(true);
  });

  it('does not match other browse pages', () => {
    expect(disneyPlusDetector.matches(new URL('https://www.disneyplus.com/browse/movies'))).toBe(
      false,
    );
  });
});

describe('primeVideoDetector', () => {
  it('matches /detail/ URLs', () => {
    expect(
      primeVideoDetector.matches(new URL('https://www.primevideo.com/detail/Inception/B00AQNLHEG')),
    ).toBe(true);
  });

  it('does not match home URL', () => {
    expect(primeVideoDetector.matches(new URL('https://www.primevideo.com/'))).toBe(false);
  });

  it('is found by registry', () => {
    expect(getDetector('www.primevideo.com')).toBe(primeVideoDetector);
  });
});

describe('disneyPlusDetector', () => {
  it('matches /movies/ URLs', () => {
    expect(
      disneyPlusDetector.matches(new URL('https://www.disneyplus.com/movies/frozen/abc123')),
    ).toBe(true);
  });

  it('matches /series/ URLs', () => {
    expect(
      disneyPlusDetector.matches(
        new URL('https://www.disneyplus.com/series/the-mandalorian/xyz789'),
      ),
    ).toBe(true);
  });

  it('does not match home URL', () => {
    expect(disneyPlusDetector.matches(new URL('https://www.disneyplus.com/'))).toBe(false);
  });

  it('does not match browse URLs', () => {
    expect(disneyPlusDetector.matches(new URL('https://www.disneyplus.com/browse'))).toBe(false);
  });

  it('is found by registry', () => {
    expect(getDetector('www.disneyplus.com')).toBe(disneyPlusDetector);
  });
});

describe('streaming page titles', () => {
  const titleOn = (url: string, title: string, og?: string) => {
    const meta = og ? `<meta property="og:title" content="${og}">` : '';
    const { document } = parseHTML(`<html><head><title>${title}</title>${meta}</head></html>`);
    const u = new URL(url);
    return getDetector(u.hostname)!.extract(document as unknown as Document, u)?.title;
  };
  const netflix = 'https://www.netflix.com/title/1';
  const prime = 'https://www.primevideo.com/detail/X';
  const disney = 'https://www.disneyplus.com/browse/entity-ab12';

  it.each([
    [netflix, 'Watch Inception | Netflix', 'Inception'],
    [netflix, 'Watch Inception | Netflix Official Site', 'Inception'],
    [netflix, 'Regarder Stranger Things | Site officiel de Netflix', 'Stranger Things'],
    [netflix, 'Dark ansehen | Offizielle Netflix-Website', 'Dark'],
    [netflix, 'Ver Elite | Sitio oficial de Netflix', 'Elite'],
    [netflix, 'Watch Mission: Impossible – Fallout | Netflix', 'Mission: Impossible – Fallout'],
    [prime, 'Prime Video: Inception', 'Inception'],
    [prime, 'Prime Video: The Boys - Season 4', 'The Boys'],
    [prime, 'Watch The Boys – Season 1 | Prime Video', 'The Boys'],
    [disney, 'Watch Loki | Full episodes | Disney+', 'Loki'],
    [disney, 'Frozen | Disney+', 'Frozen'],
    [netflix, 'Verónica', 'Verónica'],
  ])('%s "%s" → %s', (url, title, expected) => {
    expect(titleOn(url, title)).toBe(expected);
  });

  it.each([
    [netflix, 'Netflix'],
    [netflix, 'Netflix - Watch TV Shows Online'],
    [prime, 'Prime Video'],
    [disney, 'Disney+'],
    [disney, 'Disney+ | Movies and Shows'],
  ])('%s "%s" is not a title', (url, title) => {
    expect(titleOn(url, title)).toBeUndefined();
  });

  it('prefers the document title over a possibly outdated og:title', () => {
    expect(titleOn(netflix, 'Watch Dark | Netflix', 'Watch Elite | Netflix')).toBe('Dark');
    expect(titleOn(netflix, 'Netflix', 'Watch Elite | Netflix')).toBe('Elite');
  });
});
