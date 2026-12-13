import assert from 'node:assert/strict';
import test from 'node:test';

import { refreshEssays } from '../scripts/lib/essays.mjs';

const base = 'https://rohitghumare.com/blog/';
const essay = (slug, title = slug, date = '2026-12-09') => ({ title, url: base + slug + '/', date });
const item = ({ title, url, date }) =>
  `<item><title>${title}</title><link>${url}</link><pubDate>${date}</pubDate><description>Unused</description></item>`;
const rss = items => async () => new Response(`<rss version="2.0"><channel>\n${items.map(item).join('\n')}\n</channel></rss>`);

test('the public feed returns only three distinct articles ordered by date with stable ties', async () => {
  const entries = [
    essay('older', 'Older', '2026-12-06'),
    essay('first-1', 'A &amp; B&#x27;s &quot;test&quot; &#35;1'),
    essay('second'),
    essay('first-1', 'Duplicate'),
    essay('third', 'Third', '2026-12-08'),
  ];
  const result = await refreshEssays([], async (url, options) => {
    assert.equal(url, 'https://rohitghumare.com/feed.xml');
    assert.equal(options.redirect, 'error');
    assert.ok(options.signal instanceof AbortSignal);
    return rss(entries)();
  });
  assert.deepEqual(result, [essay('first-1', `A & B's "test" #1`), entries[2], entries[4]]);
});

test('rejects off-site and noncanonical links, markup, controls and impossible dates', async () => {
  const entries = [
    ...['https://elsewhere.com/blog/test/', base + 'foo/../', base + 'a/?q=x', base + 'Foo/', base + 'foo/\n'].map(
      url => ({ ...essay('bad'), url }),
    ),
    ...['<b>test</b>', '&lt;img&gt;', 'abc\nxyz', 'abc&#10;xyz', 'abc\u202exyz', ' '].map(
      title => essay('bad-title', title),
    ),
    essay('bad-date', 'Bad date', '2026-02-30'),
    essay('valid'),
  ];
  assert.deepEqual(await refreshEssays([], rss(entries)), [essay('valid')]);
});

test('failed, empty or malformed feeds retain only valid prior links', async () => {
  const previous = [null, essay('saved'), { ...essay('bad'), url: 'https://example.org/' }];
  for (const fetcher of [
    async () => { throw new Error('Offline'); },
    async () => new Response('', { status: 503 }),
    async () => new Response('<channel>' + item(essay('partial'))),
    rss([]),
    rss([essay('invalid', '')]),
  ]) {
    assert.deepEqual(await refreshEssays(previous, fetcher), [essay('saved')]);
  }
  assert.deepEqual(await refreshEssays(undefined, rss([])), []);
  assert.deepEqual(await refreshEssays(null, rss([])), []);
});
