import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

import { refreshGitRanks } from '../scripts/lib/gitranks.mjs';

const config = JSON.parse(await readFile(new URL('../config/profile.json', import.meta.url)));
const now = new Date('2026-12-13T00:42:00Z');
const world = 'https://gitranks.com/by/stars/1';
const profile = '[![avatar](https://example.org/avatar)rohitg00](https://gitranks.com/profile/rohitg00)';

function board(url) {
  const source = url.replace('https://r.jina.ai/http:', 'https:');
  const country = decodeURIComponent(source.split('/country/')[1]?.split('/')[0] ?? '');
  const rank = source === world ? 62 : country === 'United Kingdom' ? 2 : null;
  const lines = [
    `Title: ${country ? country + ' ' : ''}Stars Ranking`,
    `URL Source: ${source.replace('https:', 'http:')}`,
    `Final URL: ${source}`,
    'Markdown Content:',
    '| Rank | Login | Location | Stars |',
    '| --- | --- | --- | --- |',
  ];
  for (let i = 1; i <= 100; i++) {
    if (i === rank) lines.push(`| ${i}↑1 | ${profile} | UK | 134,630 |`);
    else lines.push(`| ${i} | other | city | district | ${rank && i === 69 ? '' : 135200 - i} |`);
  }
  return lines.join('\n');
}

const run = (change = value => value, stars = 135155) =>
  refreshGitRanks(config, stars, null, now, async url => new Response(change(board(url))));

test('actual account rows and comparisons use independent sources and scores', async () => {
  const requests = [];
  const data = await refreshGitRanks(config, 135155, null, now, async (url, options) => {
    requests.push([url, options.headers['X-No-Cache']]);
    return new Response(board(url));
  });
  assert.equal(requests.length, 5);
  assert.equal(new Set(requests.map(([url]) => url)).size, 5);
  assert.ok(requests.every(([url, fresh]) => url.startsWith('https://r.jina.ai/http://gitranks.com/') && fresh === 'true'));
  assert.deepEqual(data.world, { source: world, stars: 134630, position: 62, status: 'fresh', measuredAt: now.toISOString() });
  assert.equal(data.uk.position, 2);
  assert.equal(data.uk.stars, 134630);
  assert.deepEqual(Object.keys(data.comparisons).sort(), ['china', 'india', 'usa']);
  assert.equal(data.comparisons.usa.stars, 135155);
  assert.equal(data.comparisons.usa.position, 45);
  assert.equal((await run(text => text.replace('135101', '136000'))).comparisons.china.position, 46);
});

test('a published rank requires the right page, table, exact account, unique row and valid score', async () => {
  for (const change of [
    text => text.replace('Title: Stars', 'Title: Followers'),
    text => text.replace('Final URL: ' + world, 'Final URL: https://example.org'),
    text => text.replace('URL Source: http:', 'URL Source: other:'),
    text => text.replace('| Stars |', '| Followers |'),
    text => text.replace('rohitg00]', 'other-rohitg00]'),
    text => text.replace('/profile/rohitg00)', '/profile/other)'),
    text => text.replace('other |', profile + ' |'),
    text => text.replace('134,630', '134K'),
    text => text.replace('62↑1', '61↓2'),
  ]) assert.equal((await run(change)).world, null);
});

test('comparisons require 100 contiguous ranks with valid counts and a score boundary', async () => {
  for (const change of [
    text => text.replace('| 100 |', 'end'),
    text => text.replace('| 31 |', '| 30 |'),
    text => text.replace('135121', '135,12'),
    text => text.replace('135121', ''),
  ]) assert.equal((await run(change)).comparisons.india, null);
  assert.equal((await run(undefined, 0)).comparisons.india, null);
  assert.equal((await run(undefined, NaN)).comparisons.china, null);
  assert.equal((await run(undefined, 200000)).comparisons.usa.position, 1);
});

test('a failure retains only that board’s verified score and date, never another board’s data', async () => {
  const previous = await run();
  const later = new Date('2026-12-14T00:42:00Z');
  const result = await refreshGitRanks(config, 140000, previous, later, async url => {
    if (url.includes('United%20Kingdom')) throw new Error('Offline');
    if (url.includes('India')) return new Response('', { status: 503 });
    return new Response(board(url));
  });
  assert.deepEqual(result.uk, { ...previous.uk, status: 'cached' });
  assert.deepEqual(result.comparisons.india, { ...previous.comparisons.india, status: 'cached' });
  assert.equal(result.world.measuredAt, later.toISOString());
  assert.equal(result.comparisons.china.stars, 140000);
  assert.equal(previous.uk.status, 'fresh');
  const invalid = { ...previous, uk: previous.world, world: { ...previous.world, measuredAt: 'invalid' } };
  const unavailable = await refreshGitRanks(config, 140000, invalid, later, async () => new Response('Unavailable'));
  assert.equal(unavailable.uk, null);
  assert.equal(unavailable.world, null);
});
