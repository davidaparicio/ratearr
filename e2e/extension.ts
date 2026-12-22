import { existsSync } from 'node:fs';
import { appendFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { type BrowserContext, test as base, chromium, expect, type Page } from '@playwright/test';

const EXTENSION_DIR = fileURLToPath(new URL('../.output/chrome-mv3', import.meta.url));

/**
 * The sources covered here: the documented APIs that take a key. The others are
 * read from websites, which an automated job shouldn't keep requesting.
 */
const API_SOURCES = ['tmdb', 'imdb', 'rottentomatoes', 'metacritic'];

function requireKey(name: 'TMDB_API_KEY' | 'OMDB_API_KEY'): string {
  const key = process.env[name]?.trim();
  if (!key) throw new Error(`${name} is not set: the E2E tests call the real services.`);
  return key;
}

export interface SourceRow {
  /** What the popup shows for the source: "8.8 / 10", or why there is no rating. */
  text: string;
  value?: number;
}

class Extension {
  constructor(
    private readonly context: BrowserContext,
    private readonly id: string,
    private readonly options: Page,
  ) {}

  static async start(context: BrowserContext): Promise<Extension> {
    const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker'));
    const id = new URL(worker.url()).host;
    const options = await context.newPage();
    await options.goto(`chrome-extension://${id}/options.html`);
    return new Extension(context, id, options);
  }

  /** Enters the keys on the options page, as a user does, so no build contains them. */
  async configure(keys: { tmdb: string; omdb: string }): Promise<void> {
    await this.options.locator('#tmdb-key').fill(keys.tmdb);
    await this.options.locator('#omdb-key').fill(keys.omdb);
    for (const box of await this.options.locator('input[data-source]').all()) {
      const source = await box.getAttribute('data-source');
      await box.setChecked(API_SOURCES.includes(source!));
    }
    await this.options.locator('.save-btn').click();
    await expect(this.options.locator('.save-msg')).toBeVisible();
  }

  /**
   * Opens the popup for `page`. It gets a background tab of its own, because the
   * popup shows the ratings of whichever tab is active.
   */
  async openPopup(page: Page): Promise<Page> {
    await page.bringToFront();
    await this.waitForDetection();
    const opened = this.context.waitForEvent('page');
    await this.options.evaluate(
      (url) => (globalThis as any).chrome.tabs.create({ url, active: false }),
      `chrome-extension://${this.id}/popup.html`,
    );
    const popup = await opened;
    // Longer than the popup itself waits before it reports an error.
    await expect(popup.locator('.ratings-list, #status.error')).toBeVisible({ timeout: 40_000 });
    const status = popup.locator('#status');
    if (await status.count()) throw new Error(`The popup says: ${await status.innerText()}`);
    return popup;
  }

  /**
   * Waits for the active tab's badge, set once a title is detected: a popup opened
   * earlier would stay on "no title". A failed lookup clears the badge again, so
   * after a while carry on and let the popup tell what happened.
   */
  private async waitForDetection(): Promise<void> {
    const badge = () =>
      this.options.evaluate(async () => {
        const { tabs, action } = (globalThis as any).chrome;
        const [tab] = await tabs.query({ active: true, currentWindow: true });
        return action.getBadgeText({ tabId: tab.id });
      });
    await expect
      .poll(badge, { timeout: 5_000 })
      .not.toBe('')
      .catch(() => {});
  }
}

export async function readRows(popup: Page): Promise<Record<string, SourceRow>> {
  const rows: Record<string, SourceRow> = {};
  for (const row of await popup.locator('.rating-row').all()) {
    const label = await row.locator('.source-label').innerText();
    const text = await row.locator('.rating-value, .rating-reason').innerText();
    const value = text.match(/^([\d.]+) \/ \d+$/)?.[1];
    rows[label] = { text, value: value ? parseFloat(value) : undefined };
  }
  return rows;
}

/** Lists what the services answered, in the log and on the workflow run's page. */
export async function report(title: string, rows: Record<string, SourceRow>): Promise<void> {
  const lines = Object.entries(rows).map(([label, { text }]) => `| ${label} | ${text} |`);
  const table = [`### ${title}`, '', '| Source | Popup shows |', '|---|---|', ...lines].join('\n');
  console.log(table);
  if (process.env.GITHUB_STEP_SUMMARY) {
    await appendFile(process.env.GITHUB_STEP_SUMMARY, `${table}\n\n`);
  }
}

export const test = base.extend<{ context: BrowserContext; extension: Extension }>({
  // biome-ignore lint/correctness/noEmptyPattern: Playwright requires a destructured argument
  context: async ({}, use) => {
    if (!existsSync(EXTENSION_DIR)) throw new Error('Run `npm run build` first.');
    const context = await chromium.launchPersistentContext('', {
      // Extensions don't load in the default headless shell.
      channel: 'chromium',
      locale: 'en-US',
      args: [
        '--lang=en-US',
        `--disable-extensions-except=${EXTENSION_DIR}`,
        `--load-extension=${EXTENSION_DIR}`,
      ],
    });
    await use(context);
    await context.close();
  },
  extension: async ({ context }, use) => {
    const keys = { tmdb: requireKey('TMDB_API_KEY'), omdb: requireKey('OMDB_API_KEY') };
    const extension = await Extension.start(context);
    await extension.configure(keys);
    await use(extension);
  },
});

export { expect };
