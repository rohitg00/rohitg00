import assert from 'node:assert/strict';
import test from 'node:test';

import { readJson } from '../scripts/lib/assets.mjs';
import { sparkline } from '../scripts/lib/charts.mjs';
import { dashboard, starTrend } from '../scripts/lib/dashboard.mjs';
import { renderProfileSvg } from '../scripts/lib/profile-svg.mjs';
import { number } from '../scripts/lib/svg.mjs';
import { THEMES } from '../scripts/lib/theme.mjs';

const withoutImages = svg => svg.replaceAll(/<image [^>]+>/g, '');

const snapshot = await readJson('data/profile.json');
const history = await readJson('data/public-profile-history.json');
const projects = await readJson('data/project-history.json');
const data = dashboard(snapshot, history, projects);

test('the four dashboard variants render the same current stats and all measured series', () => {
  const charts = [data.trend, ...data.projects.map(repo => repo.trend)].filter(t => t.change !== null);
  for (const compact of [true, false]) {
    const light = renderProfileSvg(data, { compact });
    const dark = renderProfileSvg(data, { compact, theme: 'dark' });
    const stripPalette = svg => withoutImages(svg).replaceAll(/#[a-f\d]{6}/gi, '');
    assert.ok(stripPalette(light) === stripPalette(dark));
    for (const color of Object.values(THEMES.dark)) assert.ok(dark.includes(color));
    assert.ok(light.includes(compact ? 'width="540"' : 'width="1120"'));
    assert.ok(light.includes('Top projects') && light.includes('Public activity'));
    assert.ok(light.includes('Star rankings') && light.includes('Worldwide'));
    assert.doesNotMatch(withoutImages(light), /FIG[_ .-]?\d|builder index|custom score|country comparisons|No language data|net 30d/i);
    assert.ok(light.includes(number(snapshot.metrics.ownedStars)));
    for (const repo of data.projects) {
      assert.ok(light.includes(`aria-label="${repo.name}"`));
      assert.ok(light.includes(`>${number(repo.stars)}${compact ? ' stars' : ''}</text>`));
    }
    assert.equal([...light.matchAll(/class="star-trend"/g)].length, charts.length);
    assert.doesNotMatch(withoutImages(light), /selected contributions|sum of merged pr diffs|<script|href="https?:/i);
    assert.ok(!/NaN|Infinity|undefined/.test(withoutImages(light)));
  }
});

test('the stack and both contribution groups render self-contained logos with accessible names', async () => {
  const config = await readJson('config/profile.json');
  const sample = { ...data, communityRoles: config.communityRoles, ecosystemOrganizations: config.contributionHighlights };
  for (const compact of [false, true]) {
    const icons = theme => {
      const svg = renderProfileSvg(sample, { compact, theme });
      assert.ok(svg.includes('Companies') && svg.includes('Open-source projects'));
      assert.doesNotMatch(withoutImages(svg), /class="caption"|Motia|Cerbos/);
      assert.ok(svg.includes('aria-label="Google"') && svg.includes('<title>Google Developer Expert</title>'));
      assert.ok(svg.includes('aria-label="iii"'));
      const sources = [...svg.matchAll(/<image aria-label="([^"]+)" href="([^"]+)"/g)];
      assert.deepEqual(sources.map(m => m[1]), [...config.techStack, ...config.communityRoles.map(item => item.label), ...config.contributionHighlights.map(item => item.label)]);
      for (const [, name, uri] of sources) {
        assert.match(uri, /^data:image\/(svg\+xml|png);base64,/, name);
        if (!uri.includes('svg+xml')) continue;
        const vector = Buffer.from(uri.split(',')[1], 'base64').toString();
        assert.match(vector, /^<svg\b/);
        assert.doesNotMatch(vector, /<script|<foreignObject|\bhref\s*=\s*(?!["']#)|\bon\w+=/i);
      }
      return Object.fromEntries(sources.map(([, label, uri]) => [label, uri]));
    };
    const light = icons('light');
    const dark = icons('dark');
    for (const name of ['Rust', 'GitHub', 'MCP']) assert.ok(light[name] !== dark[name]);
    assert.ok(!renderProfileSvg({ ...data, ecosystemOrganizations: [], communityRoles: [] }, { compact }).includes('Companies'));
  }
});

test('charts use observation dates for horizontal spacing and handle zero and negative growth', () => {
  const start = '2026-11-13';
  const end = '2026-12-13';
  const points = [{ date: start, ownedStars: 10 }, { date: '2026-11-23', ownedStars: 15 }];
  const chart = (history, total) => sparkline(starTrend(history, start, end, total), 0, 0, 300, 60, THEMES.light);
  assert.match(chart(points, 20), /M0.00,60.00 L100.00,30.00 L300.00,0.00/);
  assert.match(chart(points.slice(0, 1), 10), /M0.00,30.00 L300.00,30.00/);
  assert.match(chart(points.slice(0, 1), 5), /M0.00,0.00 L300.00,60.00/);
  assert.equal(chart(points.slice(1), 20), '');
});

test('missing ranks and missing baselines do not produce fake figures', () => {
  const sample = structuredClone(snapshot);
  sample.profile.name = 'Rohit <A & B>';
  sample.ranking.followerWorld.position = null;
  sample.ranking.gitRanks = { world: null, uk: null, comparisons: { india: null } };
  const svg = renderProfileSvg(dashboard(sample, [], []));
  assert.ok(svg.includes('Rohit &lt;A &amp; B&gt;'));
  assert.ok(svg.includes('GitRanks unavailable'));
  assert.doesNotMatch(withoutImages(svg), /NaN|undefined|star-trend|<A & B>|indexed stars|Where my stars would rank|class="rank"|in 30 days/);
});

test('published positions and country comparisons stay distinct, including when one board fails', () => {
  const example = {
    ...data,
    world: { position: 68, stars: 134000 },
    uk: { position: 3, stars: 134000 },
    benchmarks: [
      { label: 'India', entry: { position: 1 } },
      { label: 'China', entry: { position: 8 } },
      { label: 'US', entry: { position: 18 } },
    ],
  };
  for (const compact of [true, false]) {
    const svg = withoutImages(renderProfileSvg(example, { compact }));
    assert.match(svg, /class="rank"[^>]*>#68<.*class="rank"[^>]*>#3<.*GitRanks · 134,000 stars/s);
    assert.match(svg, /Where my stars would rank.*>#1<.*>India<.*>#8<.*>China<.*>#18<.*>US</s);
    const partial = renderProfileSvg({ ...example, uk: null, benchmarks: [{ label: 'US', entry: null }] }, { compact });
    assert.match(partial, />#68</);
    assert.doesNotMatch(partial, />#3<|>#18<|Where my stars would rank/);
  }
});
