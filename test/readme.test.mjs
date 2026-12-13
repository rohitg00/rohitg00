import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

import { dashboard } from '../scripts/lib/dashboard.mjs';
import { renderReadme } from '../scripts/lib/readme.mjs';

const source = await readFile(new URL('../README.md', import.meta.url), 'utf8');
const start = '<!-- dashboard:start -->';
const end = '<!-- dashboard:end -->';
const measuredAt = '2026-12-13T00:01:00Z';
const snapshot = {
  generatedAt: measuredAt,
  profile: { followers: 6000, originalRepositoryCount: 3 },
  metrics: { ownedStars: 2000, ownedForks: 235, windowDays: 365, commits: 86, pullRequests: 12, issues: 2, reviews: 4 },
  ranking: {
    followerWorld: { position: 700 },
    topProjectWorld: { position: 120 },
    gitRanks: {
      world: { position: 40, stars: 1930, source: 'https://gitranks.com/by/stars/1', measuredAt },
      uk: null,
      comparisons: { india: { position: 8, stars: 2000, source: 'https://gitranks.com/country/India/stars/1', measuredAt } },
    },
  },
  topRepositories: [
    { id: 1, name: 'alpha', url: 'https://github.com/example/alpha', stars: 1200, forks: 30 },
    { id: 2, name: 'beta', url: 'https://github.com/example/beta', stars: 450, forks: 25 },
    { id: 3, name: 'gamma', url: 'https://github.com/example/gamma', stars: 350, forks: 180 },
  ],
};
const data = dashboard(snapshot, [], [{
  date: '2026-11-13',
  projects: [{ id: 1, name: 'alpha', stars: 1100 }, { id: 2, name: 'beta', stars: 452 }],
}]);

test('regeneration preserves the themed banners and everything outside the summary markers', () => {
  const template = 'Before\n' + source + 'After\n';
  const result = renderReadme(template, data);
  assert.equal(result.split(start)[0], template.split(start)[0]);
  assert.equal(result.split(end)[1], template.split(end)[1]);
  assert.equal(renderReadme(result, data), result);
  assert.equal(result.match(/<picture>/g).length, 2);
  for (const filename of ['profile.svg', 'profile-dark.svg', 'profile-mobile.svg', 'profile-mobile-dark.svg']) {
    assert.ok(result.includes('./assets/' + filename));
  }
  assert.doesNotMatch(result, /selected contributions|merged PR|recent essays|public-builder-profile/i);
});

test('the expandable summary distinguishes indexed stars from GitHub totals and links each project with signed growth', () => {
  const result = renderReadme(start + end, data);
  assert.match(result, /<details>\s*<summary>[^<]+<\/summary>/);
  assert.ok(result.includes('2,000 stars'));
  assert.ok(result.includes('1,930 indexed stars'));
  assert.ok(result.includes('[GitRanks · World #40](https://gitranks.com/by/stars/1)'));
  assert.doesNotMatch(result, /\s#\d+\s/);
  assert.ok(result.includes('[India #8](https://gitranks.com/country/India/stars/1)'));
  assert.ok(result.includes('13 Nov 2026 to 13 Dec 2026'));
  assert.ok(result.includes('[alpha](https://github.com/example/alpha) · 1,200 stars (+100)'));
  assert.ok(result.includes('[beta](https://github.com/example/beta) · 450 stars (-2)'));
  assert.ok(result.includes('[gamma](https://github.com/example/gamma) · 350 stars'));
  assert.doesNotMatch(result, /no baseline|FIG_\d+|builder index/i);
  assert.match(result, /86 commits, 12 pull requests, 2 issues and 4 reviews/);
});

test('unavailable ranks cannot produce links or invented places in the summary', () => {
  const unavailable = structuredClone(snapshot);
  unavailable.ranking.followerWorld.position = null;
  unavailable.ranking.topProjectWorld.position = null;
  unavailable.ranking.gitRanks = { world: null, uk: null, comparisons: { india: null } };
  const result = renderReadme(start + end, dashboard(unavailable, [], []));
  assert.doesNotMatch(result, /GitRanks|would place|#\d|undefined|null|NaN/);
  assert.ok(result.includes('6,000 followers'));
});

test('links to the verified examples by group and gives the stack a text equivalent', () => {
  const sample = {
    ...data,
    techStack: ['Python', 'TypeScript', 'Rust'],
    communityRoles: [{ label: 'Google', role: 'Google Developer Expert', url: 'https://example.org/profile' }],
    ecosystemOrganizations: [
      { kind: 'company', label: 'Example', url: 'https://github.com/example/cli/pull/19', summary: 'Added a command.' },
      { kind: 'project', label: 'Library', url: 'https://github.com/library/sdk/pull/27', summary: 'Fixed the docs.' },
    ],
  };
  const rendered = renderReadme(start + end, sample);
  assert.ok(rendered.includes('I work with Python, TypeScript and Rust.'));
  assert.ok(rendered.includes('**Company repositories** · [Example](https://github.com/example/cli/pull/19)'));
  assert.ok(rendered.includes('**Open-source projects** · [Library](https://github.com/library/sdk/pull/27)'));
  assert.ok(rendered.includes('**Community** · [Google Developer Expert](https://example.org/profile)'));
  assert.doesNotMatch(rendered, /Added a command|Fixed the docs|What I contributed|Company repositories.*Google/);
  assert.doesNotMatch(renderReadme(rendered, data), /example\/cli|library\/sdk|What I contributed|Google Developer Expert/);
});

test('missing, duplicated and reversed dashboard markers abort regeneration', () => {
  for (const template of [start, end, end + start, source + end, start + source]) {
    assert.throws(() => renderReadme(template, data), /markers/);
  }
});
