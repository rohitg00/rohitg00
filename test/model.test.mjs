import assert from 'node:assert/strict';
import test from 'node:test';

import { finalizeSnapshot, updateHistory } from '../scripts/lib/model.mjs';

const data = {
  profile: { login: 'rohitg00', followers: 6000 },
  metrics: { ownedStars: 95000, commits: 600, pullRequests: 150, issues: 80, reviews: 200 },
  repositories: [{ name: 'example', stars: 23, forks: 4 }],
  essays: [],
};
const now = new Date('2026-12-13T12:00:00Z');

test('an unchanged snapshot keeps its timestamp and avoids another daily sample', () => {
  const first = finalizeSnapshot(data, null, now);
  const history = updateHistory([], first);
  const next = finalizeSnapshot(structuredClone(data), first, new Date('2026-12-13T13:00:00Z'));
  assert.deepEqual(next, first);
  assert.deepEqual(updateHistory(history, next), history);
});

test('a new essay or a project change advances the profile date', () => {
  const original = finalizeSnapshot(data, null, now);
  const later = new Date('2026-12-14T01:00:00Z');
  for (const update of [{ essays: [{ title: 'A new post' }] }, { repositories: [] }]) {
    const next = finalizeSnapshot({ ...data, ...update }, original, later);
    assert.notEqual(next.fingerprint, original.fingerprint);
    assert.equal(next.generatedAt, later.toISOString());
  }
});

test('daily history replaces the current UTC day and keeps at most 365 entries', () => {
  const snapshot = finalizeSnapshot(data, null, now);
  const previous = Array.from({ length: 365 }, (_, index) => ({
    date: new Date(now.getTime() - (365 - index) * 86_400_000).toISOString().slice(0, 10),
    ownedStars: index,
  }));
  const history = updateHistory(previous, snapshot);
  assert.equal(history.length, 365);
  assert.equal(history[0].date, previous[1].date);
  assert.equal(history.at(-1).date, '2026-12-13');
  const refreshed = updateHistory(history, { ...snapshot, metrics: { ...snapshot.metrics, ownedStars: 97500 } });
  assert.equal(refreshed.length, 365);
  assert.equal(refreshed.at(-1).ownedStars, 97500);
  assert.equal(history.at(-1).ownedStars, 95000);
});
