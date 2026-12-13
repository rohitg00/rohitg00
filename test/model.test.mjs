import assert from 'node:assert/strict';
import test from 'node:test';

import { dashboard, starTrend } from '../scripts/lib/dashboard.mjs';
import { calculateBuilderIndex, finalizeSnapshot, logarithmicScore, updateHistory, updateProjectHistory } from '../scripts/lib/model.mjs';

const now = new Date('2026-01-15T00:00:00Z');
const world = { position: 20, stars: 94000, measuredAt: now.toISOString(), status: 'fresh' };
const data = {
  profile: { login: 'example', followers: 6000 },
  metrics: { ownedStars: 95000, ownedForks: 50, commits: 600, pullRequests: 150, issues: 80, reviews: 200 },
  ranking: {
    followerWorld: { position: 700 },
    topProjectWorld: { position: 120 },
    gitRanks: { world, uk: null, comparisons: { india: null } },
  },
  topRepositories: [{ id: 7, name: 'example', createdAt: '2025-04-01T12:34:56Z', stars: 23, forks: 4 }],
};
const snapshot = finalizeSnapshot(data, null, now);

test('the custom index caps each component and never invents a world rank', () => {
  assert.equal(logarithmicScore(0, 100), 0);
  assert.equal(logarithmicScore(1000, 100), 100);
  assert.ok(logarithmicScore(5, 100) < logarithmicScore(50, 100));
  const index = calculateBuilderIndex(data);
  assert.ok(index.score > 0 && index.score <= 100);
  assert.equal(index.globalRank, null);
  const boundary = calculateBuilderIndex({ ...data, metrics: { ...data.metrics, ownedStars: 32923 } });
  assert.equal(boundary.score, 90);
  assert.equal(boundary.classification, 'Public ecosystem builder');
  assert.deepEqual(Object.keys(index.values), ['creation', 'shipping', 'collaboration', 'maintenance', 'community']);
});

test('same-day rechecks are stable but changed ranks, project totals and new UTC dates refresh the snapshot', () => {
  const sameDay = new Date('2026-01-15T23:59:59Z');
  const nextDay = new Date('2026-01-16T00:00:00Z');
  const rechecked = structuredClone(data);
  rechecked.ranking.gitRanks.world.measuredAt = sameDay.toISOString();
  assert.deepEqual(finalizeSnapshot(rechecked, snapshot, sameDay), snapshot);
  assert.equal(rechecked.ranking.gitRanks.world.measuredAt, sameDay.toISOString());
  for (const edit of [
    value => value.ranking.followerWorld.position++,
    value => value.topRepositories[0].stars++,
    value => value.ranking.gitRanks.world.measuredAt = nextDay.toISOString(),
  ]) {
    const changed = structuredClone(data);
    edit(changed);
    const result = finalizeSnapshot(changed, snapshot, nextDay);
    assert.notEqual(result.fingerprint, snapshot.fingerprint);
    assert.equal(result.generatedAt, nextDay.toISOString());
  }
});

test('each history keeps the newest observation per UTC day without modifying earlier samples', () => {
  const previous = Array.from({ length: 365 }, (_, index) => ({
    date: new Date(now.getTime() - (365 - index) * 86_400_000).toISOString().slice(0, 10),
    ownedStars: index,
    projects: [{ id: 7, name: 'example', stars: index }],
  }));
  const older = { ...snapshot, generatedAt: '2026-01-13T00:00:00Z' };
  assert.throws(() => updateHistory(previous, older), /predates/);
  assert.throws(() => updateProjectHistory(previous, older), /predates/);
  const history = updateHistory(previous, snapshot);
  const projects = updateProjectHistory(previous, snapshot);
  assert.equal(history.length, 365);
  assert.equal(projects.length, 91);
  assert.deepEqual(history.slice(0, -1), previous.slice(-364));
  assert.deepEqual(projects.slice(0, -1), previous.slice(-90));
  const later = structuredClone(snapshot);
  later.metrics.ownedStars++;
  later.topRepositories[0].stars++;
  later.ranking.gitRanks.world = null;
  const updated = updateHistory(history, later);
  assert.equal(updated.length, history.length);
  assert.equal(updated.at(-1).ownedStars, 95001);
  assert.equal(updated.at(-1).gitRanksCreatorRank, null);
  assert.equal(history.at(-1).ownedStars, 95000);
  assert.equal(history.at(-1).gitRanksCreatorRank, 20);
  const nextProjects = updateProjectHistory(projects, later);
  assert.equal(nextProjects.length, projects.length);
  assert.deepEqual(nextProjects.at(-1), { date: '2026-01-15', projects: [{ id: 7, name: 'example', stars: 24 }] });
  assert.equal(projects.at(-1).projects[0].stars, 23);
});

test('the 30-day interval crosses New Year and uses the snapshot once as the last observation', () => {
  const history = [
    { date: '2025-12-15', ownedStars: 85000, projects: [{ id: 7, stars: 5 }] },
    { date: '2025-12-16', ownedStars: 90000, projects: [{ id: 7, stars: 20 }] },
    { date: '2026-01-01', ownedStars: 93000, projects: [{ id: 8, stars: 100 }] },
    { date: '2026-01-15', ownedStars: 94000, projects: [{ id: 7, stars: 22 }] },
    { date: '2026-01-16', ownedStars: 96000, projects: [{ id: 7, stars: 25 }] },
  ];
  const result = dashboard(snapshot, history, history);
  assert.equal(result.start, '2025-12-16');
  assert.equal(result.end, '2026-01-15');
  assert.equal(result.before.ownedStars, 90000);
  assert.equal(result.trend.change, 5000);
  assert.deepEqual(result.trend.rows.map(row => row.stars), [90000, 93000, 95000]);
  assert.deepEqual(result.projects[0].trend, {
    rows: [{ date: result.start, stars: 20 }, { date: result.end, stars: 23 }],
    change: 3, percent: '15.0',
  });
});

test('project growth follows IDs through renames and never combines repositories by name alone', () => {
  const { name, createdAt } = snapshot.topRepositories[0];
  const trend = project => dashboard(snapshot, [], [
    { date: '2025-12-16', projects: [{ ...project, stars: 20 }] },
  ]).projects[0].trend;
  assert.equal(trend({ id: 7, name: 'old-name' }).change, 3);
  assert.equal(trend({ name, createdAt }).change, 3);
  for (const invalid of [
    { id: 8, name, createdAt },
    { name },
    { name, createdAt: '2025-04-01T12:34:57Z' },
    { name: 'other', createdAt },
  ]) assert.equal(trend(invalid).change, null);
});

test('missing exact baselines stay unknown, zero and negative growth remain measurable', () => {
  const start = '2024-02-29';
  const end = '2024-03-30';
  const history = [
    { date: start, projects: [{ id: 1, stars: 0 }, { id: 2, stars: 10 }, { id: 3, stars: 8 }] },
    { date: '2024-03-01', ownedStars: 400, projects: [{ id: 4, stars: 2 }] },
  ];
  const trend = repo => starTrend(history, start, end, 8, repo);
  for (const repo of [{ id: 4 }, { id: 5 }, undefined]) {
    assert.equal(trend(repo).change, null);
    assert.equal(trend(repo).percent, null);
  }
  assert.equal(trend({ id: 1 }).change, 8);
  assert.equal(trend({ id: 1 }).percent, null);
  assert.equal(trend({ id: 2 }).change, -2);
  assert.equal(trend({ id: 2 }).percent, '-20.0');
  assert.equal(trend({ id: 3 }).change, 0);
  assert.equal(trend({ id: 3 }).percent, '0.0');
});

test('only same-day ranks and comparisons with the matching GitHub star total are visible', () => {
  const input = structuredClone(snapshot);
  const stale = { ...world, measuredAt: '2026-01-14T23:59:59Z', status: 'cached' };
  const match = { ...world, stars: input.metrics.ownedStars };
  input.ranking.gitRanks.uk = stale;
  input.ranking.gitRanks.comparisons = { india: match, usa: world, china: { ...stale, stars: match.stars } };
  const result = dashboard(input, [], []);
  assert.deepEqual(result.world, world);
  assert.equal(result.uk, null);
  assert.deepEqual(result.benchmarks.filter(row => row.entry), [{ label: 'India', entry: match }]);
});
