import { sparkline } from './charts.mjs';
import { landscape } from './landscape.mjs';
import { openSource, techStack } from './logos.mjs';
import { projects } from './projects.mjs';
import { changeStyle, date, display, escapeXml, icon, line, number, rank, signed, text } from './svg.mjs';
import { THEMES } from './theme.mjs';

function cover({ profile, techStack: stack }, layout) {
  const { left, compact, palette, width } = layout;
  const height = compact ? 349 : 270;
  const [first, ...rest] = (profile.name || profile.login).split(' ');
  const surname = rest.length ? ` <tspan class="surname">${escapeXml(rest.join(' '))}</tspan>` : '';
  return {
    height,
    body: `<svg width="${width}" height="${height}" overflow="hidden">
      <rect width="100%" height="100%" fill="${palette.tint}"/>
      ${landscape(layout)}
      <text x="${left - 3}" y="${compact ? 73 : 103}" class="name">${escapeXml(first)}${surname}<tspan fill="${palette.blue}">.</tspan></text>
      ${text(left, compact ? 123 : 147, 'I build developer tools for AI agents.', 'intro')}
      ${techStack(stack, layout)}
    </svg>`,
  };
}

function growth({ metrics, profile, trend, start, end }, { left, right, compact, palette }) {
  const { change, percent } = trend;
  const label = `Stars across ${number(profile.originalRepositoryCount)} repositories`;
  const body = [
    icon(left, 31, 29, 'M12 2l3 6.5 7 1-5 5 1.2 7L12 18l-6.2 3.5L7 14.5l-5-5 7-1z', palette.blue),
    text(left + 41, 55, label, 'label'),
    text(left - 3, 143, number(metrics.ownedStars), 'total'),
  ];
  if (change === null) return { body: body.join(''), height: 190 };
  const x = left + (compact ? 281 : 316);
  body.push(
    text(x, 112, signed(change) + (percent === null ? '' : ` (${percent}%)`), 'delta ' + changeStyle(change)),
    text(x, 142, 'in 30 days', 'small muted'),
    sparkline(trend, left + 3, 178, right - left - 16, 119, palette, true),
    text(left, 339, `${date(start, false)} · ${number(trend.rows[0].stars)}`, 'small muted'),
    text(right, 339, `${date(end, false)} · ${number(metrics.ownedStars)}`, 'small muted', 'end'),
  );
  return { body: body.join(''), height: 393 };
}

const symbols = {
  Followers: 'M9 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21v-1q0-5 7-5t7 5v1M16 4a4 4 0 0 1 0 8M18 15q4 1 4 6',
  Forks: 'M5 8a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM19 8a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM5 8v1q0 3 3 3h8q3 0 3-3V8M12 12v5m0 5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z',
  Commits: 'M7 12H2m20 0h-5M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10z',
  'Pull requests': 'M5 8a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM5 8v8a2.5 2.5 0 1 0 .01 0M19 16a2.5 2.5 0 1 0 .01 0M19 16V9q0-3-3-3h-5m3-3-3 3 3 3',
  Issues: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zM12 10.8a1.2 1.2 0 1 0 0 2.4 1.2 1.2 0 1 0 0-2.4',
  Reviews: 'M5 3h14q2 0 2 2v10q0 2-2 2H9l-6 5V5q0-2 2-2zM8 10l3 3 5-6',
};

function overview({ world, uk, benchmarks, metrics, profile }, { left, right, compact, palette }) {
  const comparisons = benchmarks.filter(({ entry }) => entry);
  const extra = comparisons.length ? 146 : 0;
  const height = compact ? 572 + extra : 806;
  const x = left + 29;
  const end = right - 29;
  const middle = (left + right) / 2;
  const body = [
    `<rect x="${left}" width="${right - left}" height="${height}" rx="22" fill="${palette.tint}"/>`,
    text(x, 49, 'Star rankings', 'subheading'),
  ];
  const ranks = [['Worldwide', world], [compact ? 'United Kingdom' : 'UK', uk]];
  ranks.forEach(([label, entry], i) => {
    const start = i ? middle + 23 : x;
    body.push(entry ? text(start - 3, 126, rank(entry.position), 'rank') : text(start, 122, 'Unavailable', 'small muted'),
      text(start, 166, label, 'small'));
  });
  const indexed = [...new Set([world?.stars, uk?.stars].filter(Number.isInteger))];
  const source = indexed.length === 1 ? `GitRanks · ${number(indexed[0])} stars` : 'Ranked by GitRanks';
  body.push(
    text(x, 198, indexed.length ? source : 'GitRanks unavailable', 'small muted'),
    line(x, 227, end, 227),
  );
  if (comparisons.length) {
    body.push(text(x, 267, 'Where my stars would rank', 'small'));
    comparisons.forEach(({ label, entry }, i) => {
      const center = x + (i + .5) * (end - x) / comparisons.length;
      body.push(text(center, 315, rank(entry.position), 'comparison', 'middle'),
        text(center, 345, label, 'small muted', 'middle'));
    });
    body.push(line(x, 373, end, 373));
  }
  function row(label, value, y) {
    return icon(x, y - 20, 25, symbols[label], palette.muted)
      + text(x + 39, y, label, 'small')
      + text(end, y, number(value), 'value', 'end');
  }
  const counts = [['Followers', profile.followers], ['Forks', metrics.ownedForks]];
  const activity = [['Commits', metrics.commits], ['Pull requests', metrics.pullRequests], ['Issues', metrics.issues], ['Reviews', metrics.reviews]];
  if (compact) {
    [...counts, ...activity].forEach(([label, value], i) => {
      const column = i % 2 ? middle + 23 : x;
      const y = [272, 420, 508][Math.floor(i / 2)] + extra;
      body.push(text(column, y, label, 'small muted'), text(column, y + 33, number(value), 'value'));
    });
    body.push(line(x, 330 + extra, end, 330 + extra), text(x, 376 + extra, 'Public activity', 'subheading'),
      text(end, 376 + extra, `${metrics.windowDays} days`, 'small muted', 'end'));
  } else {
    const step = comparisons.length ? 46 : 63;
    const divider = comparisons.length ? 497 : 422;
    counts.forEach(([label, value], i) => body.push(row(label, value, divider - 40 - (1 - i) * step)));
    body.push(line(x, divider, end, divider), text(x, divider + 49, 'Public activity', 'subheading'),
      text(x, divider + 81, `Past ${metrics.windowDays} days`, 'small muted'));
    activity.forEach(([label, value], i) => body.push(row(label, value, height - 45 - (3 - i) * step)));
  }
  return { body: body.join(''), height };
}

function content(data, layout) {
  const { compact, left, right } = layout;
  const main = { ...layout, right: compact ? right : 710 };
  const chart = growth(data, main);
  const list = projects(data, main);
  const stats = overview(data, { ...layout, left: compact ? left : 756 });
  const statsY = compact ? chart.height + list.height + 25 : 33;
  return {
    height: Math.max(chart.height + list.height, statsY + stats.height) + 38,
    body: chart.body
      + `<g transform="translate(0 ${chart.height})">${list.body}</g>`
      + `<g transform="translate(0 ${statsY})">${stats.body}</g>`,
  };
}

export function renderProfileSvg(data, { compact = false, theme = 'light' } = {}) {
  const palette = THEMES[theme];
  const { blue, ink, paper, muted, positive, negative } = palette;
  const width = compact ? 540 : 1120;
  const left = compact ? 24 : 44;
  const right = width - left;
  const layout = { width, left, right, compact, palette, theme };
  let y = 0;
  const blocks = [cover, content, openSource].map(render => {
    const { height, body } = render(data, layout);
    if (!height) return '';
    const block = `<g transform="translate(0 ${y})">${body}</g>`;
    y += height;
    return block;
  });
  const height = y + 69;
  const name = escapeXml(data.profile.name || data.profile.login);
  const roles = (data.communityRoles ?? []).map(item => escapeXml(item.role)).join(', ');
  return `<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-labelledby="title description" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" color="${ink}">
  <title id="title">${name} on GitHub</title>
  <desc id="description">${roles ? roles + '. ' : ''}${number(data.metrics.ownedStars)} stars across ${data.profile.originalRepositoryCount} original public repositories. Project growth, star rankings, public activity and open-source contributions on ${data.end}.</desc>
  <defs>
    <linearGradient id="wash" x1="0" y1="0" x2="0" y2="1">
      <stop stop-color="${blue}" stop-opacity=".22"/>
      <stop offset="1" stop-color="${blue}" stop-opacity=".015"/>
    </linearGradient>
    <style>
      text {fill:${ink};font:400 ${compact ? 24 : 21}px 'Helvetica Neue',Arial,sans-serif;font-variant-numeric:tabular-nums}
      .name {font-weight:700;font-size:${compact ? 60 : 74}px;letter-spacing:-3px}
      .surname {font-family:Georgia,'Liberation Serif',serif;font-style:italic;font-weight:400;letter-spacing:-2px}
      .rank {fill:${blue};font-size:68px;font-weight:700;letter-spacing:-3px}
      .comparison {font-weight:600;font-size:36px;letter-spacing:-1px}
      .intro {font-size:${compact ? 26 : 28}px;letter-spacing:-.6px}
      .total {font-size:${compact ? 72 : 80}px;letter-spacing:-3px;font-weight:700}
      .heading {font-size:${compact ? 34 : 32}px;font-weight:700;letter-spacing:-1px}
      .subheading {font-size:${compact ? 29 : 26}px;font-weight:700;letter-spacing:-.6px}
      .label {font-weight:500;font-size:${compact ? 25 : 23}px;letter-spacing:-.3px}
      .brand {font-size:${compact ? 22 : 20}px;letter-spacing:-.4px}
      .small {font-size:${compact ? 22 : 19}px}
      .project {font-size:${compact ? 25 : 22}px;letter-spacing:-.45px;font-weight:500}
      .delta, .value {font-size:${compact ? 25 : 23}px;letter-spacing:-.5px;font-weight:600}
      .muted {fill:${muted}}
      .up {fill:${positive}}
      .down {fill:${negative}}
    </style>
  </defs>
  <rect width="100%" height="100%" fill="${paper}"/>
  ${blocks.join('\n  ')}
  ${display(left, y + 46, '@' + data.profile.login, compact ? 35 : 32, blue, 190)}
  ${text(right, y + 43, date(data.end), 'small muted', 'end')}
</svg>`;
}
