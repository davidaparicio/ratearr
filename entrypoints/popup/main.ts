import { applyI18n, t } from '../../utils/i18n';
import type { Msg, PanelState } from '../../utils/messages';
import { applyTheme } from '../../utils/theme';
import type {
  RatingResult,
  RatingsPanelData,
  SourceId,
  WatchProviderData,
} from '../../utils/types';
import { httpsUrl } from '../../utils/url';

const TMDB_IMG_BASE = 'https://image.tmdb.org/t/p/w92';
const TMDB_LOGO_BASE = 'https://image.tmdb.org/t/p/w45';

let pollTimer: ReturnType<typeof setTimeout> | null = null;

const SOURCE_LABELS: Record<string, string> = {
  tmdb: 'source_tmdb',
  imdb: 'source_imdb',
  rottentomatoes: 'source_rottentomatoes',
  metacritic: 'source_metacritic',
  'allocine-presse': 'source_allocine_presse',
  'allocine-spectateurs': 'source_allocine_spectateurs',
  senscritique: 'source_senscritique',
  letterboxd: 'source_letterboxd',
  telerama: 'source_telerama',
  'telerama-abonnes': 'source_telerama_abonnes',
};

/** The service whose API key a source needs, which isn't always the source itself. */
const KEY_SERVICES: Partial<Record<SourceId, string>> = {
  tmdb: 'TMDB',
  imdb: 'OMDb',
  rottentomatoes: 'OMDb',
  metacritic: 'OMDb',
};

async function init() {
  const app = document.getElementById('app')!;

  const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id) {
    renderNoTitle(app);
    return;
  }

  renderLoading(app);

  const response = (await browser.runtime.sendMessage({
    kind: 'get-panel-data',
    tabId: tab.id,
  } as Msg)) as Msg;

  if (response?.kind === 'panel-data') {
    render(app, response.state, response.data, tab.id);
  } else {
    renderNoTitle(app);
  }
}

let pollCount = 0;
// Worst case is ~20s: resolution (two sequential 6s-capped requests) then the
// providers (8s cap); stop polling only after that.
const MAX_POLL = 25;

function render(app: HTMLElement, state: PanelState, data: RatingsPanelData | null, tabId: number) {
  if (state === 'loading') {
    if (pollCount >= MAX_POLL) {
      renderError(app, tabId);
      return;
    }
    pollCount++;
    renderLoading(app);
    clearTimeout(pollTimer!);
    pollTimer = setTimeout(() => init(), 1000);
    return;
  }
  pollCount = 0;
  if (state === 'error') {
    renderError(app, tabId);
    return;
  }
  if (state === 'no-key') {
    renderNoKey(app);
    return;
  }
  if (state === 'not-found') {
    renderNotFound(app);
    return;
  }
  if (state === 'no-title' || state === 'idle' || !data) {
    renderNoTitle(app);
    return;
  }
  renderPanel(app, data, tabId);
}

function renderNoTitle(app: HTMLElement) {
  app.innerHTML = '';
  const h = document.createElement('h1');
  h.textContent = 'Ratearr';
  app.appendChild(h);
  const p = document.createElement('p');
  p.id = 'status';
  p.textContent = t('popup_noTitle');
  app.appendChild(p);
}

function renderLoading(app: HTMLElement) {
  app.innerHTML = '';
  const h = document.createElement('h1');
  h.textContent = 'Ratearr';
  app.appendChild(h);
  const p = document.createElement('p');
  p.id = 'status';
  p.textContent = t('popup_loading');
  app.appendChild(p);
}

function renderError(app: HTMLElement, tabId: number) {
  renderProblem(app, t('popup_error'));
  const actions = document.createElement('div');
  actions.className = 'actions';
  actions.appendChild(createRefreshButton(app, tabId));
  app.appendChild(actions);
}

function renderNoKey(app: HTMLElement) {
  renderProblem(app, t('popup_noTmdbKey'));
}

function renderProblem(app: HTMLElement, message: string) {
  app.innerHTML = '';
  const h = document.createElement('h1');
  h.textContent = 'Ratearr';
  app.appendChild(h);
  const p = document.createElement('p');
  p.id = 'status';
  p.className = 'error';
  p.textContent = message;
  app.appendChild(p);
  const link = document.createElement('a');
  link.href = '#';
  link.className = 'options-link';
  link.textContent = t('popup_openSettings');
  link.addEventListener('click', (e) => {
    e.preventDefault();
    browser.runtime.openOptionsPage();
  });
  app.appendChild(link);
}

function renderNotFound(app: HTMLElement) {
  app.innerHTML = '';
  const h = document.createElement('h1');
  h.textContent = 'Ratearr';
  app.appendChild(h);
  const p = document.createElement('p');
  p.id = 'status';
  p.textContent = t('popup_notFound');
  app.appendChild(p);
}

function renderPanel(app: HTMLElement, data: RatingsPanelData, tabId: number) {
  app.innerHTML = '';
  if (data.results.length > 8) {
    document.body.style.maxHeight = '950px';
  }
  app.appendChild(renderHeader(data));
  const agg = renderAggregate(data);
  if (agg) app.appendChild(agg);
  app.appendChild(renderRatingsList(data));
  const comparison = renderCriticsVsAudience(data);
  if (comparison) app.appendChild(comparison);
  const insight = renderInsight(data);
  if (insight) app.appendChild(insight);
  const watch = renderWatchProviders(data.watchProviders);
  if (watch) app.appendChild(watch);
  const alts = renderAlternatives(data, tabId, app);
  if (alts) app.appendChild(alts);
  app.appendChild(renderActions(data, tabId, app));
}

function renderHeader(data: RatingsPanelData): HTMLElement {
  const header = document.createElement('div');
  header.className = 'panel-header';

  if (data.resolved.posterPath) {
    const img = document.createElement('img');
    img.src = `${TMDB_IMG_BASE}${data.resolved.posterPath}`;
    img.alt = data.resolved.title;
    img.className = 'poster';
    img.width = 46;
    img.height = 69;
    header.appendChild(img);
  }

  const titleBlock = document.createElement('div');
  titleBlock.className = 'title-block';
  const titleEl = document.createElement('h1');
  titleEl.textContent = data.resolved.title;
  titleBlock.appendChild(titleEl);
  if (data.resolved.year) {
    const yearEl = document.createElement('span');
    yearEl.className = 'year';
    yearEl.textContent = String(data.resolved.year);
    titleBlock.appendChild(yearEl);
  }
  header.appendChild(titleBlock);
  return header;
}

function renderAggregate(data: RatingsPanelData): HTMLElement | null {
  if (!data.aggregate) return null;
  const aggRow = document.createElement('div');
  aggRow.className = 'aggregate';
  const scoreEl = document.createElement('span');
  scoreEl.className = 'agg-score';
  scoreEl.textContent = data.aggregate.value.toFixed(1);
  aggRow.appendChild(scoreEl);
  const metaEl = document.createElement('span');
  metaEl.className = 'agg-meta';
  metaEl.textContent = ` / 10 · ${t('popup_sources', String(data.aggregate.sourcesUsed))}`;
  aggRow.appendChild(metaEl);
  return aggRow;
}

function renderRatingsList(data: RatingsPanelData): HTMLElement {
  const list = document.createElement('div');
  list.className = 'ratings-list';
  for (const result of data.results) {
    list.appendChild(
      result.status === 'ok' ? renderOkRatingRow(result) : renderUnavailableRatingRow(result),
    );
  }
  return list;
}

function renderOkRatingRow(result: Extract<RatingResult, { status: 'ok' }>): HTMLElement {
  const row = document.createElement('div');
  row.className = 'rating-row';

  const label = document.createElement('span');
  label.className = 'source-label';
  label.textContent = t(SOURCE_LABELS[result.rating.source] || result.rating.source);
  row.appendChild(label);

  const value = document.createElement('span');
  value.className = 'rating-value';
  value.textContent = `${result.rating.value} / ${result.rating.scale}`;
  row.appendChild(value);

  if (result.rating.count != null) {
    const count = document.createElement('span');
    count.className = 'rating-count';
    count.textContent = `(${formatCount(result.rating.count)})`;
    row.appendChild(count);
  }

  const link = createSourceLink(result.rating.source, result.rating.url);
  if (link) row.appendChild(link);

  return row;
}

function createSourceLink(source: SourceId, url: string | undefined): HTMLElement | null {
  const safeUrl = url && httpsUrl(url);
  if (!safeUrl) return null;
  const link = document.createElement('a');
  link.href = safeUrl;
  link.target = '_blank';
  link.rel = 'noopener';
  link.className = 'source-link';
  link.textContent = '↗';
  link.setAttribute('aria-label', t('popup_openOn', t(SOURCE_LABELS[source] || source)));
  link.title = link.getAttribute('aria-label')!;
  return link;
}

function renderUnavailableRatingRow(
  result: Extract<RatingResult, { status: 'unavailable' }>,
): HTMLElement {
  const row = document.createElement('div');
  row.className = 'rating-row unavailable';

  const label = document.createElement('span');
  label.className = 'source-label';
  label.textContent = t(SOURCE_LABELS[result.source] || result.source);
  row.appendChild(label);

  const reason = document.createElement('span');
  reason.className = 'rating-reason';
  reason.textContent =
    result.reasonKey === 'err_no_key'
      ? t('err_no_key', KEY_SERVICES[result.source] ?? '')
      : t(result.reasonKey);
  row.appendChild(reason);

  const sourceLink = createSourceLink(result.source, result.url);
  if (sourceLink) row.appendChild(sourceLink);

  if (result.reasonKey === 'err_no_key' || result.reasonKey === 'err_bad_key') {
    const link = document.createElement('a');
    link.href = '#';
    link.className = 'options-link';
    link.textContent = '⚙';
    link.setAttribute('aria-label', t('popup_openSettings'));
    link.title = t('popup_openSettings');
    link.addEventListener('click', (e) => {
      e.preventDefault();
      browser.runtime.openOptionsPage();
    });
    row.appendChild(link);
  }

  return row;
}

const CRITIC_SOURCES: Set<string> = new Set([
  'rottentomatoes',
  'metacritic',
  'allocine-presse',
  'telerama',
]);

const AUDIENCE_SOURCES: Set<string> = new Set([
  'imdb',
  'tmdb',
  'allocine-spectateurs',
  'senscritique',
  'letterboxd',
  'telerama-abonnes',
]);

function renderCriticsVsAudience(data: RatingsPanelData): HTMLElement | null {
  const critics: number[] = [];
  const audience: number[] = [];

  for (const r of data.results) {
    if (r.status !== 'ok') continue;
    const normalized = (r.rating.value / r.rating.scale) * 10;
    if (CRITIC_SOURCES.has(r.rating.source)) critics.push(normalized);
    else if (AUDIENCE_SOURCES.has(r.rating.source)) audience.push(normalized);
  }

  if (critics.length === 0 || audience.length === 0) return null;

  const criticAvg = Math.round((critics.reduce((a, b) => a + b, 0) / critics.length) * 10) / 10;
  const audienceAvg = Math.round((audience.reduce((a, b) => a + b, 0) / audience.length) * 10) / 10;

  const section = document.createElement('div');
  section.className = 'comparison';

  const header = document.createElement('div');
  header.className = 'cmp-header';
  header.textContent = t('popup_criticsVsAudience');
  section.appendChild(header);

  const bar = document.createElement('div');
  bar.className = 'cmp-bar';

  const criticSide = document.createElement('div');
  criticSide.className = 'cmp-side cmp-critics';
  const criticScore = document.createElement('span');
  criticScore.className = 'cmp-score';
  criticScore.textContent = criticAvg.toFixed(1);
  const criticLabel = document.createElement('span');
  criticLabel.className = 'cmp-label';
  criticLabel.textContent = t('popup_critics');
  criticSide.appendChild(criticScore);
  criticSide.appendChild(criticLabel);

  const audienceSide = document.createElement('div');
  audienceSide.className = 'cmp-side cmp-audience';
  const audienceScore = document.createElement('span');
  audienceScore.className = 'cmp-score';
  audienceScore.textContent = audienceAvg.toFixed(1);
  const audienceLabel = document.createElement('span');
  audienceLabel.className = 'cmp-label';
  audienceLabel.textContent = t('popup_audience');
  audienceSide.appendChild(audienceScore);
  audienceSide.appendChild(audienceLabel);

  const gauge = document.createElement('div');
  gauge.className = 'cmp-gauge';
  const criticFill = document.createElement('div');
  criticFill.className = 'cmp-fill cmp-fill-critics';
  criticFill.style.width = `${criticAvg * 10}%`;
  const audienceFill = document.createElement('div');
  audienceFill.className = 'cmp-fill cmp-fill-audience';
  audienceFill.style.width = `${audienceAvg * 10}%`;
  gauge.appendChild(criticFill);
  gauge.appendChild(audienceFill);

  bar.appendChild(criticSide);
  bar.appendChild(gauge);
  bar.appendChild(audienceSide);
  section.appendChild(bar);

  const diff = Math.abs(criticAvg - audienceAvg);
  if (diff >= 1.0) {
    const verdict = document.createElement('div');
    verdict.className = 'cmp-verdict';
    if (audienceAvg > criticAvg) {
      verdict.textContent = t('popup_audienceHigher');
    } else {
      verdict.textContent = t('popup_criticsHigher');
    }
    section.appendChild(verdict);
  }

  return section;
}

function renderInsight(data: RatingsPanelData): HTMLElement | null {
  const presse = data.results.find(
    (r) => r.status === 'ok' && r.rating.source === 'allocine-presse',
  );
  const spectateurs = data.results.find(
    (r) => r.status === 'ok' && r.rating.source === 'allocine-spectateurs',
  );
  if (
    presse?.status === 'ok' &&
    spectateurs?.status === 'ok' &&
    spectateurs.rating.value > presse.rating.value
  ) {
    const el = document.createElement('div');
    el.className = 'insight';
    el.textContent = `★ ${t('popup_audienceFavorite')}`;
    return el;
  }
  return null;
}

function renderWatchProviders(wp: WatchProviderData | undefined): HTMLElement | null {
  if (!wp) return null;

  const section = document.createElement('div');
  section.className = 'watch-providers';

  const header = document.createElement('div');
  header.className = 'wp-header';
  const headerText = document.createElement('span');
  headerText.textContent = t('popup_whereToWatch');
  header.appendChild(headerText);

  const allUrl = wp.link && httpsUrl(wp.link);
  if (allUrl) {
    const allLink = document.createElement('a');
    allLink.href = allUrl;
    allLink.target = '_blank';
    allLink.rel = 'noopener';
    allLink.className = 'wp-all-link';
    allLink.textContent = t('popup_seeAll');
    header.appendChild(allLink);
  }
  section.appendChild(header);

  if (wp.flatrate?.length) {
    section.appendChild(renderProviderRow(t('popup_wp_stream'), wp.flatrate));
  }
  if (wp.rent?.length) {
    section.appendChild(renderProviderRow(t('popup_wp_rent'), wp.rent));
  }
  if (wp.buy?.length) {
    section.appendChild(renderProviderRow(t('popup_wp_buy'), wp.buy));
  }

  const attribution = document.createElement('div');
  attribution.className = 'wp-attribution';
  attribution.textContent = t('popup_wp_justwatch');
  section.appendChild(attribution);

  return section;
}

function renderProviderRow(
  label: string,
  providers: { provider_name: string; logo_path: string }[],
): HTMLElement {
  const row = document.createElement('div');
  row.className = 'wp-row';

  const labelEl = document.createElement('span');
  labelEl.className = 'wp-label';
  labelEl.textContent = label;
  row.appendChild(labelEl);

  const logos = document.createElement('div');
  logos.className = 'wp-logos';
  for (const p of providers.slice(0, 6)) {
    const img = document.createElement('img');
    img.src = `${TMDB_LOGO_BASE}${p.logo_path}`;
    img.alt = p.provider_name;
    img.title = p.provider_name;
    img.className = 'wp-logo';
    img.width = 24;
    img.height = 24;
    logos.appendChild(img);
  }
  if (providers.length > 6) {
    const more = document.createElement('span');
    more.className = 'wp-more';
    more.textContent = `+${providers.length - 6}`;
    logos.appendChild(more);
  }
  row.appendChild(logos);

  return row;
}

function renderAlternatives(
  data: RatingsPanelData,
  tabId: number,
  app: HTMLElement,
): HTMLElement | null {
  const candidates = data.candidates ?? data.alternatives ?? [];
  if (candidates.length === 0 || (data.candidates && candidates.length < 2)) return null;

  const section = document.createElement('div');
  section.className = 'alternatives';
  const header = document.createElement('div');
  header.className = 'alt-header';
  header.textContent = t('popup_didYouMean');
  section.appendChild(header);

  for (const alt of candidates) {
    const isActive =
      alt.tmdbId === data.resolved.tmdbId && alt.mediaType === data.resolved.mediaType;
    const row = document.createElement('button');
    row.className = isActive ? 'alt-row alt-active' : 'alt-row';
    if (isActive) {
      row.disabled = true;
      row.setAttribute('aria-current', 'true');
    }
    row.addEventListener('click', () => {
      browser.runtime
        .sendMessage({
          kind: 'select-alternative',
          tabId,
          tmdbId: alt.tmdbId,
          mediaType: alt.mediaType,
        } as Msg)
        .catch(() => {});
      renderLoading(app);
      clearTimeout(pollTimer!);
      pollTimer = setTimeout(() => init(), 1500);
    });

    if (alt.posterPath) {
      const thumb = document.createElement('img');
      thumb.src = `${TMDB_IMG_BASE}${alt.posterPath}`;
      thumb.alt = alt.title;
      thumb.className = 'alt-poster';
      thumb.width = 24;
      thumb.height = 36;
      row.appendChild(thumb);
    }

    const info = document.createElement('span');
    info.className = 'alt-info';
    info.textContent = alt.title + (alt.year ? ` (${alt.year})` : '');
    row.appendChild(info);

    section.appendChild(row);
  }

  return section;
}

function createRefreshButton(app: HTMLElement, tabId: number): HTMLElement {
  const refreshBtn = document.createElement('button');
  refreshBtn.textContent = t('popup_refresh');
  refreshBtn.addEventListener('click', () => {
    pollCount = 0;
    browser.runtime.sendMessage({ kind: 'refresh', tabId } as Msg).catch(() => {});
    renderLoading(app);
    clearTimeout(pollTimer!);
    pollTimer = setTimeout(() => init(), 1500);
  });
  return refreshBtn;
}

function renderActions(data: RatingsPanelData, tabId: number, app: HTMLElement): HTMLElement {
  const actions = document.createElement('div');
  actions.className = 'actions';
  actions.appendChild(createRefreshButton(app, tabId));

  const shareBtn = document.createElement('button');
  shareBtn.textContent = t('popup_share');
  shareBtn.addEventListener('click', async () => {
    const text = buildShareText(data);
    await navigator.clipboard.writeText(text);
    shareBtn.textContent = '✓';
    setTimeout(() => {
      shareBtn.textContent = t('popup_share');
    }, 1500);
  });
  actions.appendChild(shareBtn);

  const sendBtn = document.createElement('button');
  sendBtn.textContent = t('popup_send');
  sendBtn.addEventListener('click', async () => {
    const year = data.resolved.year ? ` (${data.resolved.year})` : '';
    const titleWithYear = `${data.resolved.title}${year}`;
    const score = data.aggregate ? `${data.aggregate.value.toFixed(1)}/10` : '';
    const body = t('popup_sendMessage', [titleWithYear, score]);
    try {
      await navigator.share({ text: body });
    } catch {
      const subject = `${titleWithYear} — ${score}`;
      const mailto = `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
      browser.tabs.create({ url: mailto });
    }
  });
  actions.appendChild(sendBtn);

  if (data.fromCache) {
    const cacheNote = document.createElement('span');
    cacheNote.className = 'cache-note';
    const age = Math.round((Date.now() - data.fetchedAt) / 3600000);
    cacheNote.textContent = age > 0 ? t('popup_cachedHoursAgo', String(age)) : t('popup_cached');
    actions.appendChild(cacheNote);
  }

  return actions;
}

function buildShareText(data: RatingsPanelData): string {
  const lines: string[] = [];
  const year = data.resolved.year ? ` (${data.resolved.year})` : '';
  lines.push(`${data.resolved.title}${year}`);
  if (data.aggregate) {
    const sources = t('popup_sources', String(data.aggregate.sourcesUsed));
    lines.push(`${data.aggregate.value.toFixed(1)} / 10 — ${sources}`);
  }
  lines.push('');
  for (const r of data.results) {
    if (r.status !== 'ok') continue;
    const label = t(SOURCE_LABELS[r.rating.source] || r.rating.source);
    lines.push(`${label}: ${r.rating.value} / ${r.rating.scale}`);
  }
  lines.push('');
  lines.push('via Ratearr — https://www.ratearr.com');
  return lines.join('\n');
}

function formatCount(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return String(n);
}

applyI18n(document);
applyTheme();
init();
