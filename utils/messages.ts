import type { MediaType, RatingsPanelData, TitleQuery } from './types';

export type PanelState =
  | 'idle'
  | 'loading'
  | 'ready'
  | 'no-title'
  | 'error'
  | 'not-found'
  | 'no-key';

export type Msg =
  | { kind: 'title-detected'; query: TitleQuery }
  | { kind: 'title-cleared' }
  | { kind: 'get-panel-data'; tabId: number }
  | { kind: 'refresh'; tabId: number }
  | { kind: 'select-alternative'; tabId: number; tmdbId: number; mediaType: MediaType }
  | { kind: 'panel-data'; data: RatingsPanelData | null; state: PanelState };

export function sendToBackground(msg: Msg): Promise<Msg> {
  return browser.runtime.sendMessage(msg);
}
