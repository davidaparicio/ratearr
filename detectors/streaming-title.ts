// "Watch X", "Regarder X", "Ver X"...: only a call to action when the site's name is there too.
const LEADING_VERB = /^(?:watch|regarder|regardez|ver|guarda|schau)\s+/i;
const TRAILING_VERB = /\s+(?:ansehen|streamen)$/i;
const SEASON_SUFFIX = /\s*[-–—:,]\s*(?:season|saison|staffel|temporada|stagione)\s+\d+$/i;

/**
 * The title in a streaming site's page title, or null when there is none (the
 * bare site name, shown while an SPA is still loading the title).
 *
 * Handles the name as a suffix ("Watch X | Netflix Official Site", "Regarder X
 * | Site officiel de Netflix") and as a prefix ("Prime Video: X").
 * `brand` is a regex source.
 */
export function parseStreamingTitle(raw: string, brand: string): string | null {
  const withoutBrand = raw
    .trim()
    .replace(new RegExp(`^${brand}\\s*(?::\\s*|$|[|–—-].*$)`, 'i'), '')
    .replace(new RegExp(`\\s*[|–—]\\s*[^|–—]*${brand}.*$`, 'i'), '');
  const branded = withoutBrand !== raw.trim();

  // "X | Full episodes | Disney+"
  let title = withoutBrand.split(/\s+\|\s+/)[0]!.trim();
  if (branded) title = title.replace(LEADING_VERB, '').replace(TRAILING_VERB, '');
  else title = title.replace(/^Watch\s+/i, '');
  return title.replace(SEASON_SUFFIX, '').trim() || null;
}

/**
 * Streaming sites are SPAs that keep document.title current, while og:title
 * can stay as first served; so the document title comes first.
 */
export function streamingTitleOf(doc: Document, brand: string): string | null {
  const og = doc.querySelector<HTMLMetaElement>('meta[property="og:title"]')?.content;
  return (
    parseStreamingTitle(doc.title ?? '', brand) ?? (og ? parseStreamingTitle(og, brand) : null)
  );
}
