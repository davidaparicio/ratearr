import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import contentScript from '../entrypoints/detect.content';

/** A page on an SPA whose URL and title are changed by the test. */
const page = { href: '', title: '' };
let sent: string[];

function start(href: string, title: string) {
  Object.assign(page, { href, title });
  (contentScript.main as () => void)();
}

beforeEach(() => {
  vi.useFakeTimers();
  sent = [];
  vi.stubGlobal('location', {
    get href() {
      return page.href;
    },
  });
  vi.stubGlobal('document', {
    get title() {
      return page.title;
    },
    documentElement: {},
    querySelector: () => null,
  });
  vi.stubGlobal('window', { addEventListener: () => {} });
  vi.stubGlobal(
    'MutationObserver',
    class {
      observe() {}
    },
  );
  vi.spyOn(browser.runtime, 'sendMessage').mockImplementation(async (msg: any) => {
    sent.push(msg.kind === 'title-detected' ? msg.query.title : msg.kind);
  });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('in-app navigation', () => {
  const A = 'https://www.netflix.com/title/1';
  const B = 'https://www.netflix.com/title/2';

  it("waits for the new page's title instead of sending the previous one", async () => {
    start(A, 'Watch Dark | Netflix');
    page.href = B;
    await vi.advanceTimersByTimeAsync(2000);
    expect(sent).toEqual(['Dark']);

    page.title = 'Watch Elite | Netflix';
    await vi.advanceTimersByTimeAsync(1000);
    expect(sent).toEqual(['Dark', 'Elite']);
  });

  it('corrects itself when the title arrives after the wait', async () => {
    start(A, 'Watch Dark | Netflix');
    page.href = B;
    await vi.advanceTimersByTimeAsync(6000);
    page.title = 'Watch Elite | Netflix';
    await vi.advanceTimersByTimeAsync(1500);
    expect(sent.at(-1)).toBe('Elite');
  });

  it('waits past the bare site name on first load', async () => {
    start(A, 'Netflix');
    await vi.advanceTimersByTimeAsync(5000);
    expect(sent).toEqual([]);
    page.title = 'Watch Dark | Netflix';
    await vi.advanceTimersByTimeAsync(1500);
    expect(sent).toEqual(['Dark']);
  });

  it('does not wait when only the query string changed', async () => {
    start(A, 'Watch Dark | Netflix');
    page.href = `${A}?trackId=1`;
    await vi.advanceTimersByTimeAsync(1400);
    expect(sent).toEqual(['Dark', 'Dark']);
  });
});
