import { expect, readRows, report, type SourceRow, test } from './extension';

/** OMDb answered, but has no Rotten Tomatoes score (as opposed to a failed request or a bad key). */
const NOT_PROVIDED = /^(Not provided by OMDb|Not found)$/;

function expectScore(row: SourceRow | undefined, min: number, max: number) {
  const shown = `popup shows "${row?.text}"`;
  expect(row?.value, shown).toBeDefined();
  expect(row!.value, shown).toBeGreaterThanOrEqual(min);
  expect(row!.value, shown).toBeLessThanOrEqual(max);
}

test('rates a film found by its IMDb id', async ({ context, extension }) => {
  // IMDb turns automated browsers away, so the page is ours; TMDB and OMDb are real.
  const url = 'https://www.imdb.com/title/tt1375666/';
  await context.route(url, (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: '<title>Inception (2010) - IMDb</title><meta property="og:title" content="Inception (2010) - IMDb">',
    }),
  );
  const page = await context.newPage();
  await page.goto(url);

  const popup = await extension.openPopup(page);
  const rows = await readRows(popup);
  await report('Inception (tt1375666)', rows);

  await expect(popup.locator('h1')).toHaveText('Inception');
  await expect(popup.locator('.year')).toHaveText('2010');
  // Wide ranges: scores drift, but a wrong film or a misread scale falls outside.
  expectScore(rows.TMDB, 7, 9.5);
  expectScore(rows.IMDb, 8, 9.5);
  expectScore(rows.Metacritic, 60, 90);
  // OMDb may have stopped sending this one, so its absence isn't a Ratearr bug.
  // The report above says which it was.
  const rottenTomatoes = rows['Rotten Tomatoes']!;
  if (rottenTomatoes.value != null) expectScore(rottenTomatoes, 75, 100);
  else expect(rottenTomatoes.text).toMatch(NOT_PROVIDED);
});

test('rates a series found by its title on a live Wikipedia page', async ({
  context,
  extension,
}) => {
  const page = await context.newPage();
  await page.goto('https://en.wikipedia.org/wiki/Breaking_Bad');

  const popup = await extension.openPopup(page);
  const rows = await readRows(popup);
  await report('Breaking Bad (from Wikipedia)', rows);

  await expect(popup.locator('h1')).toHaveText('Breaking Bad');
  await expect(popup.locator('.year')).toHaveText('2008');
  expectScore(rows.TMDB, 7.5, 10);
  expectScore(rows.IMDb, 8.5, 10);
});
