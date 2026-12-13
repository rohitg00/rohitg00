import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

import { fetchPublicGitHubProfile, sumPublicContributions } from '../scripts/lib/github.mjs';

const contributionFixture = JSON.parse(
  await readFile(new URL('./fixtures/contributions.json', import.meta.url), 'utf8'),
);

const config = { username: 'rohitg00', activityWindowDays: 365 };
const now = new Date('2026-12-13T00:05:00Z');
const profile = { login: config.username, name: 'Rohit Ghumare', followers: 7900 };
const contributions = {
  commitContributionsByRepository: contributionFixture,
  pullRequestContributionsByRepository: contributionFixture.slice(0, 1),
  issueContributionsByRepository: contributionFixture.slice(1),
  pullRequestReviewContributionsByRepository: [],
};
const graphql = { data: { user: { contributionsCollection: contributions } } };

function repository(id, overrides = {}) {
  return {
    id, owner: { login: 'RohitG00' }, name: `repo-${id}`, stargazers_count: 10, forks_count: 5,
    visibility: 'public', private: false, fork: false, archived: false, ...overrides,
  };
}

function mockApi(repositories, result = graphql) {
  return async (endpoint, token, body) => {
    assert.equal(token, 'mock-token');
    if (endpoint === '/users/rohitg00') return { ...profile, email: 'ignore@example.org' };
    if (endpoint === 'graphql') {
      assert.match(body.query, /query PublicContributions/);
      assert.deepEqual(body.variables, { login: config.username, from: '2025-12-13T00:05:00.000Z', to: now.toISOString() });
      return result;
    }
    const url = new URL(endpoint, 'https://api.github.com');
    assert.equal(url.pathname, '/users/rohitg00/repos');
    assert.equal(url.searchParams.get('type'), 'owner');
    assert.equal(url.searchParams.get('sort'), 'created');
    assert.equal(url.searchParams.get('direction'), 'asc');
    assert.equal(url.searchParams.get('per_page'), '100');
    const page = Number(url.searchParams.get('page'));
    return repositories.slice((page - 1) * 100, page * 100);
  };
}

test('contribution totals include only explicitly public repositories', () => {
  const rows = [
    ...contributionFixture,
    { repository: { visibility: 'INTERNAL' }, contributions: { totalCount: 200 } },
    { repository: {}, contributions: { totalCount: 300 } },
    { contributions: { totalCount: 400 } },
  ];
  assert.equal(sumPublicContributions(rows), 8);
  assert.equal(sumPublicContributions([]), 0);
});

test('profile exposes only owned public originals, public aggregates and selected fields', async () => {
  const api = mockApi([
    repository(1, { name: 'zebra', description: 'omit me' }),
    repository(2, { private: true }),
    repository(3, { visibility: 'internal' }),
    repository(4, { visibility: undefined }),
    repository(5, { fork: true }),
    repository(6, { archived: true }),
    repository(7, { owner: { login: 'other' } }),
    repository(8, { owner: undefined }),
    repository(9, { name: 'Alpha', stargazers_count: 13 }),
  ]);
  assert.deepEqual(await fetchPublicGitHubProfile(config, 'mock-token', now, api), {
    profile: { ...profile, originalRepositoryCount: 2 },
    metrics: {
      ownedStars: 23, commits: 8, pullRequests: 8, issues: 0, reviews: 0,
      windowDays: 365, windowStart: '2025-12-13', windowEnd: '2026-12-13',
    },
    repositories: [{ name: 'Alpha', stars: 13, forks: 5 }, { name: 'zebra', stars: 10, forks: 5 }],
  });
});

test('pagination passes 1,000 repositories and counts repeated IDs only once', async () => {
  const rows = Array.from({ length: 1_000 }, (_, index) => repository(index));
  rows.push(repository(999), repository(1_000));
  const snapshot = await fetchPublicGitHubProfile(config, 'mock-token', now, mockApi(rows));
  assert.equal(snapshot.profile.originalRepositoryCount, 1_001);
  assert.equal(snapshot.metrics.ownedStars, 10_010);
  assert.ok(snapshot.repositories.some(repo => repo.name === 'repo-1000'));
});

test('repeated full pages and missing public counts fail the refresh', async () => {
  const page = Array.from({ length: 100 }, (_, index) => repository(index));
  await assert.rejects(fetchPublicGitHubProfile(config, 'mock-token', now, mockApi([...page, ...page])), /repeated/);
  const incomplete = [repository(1, { stargazers_count: undefined })];
  await assert.rejects(fetchPublicGitHubProfile(config, 'mock-token', now, mockApi(incomplete)), /metadata/);
});

test('partial GraphQL responses and unknown users fail the refresh', async () => {
  for (const result of [{ ...graphql, errors: [{ message: 'incomplete' }] }, { data: { user: null } }]) {
    await assert.rejects(fetchPublicGitHubProfile(config, 'mock-token', now, mockApi([], result)), /contribution data/);
  }
});

test('missing counts cannot replace a valid snapshot with false zeros or NaN', async () => {
  for (const count of [undefined, null, -1, 1.5, '3']) {
    assert.throws(() => sumPublicContributions([
      { repository: { visibility: 'PUBLIC' }, contributions: { totalCount: count } },
    ]), /contribution count/);
  }
  const partial = { data: { user: { contributionsCollection: {} } } };
  await assert.rejects(fetchPublicGitHubProfile(config, 'mock-token', now, mockApi([], partial)), /contribution data/);
  const api = mockApi([]);
  const noFollowers = (path, ...args) => path === '/users/rohitg00' ? {} : api(path, ...args);
  await assert.rejects(fetchPublicGitHubProfile(config, 'mock-token', now, noFollowers), /follower count/);
});
