import { describe, expect, it } from 'vitest';
import type { ConfigEnv, UserManifest } from 'wxt';
import config from '../wxt.config';

async function manifestFor(browser: string): Promise<UserManifest> {
  if (typeof config.manifest !== 'function') throw new Error('expected a manifest function');
  const env: ConfigEnv = {
    browser,
    command: 'build',
    manifestVersion: browser === 'firefox' ? 2 : 3,
    mode: 'production',
  };
  return config.manifest(env);
}

describe('manifest', () => {
  it('declares that page titles are sent to the rating sources', async () => {
    const gecko = (await manifestFor('firefox')).browser_specific_settings?.gecko;
    expect(gecko?.data_collection_permissions).toEqual({ required: ['websiteContent'] });
  });

  it('requires a Firefox version that supports the data collection declaration', async () => {
    const gecko = (await manifestFor('firefox')).browser_specific_settings?.gecko;
    // Built-in data consent starts with Firefox 140 on desktop.
    expect(Number.parseInt(gecko?.strict_min_version ?? '0', 10)).toBeGreaterThanOrEqual(140);
  });

  it('has no Firefox settings in the Chrome manifest', async () => {
    expect((await manifestFor('chrome')).browser_specific_settings).toBeUndefined();
  });
});
