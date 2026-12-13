import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

import { renderReadme } from '../scripts/lib/readme.mjs';

const source = await readFile(new URL('../README.md', import.meta.url), 'utf8');
const config = JSON.parse(await readFile(new URL('../config/profile.json', import.meta.url), 'utf8'));
const snapshot = JSON.parse(await readFile(new URL('../data/profile.json', import.meta.url), 'utf8'));

test('the README can be regenerated without losing edits outside marked sections', () => {
  const template = 'Before\n' + source + 'After\n';
  const result = renderReadme(template, config, snapshot);
  assert.ok(result.startsWith('Before\n'));
  assert.ok(result.endsWith('After\n'));
  assert.equal(renderReadme(result, config, snapshot), result);
  assert.equal(result.match(/<picture>/g).length, 2);
  assert.equal(result.match(/<source media=/g).length, 2);
  assert.doesNotMatch(result, /selected contributions|merged PR|gitranks|builder index|country rank|public-builder-profile/i);
});

test('configured projects keep editorial order, update their totals and skip missing repositories', () => {
  const [first, second, third] = config.projects;
  const repositories = [{ name: third.repo, stars: 9999 }, { name: first.repo, stars: 123456 }];
  const result = renderReadme(source, config, { ...snapshot, repositories });
  assert.ok(result.includes(`[${first.title}](https://github.com/${config.username}/${first.repo})`));
  assert.ok(result.includes('123,456 stars'));
  assert.ok(result.includes(first.example));
  assert.ok(result.indexOf('123,456 stars') < result.indexOf('9,999 stars'));
  assert.ok(!result.includes(second.title));
  assert.throws(() => renderReadme(source, config, { ...snapshot, repositories: [] }), /No featured projects/);
});

test('titles cannot end the link label or create a second Markdown link', () => {
  const essays = [{
    date: '2026-12-10',
    title: 'A & B](https://example.com) [test] *text*',
    url: 'https://rohitghumare.com/blog/test/',
  }];
  const result = renderReadme(source, config, { ...snapshot, essays });
  assert.ok(result.includes(String.raw`[A &amp; B\](https://example.com) \[test\] \*text\*](https://rohitghumare.com/blog/test/)`));
  assert.ok(result.includes('10 Dec 2026'));
  assert.ok(renderReadme(source, config, { ...snapshot, essays: [] }).includes('[Read the blog]'));
});

test('a missing, repeated or reversed marker aborts regeneration', () => {
  const start = '<!-- projects:start -->';
  const end = '<!-- projects:end -->';
  for (const template of [source.replace(start, ''), source + end, end + start]) {
    assert.throws(() => renderReadme(template, config, snapshot), /README markers/);
  }
});
