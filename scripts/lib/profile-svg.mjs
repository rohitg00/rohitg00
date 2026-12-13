import { landscape } from './landscape.mjs';
import { display, escapeXml } from './svg.mjs';
import { THEMES } from './theme.mjs';

const number = value => value.toLocaleString('en-US');
const shortDate = iso => new Date(iso).toLocaleDateString('en-GB', {
  day: 'numeric', month: 'short', timeZone: 'UTC',
});

function trend(snapshot, history, { ink, blue }, compact) {
  const end = snapshot.generatedAt.slice(0, 10);
  const start = new Date(Date.parse(end) - 30 * 86_400_000).toISOString().slice(0, 10);
  const current = snapshot.metrics.ownedStars;
  const rows = history.filter(row => row.date >= start && row.date < end && Number.isFinite(row.ownedStars));
  rows.push({ date: end, ownedStars: current });
  const first = rows[0];
  if (first.date === end) return '';
  const delta = current - first.ownedStars;
  const range = rows.map(row => row.ownedStars);
  const min = Math.min(...range);
  const span = Math.max(...range) - min;
  const width = compact ? 170 : 296;
  const points = rows.map(row => {
    const x = width * (Date.parse(row.date) - Date.parse(first.date)) / (Date.parse(end) - Date.parse(first.date));
    const y = span ? 46 - 46 * (row.ownedStars - min) / span : 23;
    return [x.toFixed(2), y.toFixed(2)];
  });
  const path = points.map(p => p.join(',')).join(' L');
  return `<g transform="translate(${compact ? '34 642' : '510 329'})">
    <path d="M${path} V52 H0Z" fill="${blue}" fill-opacity=".10"/>
    <path d="M${path}" stroke="${blue}" stroke-width="3" stroke-linejoin="round" fill="none"/>
    <circle cx="${width}" cy="${points.at(-1)[1]}" r="5" fill="${blue}"/>
    <text x="${width + 32}" y="19" font-size="${compact ? 26 : 23}" fill="${blue}" font-weight="bold">${delta > 0 ? '+' : ''}${number(delta)} stars</text>
    <text x="${width + 32}" y="51" font-size="${compact ? 21 : 20}" fill="${ink}">${shortDate(first.date)} to ${shortDate(end)} ${end.slice(0, 4)}</text>
  </g>`;
}

export function renderProfileSvg(snapshot, history = [], { compact = false, theme = 'light' } = {}) {
  const palette = THEMES[theme];
  const { ink, blue, paper } = palette;
  const width = compact ? 560 : 1140;
  const height = compact ? 726 : 412;
  const left = compact ? 32 : 44;
  const name = snapshot.profile.name || snapshot.profile.login;
  const total = number(snapshot.metrics.ownedStars);
  const repos = number(snapshot.profile.originalRepositoryCount);
  const rail = compact ? 529 : 299;
  return `<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-labelledby="title description" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <title id="title">${escapeXml(name)}</title>
  <desc id="description">Gradient descent on a loss surface. ${total} stars across ${repos} original public repositories on ${snapshot.generatedAt.slice(0, 10)}.</desc>
  <defs>
    <pattern id="grid" width="16" height="16" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r=".95" fill="${blue}" opacity=".22"/></pattern>
  </defs>
  <rect width="100%" height="100%" fill="${paper}"/>
  <rect width="100%" height="${rail}" fill="url(#grid)"/>
  <g fill="${ink}" font-family="Georgia, 'Times New Roman', 'Liberation Serif', serif" font-size="${compact ? 31 : 33}">
    ${display(left - 3, compact ? 91 : 123, name, compact ? 92 : 101, blue, compact ? 500 : 565)}
    <text x="${left}" y="${compact ? 144 : 188}">I build tools for coding agents</text>
    <text x="${left}" y="${compact ? 184 : 230}">and teach AI from scratch.</text>
  </g>
  <g transform="translate(${compact ? '280 462' : '844 254'}) scale(.92)">${landscape(palette)}</g>
  <path d="M${left} ${rail} H${width - left}" stroke="${blue}" opacity=".5"/>
  <g font-family="'Liberation Mono', Menlo, monospace" fill="${ink}">
    ${display(left, rail + 68, total, 70, blue, 226)}
    <text x="${left + 222}" y="${rail + 48}" font-size="${compact ? 25 : 22}">stars across</text>
    <text x="${left + 222}" y="${rail + 79}" font-size="${compact ? 25 : 22}">${repos} repositories</text>
    ${trend(snapshot, history, palette, compact)}
  </g>
</svg>`;
}
