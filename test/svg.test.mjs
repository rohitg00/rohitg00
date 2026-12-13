import assert from 'node:assert/strict';
import test from 'node:test';

import { renderProfileSvg } from '../scripts/lib/profile-svg.mjs';
import { THEMES } from '../scripts/lib/theme.mjs';

const snapshot = {
  profile: { login: 'rohitg00', name: 'Rohit Ghumare', originalRepositoryCount: 104 },
  metrics: { ownedStars: 135152 },
  generatedAt: '2026-12-13T12:00:00Z',
};
const history = [
  { date: '2026-11-12', ownedStars: 10 },
  { date: '2026-11-13', ownedStars: 129929 },
  { date: '2026-11-23', ownedStars: 131490 },
  { date: '2026-12-13', ownedStars: 2 },
  { date: '2026-12-14', ownedStars: 1 },
];

test('both sizes preserve text, geometry and a single 30-day trend across themes', () => {
  for (const compact of [true, false]) {
    const light = renderProfileSvg(snapshot, history, { compact });
    const dark = renderProfileSvg(snapshot, history, { compact, theme: 'dark' });
    assert.equal(light.replaceAll(/#[a-f\d]{6}/gi, ''), dark.replaceAll(/#[a-f\d]{6}/gi, ''));
    for (const color of Object.values(THEMES.dark)) assert.ok(dark.includes(color));
    assert.ok(light.includes(compact ? 'width="560"' : 'width="1140"'));
    assert.match(light, /aria-label="Rohit Ghumare"/);
    assert.match(light, /135,152/);
    assert.match(light, /104 repositories/);
    assert.match(light, /13 Nov to 13 Dec 2026/);
    assert.match(light, /\+5,223 stars/);
    assert.equal(light.match(/stroke-linejoin="round"/g).length, 1);
    assert.doesNotMatch(light, /NaN|Infinity|undefined|SELECTED CONTRIBUTIONS|GITRANKS|RANK|<script|href=/i);
  }
});

test('the horizontal scale uses actual dates, including gaps', () => {
  const svg = renderProfileSvg(snapshot, history);
  assert.match(svg, /M0.00,46.00 L98.67,[\d.]+ L296.00,0.00/);
});

test('the chart handles a short history, a decrease, and no movement', () => {
  for (const compact of [true, false]) {
    const empty = renderProfileSvg(snapshot, [], { compact });
    assert.doesNotMatch(empty, /NaN|Infinity|undefined|stroke-linejoin="round"/);
    for (const [ownedStars, expected] of [[136152, '-1,000 stars'], [135152, '0 stars']]) {
      const svg = renderProfileSvg(snapshot, [{ date: '2026-12-09', ownedStars }], { compact });
      assert.ok(svg.includes(expected));
      assert.match(svg, /9 Dec to 13 Dec 2026/);
      assert.doesNotMatch(svg, /NaN|Infinity|undefined/);
    }
  }
});

test('profile names are escaped in the SVG title and labels', () => {
  const svg = renderProfileSvg({ ...snapshot, profile: { ...snapshot.profile, name: 'Rohit <A & B>' } });
  assert.match(svg, /Rohit &lt;A &amp; B&gt;/);
  assert.doesNotMatch(svg, /<A & B>/);
});
