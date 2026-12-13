import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

import { fetchPublicGitHubProfile, languageShares, sumPublicContributions } from '../scripts/lib/github.mjs';

const contributionFixture = JSON.parse(
  await readFile(new URL('./fixtures/contributions.json', import.meta.url), 'utf8'),
);

const config = { username: 'rohitg00', activityWindowDays: 365, topRepositories: 5, techStack: ['Rust'] };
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
  const fullName = `rohitg00/${overrides.name ?? 'repo-' + id}`;
  return {
    full_name: fullName, html_url: `https://github.com/${fullName}`,
    created_at: '2025-01-01T00:00:00Z', pushed_at: '2026-12-11T00:00:00Z',
    id, owner: { login: 'RohitG00' }, name: `repo-${id}`, stargazers_count: 10, forks_count: 5,
    visibility: 'public', private: false, fork: false, archived: false, ...overrides,
  };
}

function mockApi(repositories, result = graphql) {
  return async (endpoint, token, body) => {
    assert.equal(token, 'mock-token');
    if (endpoint === '/users/rohitg00') return { ...profile, email: 'ignore@example.org' };
    if (endpoint.startsWith('/search/')) return { total_count: 14, incomplete_results: false };
    if (endpoint === 'graphql' && body.query.includes('RepositoryLanguages')) {
      assert.equal(body.variables.owner, 'rohitg00');
      return { data: { repository: { visibility: 'PUBLIC', languages: { totalSize: 0, edges: [] } } } };
    }
    if (endpoint === 'graphql') {
      assert.match(body.query, /query PublicContributions/);
      if (typeof result === 'function') return result(body);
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

const cappedRows = Array(100).fill(contributionFixture[1]);
const publicRows = totalCount => [
  { repository: { visibility: 'PUBLIC' }, contributions: { totalCount } },
  contributionFixture[1],
];
const collection = fields => ({ data: { user: { contributionsCollection: fields } } });

test('only capped fields split into adjacent inclusive periods, before filtering private repositories', async () => {
  const pulls = 'pullRequestContributionsByRepository';
  const issues = 'issueContributionsByRepository';
  const replies = [
    { ...contributions, [pulls]: cappedRows, [issues]: cappedRows },
    { [pulls]: publicRows(1225), [issues]: cappedRows },
    { [issues]: publicRows(10) },
    { [issues]: publicRows(20) },
    { [pulls]: publicRows(782), [issues]: publicRows(30) },
  ];
  const intervals = [];
  const api = mockApi([], ({ query, variables }) => {
    const fields = replies.shift();
    assert.deepEqual([...query.matchAll(/(\w+ByRepository)\(maxRepositories: 100\)/g)].map(m => m[1]), Object.keys(fields));
    assert.equal(variables.login, config.username);
    intervals.push([variables.from, variables.to]);
    return collection(fields);
  });
  const { metrics } = await fetchPublicGitHubProfile(config, 'mock-token', new Date(now.getTime() + 999), api);
  assert.deepEqual(metrics, {
    ownedStars: 0, ownedForks: 0, commits: 8, pullRequests: 2007, issues: 60, reviews: 0,
    windowDays: 365, windowStart: '2025-12-13', windowEnd: '2026-12-13',
  });
  const [[start, end], [leftStart, leftEnd], [a, b], [c, d], [rightStart, rightEnd]] = intervals;
  assert.equal(start, '2025-12-13T00:05:00.000Z');
  assert.equal(end, now.toISOString());
  assert.equal(leftStart, start);
  assert.equal(rightEnd, end);
  assert.equal(Date.parse(rightStart) - Date.parse(leftEnd), 1000);
  assert.equal(a, leftStart);
  assert.equal(d, leftEnd);
  assert.equal(Date.parse(c) - Date.parse(b), 1000);
});

test('a capped or incomplete subperiod fails the refresh instead of publishing partial counts', async () => {
  const capped = collection({ ...contributions, pullRequestReviewContributionsByRepository: cappedRows });
  let calls = 0;
  const stuck = mockApi([], () => {
    calls++;
    return capped;
  });
  await assert.rejects(fetchPublicGitHubProfile(config, 'mock-token', now, stuck), /repository limit for reviews/);
  assert.equal(calls, 5);
  for (const failure of [collection({}), { ...graphql, errors: [{ message: 'partial' }] }]) {
    const replies = [capped, graphql, failure];
    const api = mockApi([], () => replies.shift());
    await assert.rejects(fetchPublicGitHubProfile(config, 'mock-token', now, api), /contribution data/);
  }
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
      ownedStars: 23, ownedForks: 10, commits: 8, pullRequests: 8, issues: 0, reviews: 0,
      windowDays: 365, windowStart: '2025-12-13', windowEnd: '2026-12-13',
    },
    ranking: {
      followerWorld: {
        position: 15, measuredValue: 7900, source: 'GitHub Search', method: 'users with more followers plus one',
      },
      topProjectWorld: {
        position: 15, measuredValue: 13, repository: 'rohitg00/Alpha',
        source: 'GitHub Search', method: 'repositories with more stars plus one',
      },
    },
    topRepositories: [['Alpha', 13], ['zebra', 10]].map(([name, stars]) => ({
      name, nameWithOwner: `rohitg00/${name}`, url: `https://github.com/rohitg00/${name}`,
      stars, forks: 5, updatedAt: '2026-12-11T00:00:00Z', createdAt: '2025-01-01T00:00:00Z',
      languages: [],
    })),
    ecosystemOrganizations: [],
    techStack: ['Rust'],
  });
});

test('pagination passes 1,000 repositories and counts repeated IDs only once', async () => {
  const rows = Array.from({ length: 1_000 }, (_, index) => repository(index));
  rows.push(repository(999), repository(1_000, { pushed_at: '2026-12-12T00:00:00Z' }));
  const snapshot = await fetchPublicGitHubProfile(config, 'mock-token', now, mockApi(rows));
  assert.equal(snapshot.profile.originalRepositoryCount, 1_001);
  assert.equal(snapshot.metrics.ownedStars, 10_010);
  assert.equal(snapshot.metrics.ownedForks, 5_005);
  assert.equal(snapshot.topRepositories.length, 5);
  assert.equal(snapshot.topRepositories[0].name, 'repo-1000');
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

test('world ranks use strict thresholds, exclude forks and reject incomplete search results', async () => {
  const base = mockApi([repository(1)]);
  const queries = [];
  const api = async (endpoint, ...args) => {
    if (!endpoint.startsWith('/search/')) return base(endpoint, ...args);
    const url = new URL(endpoint, 'https://api.github.com');
    queries.push([url.pathname, url.searchParams.get('q')]);
    return { total_count: 0, incomplete_results: false };
  };
  const { ranking } = await fetchPublicGitHubProfile(config, 'mock-token', now, api);
  assert.equal(ranking.followerWorld.position, 1);
  assert.equal(ranking.topProjectWorld.position, 1);
  assert.deepEqual(queries, [
    ['/search/users', 'type:user followers:>7900'],
    ['/search/repositories', 'is:public fork:false stars:>10'],
  ]);
  for (const response of [
    { total_count: 123, incomplete_results: true },
    { total_count: 123 },
    { total_count: -1, incomplete_results: false },
    { total_count: 12.5, incomplete_results: false },
    { incomplete_results: false },
    null,
  ]) {
    const broken = (endpoint, ...args) => {
      if (!endpoint.startsWith('/search/')) return base(endpoint, ...args);
      if (response === null) throw new Error('Unavailable');
      return response;
    };
    const { ranking } = await fetchPublicGitHubProfile(config, 'mock-token', now, broken);
    assert.equal(ranking.followerWorld.position, null);
    assert.equal(ranking.topProjectWorld.position, null);
  }
});

test('language percentages reflect code size and private responses cannot supply language data', async () => {
  assert.deepEqual(languageShares({ totalSize: 1000, edges: [
    { size: 600, node: { name: 'TypeScript', color: '#3178c6' } },
    { size: 400, node: { name: 'Shell', color: null } },
  ] }), [
    { name: 'TypeScript', color: '#3178c6', percentage: 60 },
    { name: 'Shell', color: '#777777', percentage: 40 },
  ]);
  assert.deepEqual(languageShares({ totalSize: 0, edges: [] }), []);
  assert.throws(() => languageShares({ totalSize: 100, edges: [{ node: { name: 'Go' } }] }), /language data/);
  const base = mockApi([repository(1)]);
  const api = (endpoint, token, body) => body?.query?.includes('RepositoryLanguages')
    ? { data: { repository: { visibility: 'PRIVATE', languages: { totalSize: 0 } } } }
    : base(endpoint, token, body);
  await assert.rejects(fetchPublicGitHubProfile(config, 'mock-token', now, api), /language data/);
});

const company = {
  kind: 'company', label: 'Example', repo: 'example/tool', pr: 482,
  caption: 'Example CLI', summary: 'Added a sample configuration for the CLI.',
};
const project = { kind: 'project', label: 'Platform', repo: 'platform/core', pr: 56 };

function publicPull({ repo, pr }) {
  const owner = { type: 'Organization', login: repo.split('/')[0] };
  return {
    number: pr, html_url: `https://github.com/${repo}/pull/${pr}`, user: { login: 'RohitG00' },
    merged: true, merged_at: '2026-12-12T00:05:00Z', title: 'omit me', body: 'omit me', additions: 14,
    base: { repo: { full_name: repo, visibility: 'public', private: false, owner } },
  };
}

test('verified public PRs add only the canonical URL to each configured highlight', async () => {
  const settings = { ...config, contributionHighlights: [company, project] };
  const base = mockApi([]);
  const requests = [];
  const api = (path, token, body) => {
    if (!path.startsWith('/repos/')) return base(path, token, body);
    requests.push([path, token, body]);
    return publicPull(path.includes('/example/') ? company : project);
  };
  const { ecosystemOrganizations } = await fetchPublicGitHubProfile(settings, 'mock-token', now, api);
  assert.deepEqual(requests, [
    ['/repos/example/tool/pulls/482', 'mock-token', undefined],
    ['/repos/platform/core/pulls/56', 'mock-token', undefined],
  ]);
  assert.deepEqual(ecosystemOrganizations, [
    { ...company, url: 'https://github.com/example/tool/pull/482' },
    { ...project, url: 'https://github.com/platform/core/pull/56' },
  ]);
});

test('private, unmerged or mismatched evidence cannot supply a link', async () => {
  const invalid = [
    pull => { pull.base.repo.visibility = 'internal'; },
    pull => { delete pull.base.repo.visibility; },
    pull => { pull.base.repo.private = true; },
    pull => { pull.base.repo.full_name = 'example/other'; },
    pull => { pull.base.repo.owner.type = 'User'; },
    pull => { pull.base.repo.owner.login = 'unrelated'; },
    pull => { pull.user.login = 'another'; },
    pull => { pull.number++; },
    pull => { pull.html_url += '/files'; },
    pull => { pull.merged = false; },
    pull => { delete pull.merged; },
    pull => { pull.merged_at = null; },
    pull => { pull.merged_at = 'invalid'; },
  ];
  const items = invalid.map((_, index) => ({ ...company, pr: index + 1 }));
  const base = mockApi([]);
  const api = (path, ...args) => {
    if (!path.startsWith('/repos/')) return base(path, ...args);
    const index = Number(path.split('/').at(-1)) - 1;
    const pull = publicPull(items[index]);
    invalid[index](pull);
    return pull;
  };
  const settings = { ...config, contributionHighlights: items };
  const result = await fetchPublicGitHubProfile(settings, 'mock-token', now, api);
  assert.deepEqual(result.ecosystemOrganizations, []);
});

test('optional PR failures stay isolated and verified links keep their configured order', async () => {
  const items = [company, { ...company, pr: 123 }, project, { ...project, pr: 789 }];
  const settings = { ...config, contributionHighlights: items };
  const base = mockApi([]);
  let active = 0;
  let peak = 0;
  const api = async (path, ...args) => {
    if (!path.startsWith('/repos/')) return base(path, ...args);
    peak = Math.max(peak, ++active);
    await Promise.resolve();
    active--;
    const item = items.find(item => path.endsWith('/' + item.pr));
    if (item.pr === 123) throw new Error('Offline');
    return publicPull(item);
  };
  const { ecosystemOrganizations } = await fetchPublicGitHubProfile(settings, 'mock-token', now, api);
  assert.equal(peak, 3);
  assert.deepEqual(ecosystemOrganizations.map(item => item.pr), [482, 56, 789]);
});
