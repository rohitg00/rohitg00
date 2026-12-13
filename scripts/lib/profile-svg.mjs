import { radar, sparkline } from './charts.mjs';
import { openSource, techStack } from './logos.mjs';
import { projects } from './projects.mjs';
import { date, display, escapeXml, impactField, line, number, rank, signed, text } from './svg.mjs';
import { THEMES } from './theme.mjs';

function cover({ profile, end, techStack: stack }, layout) {
  const { left, right, compact, palette } = layout;
  const body = [
    text(left, 36, compact ? 'FIG_000 / BUILDER PROFILE' : 'FIG_000 / PUBLIC BUILDER PROFILE', 'section accent'),
    text(right, 36, '@' + profile.login, 'small', 'end'),
    line(left, 52, right, 52),
    techStack(stack, layout),
    display(left - 2, 132, (profile.name || profile.login).toUpperCase(), 102, palette.blue, compact ? 495 : 585),
  ];
  if (compact) {
    body.push(
      text(left, 178, 'Building AI agent infrastructure', 'serif'),
      text(left, 219, 'and developer tools.', 'serif'),
      impactField(17, 227, .69, palette),
      text(left, 407, 'CNCF Ambassador · Docker Captain', 'small'),
      text(left, 438, 'Google Developer Expert', 'small'),
      text(left, 469, 'Platform Engineering Ambassador', 'small'),
    );
  } else {
    body.push(
      text(left, 188, 'Building AI agent infrastructure and developer tools.', 'serif'),
      impactField(606, 67, .65, palette),
      text(left, 232, 'CNCF Ambassador · Docker Captain · Google Developer Expert · Platform Engineering Ambassador', 'small'),
      text(right - 140, 36, date(end) + ' UTC', 'small', 'end'),
    );
  }
  return { body: body.join(''), height: compact ? 496 : 258 };
}

function rankings(data, { left, right, compact, palette }) {
  const { profile, ranking, before, builderIndex } = data;
  const { blue } = palette;
  const output = [text(left, 39, 'FIG_003 / GITHUB WORLD RANKS', 'section'),
    text(compact ? right : 645, 39, 'Estimates', 'small', 'end')];
  const stats = [
    ['FOLLOWERS', ranking.followerWorld.position, before?.followerRank, number(profile.followers) + ' followers'],
    [compact ? 'TOP PROJECT' : 'TOP PROJECT BY STARS', ranking.topProjectWorld.position, before?.topProjectRank, number(ranking.topProjectWorld.measuredValue) + ' stars'],
  ];
  stats.forEach(([label, position, previous, value], i) => {
    const x = i ? (compact ? 283 : 377) : left;
    output.push(
      text(x, 84, label, 'label'),
      display(x - 5, compact ? 183 : 218, rank(position), compact ? 136 : 184, blue, compact ? 226 : 308),
      text(x, compact ? 224 : 260, value, 'body'),
    );
    if (previous && position) {
      const change = previous - position;
      const direction = change > 0 ? 'Up' : 'Down';
      const movement = change ? `${direction} ${Math.abs(change)} ${Math.abs(change) === 1 ? 'place' : 'places'} · 30d` : 'Unchanged · 30d';
      output.push(text(x, compact ? 258 : 296, movement, change ? (change > 0 ? 'up' : 'down') : 'small'));
    }
  });
  if (compact) {
    output.push(line(left, 291, right, 291, true));
  } else {
    output.push(line(685, 24, 685, 300, true));
  }
  const x = compact ? left : 722;
  output.push(
    text(x, compact ? 332 : 39, 'FIG_004 / BUILDER INDEX', 'section'),
    radar(builderIndex.values, compact ? 340 : 901, compact ? 454 : 157, compact ? 70 : 78, compact, palette),
    display(x, compact ? 453 : 304, String(builderIndex.score), compact ? 76 : 69, blue, compact ? 129 : 140),
    text(compact ? x : x + 136, compact ? 490 : 297, '/ 100', 'label'),
    text(compact ? x : right, compact ? 531 : 297, 'Custom score', 'small', compact ? 'start' : 'end'),
  );
  return { body: output.join(''), height: compact ? 568 : 331 };
}

function leaderboards({ world, uk, benchmarks, metrics }, { left, right, compact, palette }) {
  const output = [text(left, 36, 'FIG_005 / GITRANKS BY STARS', 'section')];
  const comparisonX = compact ? left : 540;
  const comparisonY = compact ? 214 : 36;
  if (!compact) output.push(line(503, 22, 503, 160, true));
  else output.push(line(left, 176, right, 176, true));
  output.push(text(comparisonX, comparisonY, 'COUNTRY COMPARISONS', 'section'));
  const published = [{ label: 'World', entry: world }, { label: 'UK', entry: uk }];
  const board = (x, y, step, rows) => {
    rows.forEach(({ label, entry }, i) => {
      const start = x + step * i;
      output.push(text(start, y + 37, label.toUpperCase(), 'label'));
      output.push(display(start, y + 93, rank(entry?.position), 72, palette.blue, step - 16));
    });
  };
  board(left, 36, compact ? 265 : 230, published);
  board(comparisonX, comparisonY, compact ? 180 : 194, benchmarks);
  const scores = published.filter(row => row.entry).map(row => row.entry.stars);
  const indexed = [...new Set(scores)].map(number).join(' / ');
  output.push(
    text(left, 158, indexed ? indexed + ' indexed stars' : 'Rankings unavailable', 'small'),
    text(comparisonX, comparisonY + 122, `Where ${number(metrics.ownedStars)} stars would place`, 'small'),
  );
  return { height: comparisonY + 149, body: output.join('') };
}

function growth(data, { left, right, compact, palette }) {
  const { metrics, profile, trend } = data;
  const { change, percent } = trend;
  const chartX = compact ? left + 5 : 547;
  const y = compact ? 260 : 59;
  const bottom = y + 112;
  const output = [
    text(left, 38, 'FIG_001 / REPOSITORY GROWTH', 'section'),
    display(left - 3, 135, number(metrics.ownedStars), 124, palette.blue, 351),
    text(left + 370, 133, 'stars', 'serif'),
    text(left, 187, `${profile.originalRepositoryCount} repositories · ${number(metrics.ownedForks)} forks`, 'body'),
    text(left, 224, change === null ? 'No 30-day baseline' :
      `${signed(change)} stars${percent === null ? '' : ' (' + percent + '%)'} in 30 days`, change > 0 ? 'up' : change < 0 ? 'down' : 'body'),
  ];
  if (change !== null) {
    output.push(
      line(chartX, bottom + 6, right, bottom + 6, true),
      line(chartX, y + 56, right, y + 56, true),
      line(chartX, y, right, y, true),
      sparkline(trend, chartX, y, right - chartX - 6, 112, palette),
      text(chartX, bottom + 42, `${date(data.start, false)} · ${number(trend.rows[0].stars)}`, 'small'),
      text(right, bottom + 42, `${date(data.end, false)} · ${number(metrics.ownedStars)}`, 'small', 'end'),
    );
  }
  return { height: compact && change !== null ? 442 : 253, body: output.join('') };
}

function activityTotals({ metrics }, { left, compact, palette }) {
  const output = [text(left, 38, `PUBLIC ACTIVITY / ${metrics.windowDays} DAYS`, 'section')];
  const activity = [['Commits', metrics.commits], [compact ? 'PRs' : 'Pull requests', metrics.pullRequests], ['Issues', metrics.issues], ['Reviews', metrics.reviews]];
  activity.forEach(([label, count], i) => {
    const x = left + i * (compact ? 130 : 273);
    output.push(display(x, 93, number(count), compact ? 49 : 57, palette.ink, compact ? 119 : 206));
    output.push(text(x, 125, label, 'small'));
  });
  return { height: 154, body: output.join('') };
}

export function renderProfileSvg(data, { compact = false, theme = 'light' } = {}) {
  const palette = THEMES[theme];
  const { blue, ink, paper, positive, negative } = palette;
  const width = compact ? 540 : 1120;
  const left = compact ? 24 : 36;
  const right = width - left;
  const layout = { left, right, compact, palette, theme };
  let y = 0;
  const blocks = [cover, growth, openSource, rankings, leaderboards, projects, activityTotals].map(render => {
    const { height, body } = render(data, layout);
    if (!height) return '';
    const block = `<g transform="translate(0 ${y})">${body}${line(left, height, right, height)}</g>`;
    y += height;
    return block;
  });
  const height = y + 62;
  const name = escapeXml(data.profile.name || data.profile.login);
  return `<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-labelledby="title description" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" color="${ink}">
  <title id="title">${name} | Public builder profile</title>
  <desc id="description">${number(data.metrics.ownedStars)} stars across ${data.profile.originalRepositoryCount} original public repositories. Open-source work, GitHub ranks, activity and 30-day project growth on ${data.end}.</desc>
  <defs>
    <pattern id="grid" width="15" height="15" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r=".9" fill="${blue}" opacity=".19"/></pattern>
    <pattern id="halftone" width="4" height="4" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1.3" fill="${blue}"/></pattern>
    <style>
      text {fill:${ink}; font: ${compact ? 23 : 20}px Menlo, 'Liberation Mono', monospace}
      .section, .label {font-size:${compact ? 20 : 17}px; font-weight:bold; letter-spacing:.45px}
      .small, .up, .down {font-size:${compact ? 20 : 17}px}
      .brand {font: bold ${compact ? 23 : 21}px 'Helvetica Neue', Arial, sans-serif}
      .caption {font-size:${compact ? 18 : 16}px; opacity:.82}
      .axis {font-size:${compact ? 16 : 14}px}
      .serif {font: ${compact ? 33 : 29}px Georgia, 'Liberation Serif', serif}
      .accent {fill:${blue}}
      .up {fill:${positive}}
      .down {fill:${negative}}
    </style>
  </defs>
  <rect width="100%" height="100%" fill="${paper}"/>
  <rect width="100%" height="100%" fill="url(#grid)"/>
  ${blocks.join('\n  ')}
  ${text(left, y + 39, 'PUBLIC GITHUB DATA', 'small')}
  ${text(right, y + 39, date(data.end) + ' UTC', 'small', 'end')}
  <path d="M0 ${height - 3}H${width}" stroke="${blue}" stroke-width="6"/>
</svg>`;
}
