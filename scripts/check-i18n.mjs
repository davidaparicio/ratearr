import { readdirSync, readFileSync } from 'node:fs';

const LOCALES_DIR = 'public/_locales';
const REFERENCE = 'en';

const keysOf = (locale) =>
  new Set(Object.keys(JSON.parse(readFileSync(`${LOCALES_DIR}/${locale}/messages.json`, 'utf-8'))));

const locales = readdirSync(LOCALES_DIR);
const referenceKeys = keysOf(REFERENCE);

let ok = true;

for (const locale of locales) {
  const keys = keysOf(locale);
  for (const key of [...referenceKeys].filter((k) => !keys.has(k))) {
    console.error(`Missing in ${locale}: ${key}`);
    ok = false;
  }
  for (const key of [...keys].filter((k) => !referenceKeys.has(k))) {
    console.error(`Missing in ${REFERENCE}: ${key} (found in ${locale})`);
    ok = false;
  }
}

if (ok) {
  console.log(`i18n parity OK: ${referenceKeys.size} keys in ${locales.join(', ')}`);
} else {
  process.exit(1);
}
