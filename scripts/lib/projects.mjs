import { sparkline } from './charts.mjs';
import { date, display, escapeXml, line, number, signed, text } from './svg.mjs';

function changeColor(change, palette) {
  if (change > 0) return palette.positive;
  if (change < 0) return palette.negative;
  return palette.ink;
}

function languages(repo, x, y, width) {
  if (!repo.languages.length) return text(x, y + 20, 'No language data', 'small');
  const top = repo.languages.slice(0, 2);
  let offset = 0;
  const bars = top.map(lang => {
    const start = x + offset;
    const size = width * lang.percentage / 100;
    offset += size;
    return `<rect x="${start}" y="${y}" width="${size}" height="8" fill="${escapeXml(lang.color)}"/>`;
  });
  const legend = top.map((lang, i) => {
    const left = x + i * width / 2;
    const share = ` ${lang.percentage}%`;
    const room = 18 - share.length;
    const name = lang.name.length > room ? lang.name.slice(0, room - 1) + '…' : lang.name;
    const label = name + share;
    return `<circle cx="${left + 5}" cy="${y + 30}" r="5" fill="${escapeXml(lang.color)}"/>`
      + text(left + 17, y + 36, label, 'small');
  });
  return `<rect x="${x}" y="${y}" width="${width}" height="8" fill="currentColor" opacity=".26"/>`
    + bars.join('') + legend.join('');
}

export function projects(data, layout) {
  const { compact, left, right, palette } = layout;
  const { ink } = palette;
  const step = compact ? 223 : 129;
  const top = compact ? 96 : 84;
  const cells = compact ? [left, 158, 296] : [498, 626, 754];
  const labels = ['STARS', 'FORKS', 'NET 30D'];
  const output = [
    text(left, 36, 'FIG_005 / TOP REPOSITORIES', 'section'),
    text(compact ? left : right, compact ? 69 : 36, `Star growth · ${date(data.start, false)} to ${date(data.end, false)}`, 'small', compact ? 'start' : 'end'),
  ];
  if (!compact) {
    output.push(text(left, 75, 'PROJECT / TOP LANGUAGES BY SIZE', 'small'));
    labels.forEach((label, i) => output.push(text(cells[i], 75, label, 'small')));
    output.push(text(902, 75, '30-DAY TREND', 'small'));
  }
  data.projects.forEach((repo, index) => {
    const y = top + index * step;
    const { trend } = repo;
    const values = [number(repo.stars), number(repo.forks), trend.change === null ? 'N/A' : signed(trend.change)];
    output.push(line(left, y, right, y, true));
    output.push(display(left, y + 39, repo.name, compact ? 41 : 36, ink, compact ? 490 : 429));
    output.push(languages(repo, left, y + (compact ? 162 : 64), compact ? 490 : 424));
    values.forEach((value, i) => {
      if (compact) output.push(text(cells[i], y + 78, labels[i], 'small'));
      const color = i === 2 ? changeColor(trend.change, palette) : ink;
      output.push(display(cells[i], y + (compact ? 119 : 66), value, compact ? 44 : 43, color, compact ? 117 : 115));
    });
    if (trend.percent !== null) {
      const percent = (trend.change > 0 ? '+' : '') + trend.percent + '%';
      output.push(text(cells[2], y + (compact ? 148 : 99), percent, 'small'));
    }
    output.push(sparkline(trend, compact ? 410 : 902, y + (compact ? 84 : 34), compact ? 99 : 174, compact ? 48 : 56, palette));
  });
  return { height: top + step * data.projects.length, body: output.join('') };
}

export function ecosystem(data, { compact, left, right, palette }) {
  const { blue } = palette;
  const output = [text(left, 36, 'FIG_006 / TECH STACK', 'section')];
  const chips = data.techStack;
  const gap = compact ? 10 : 16;
  let y = 55;
  const columns = compact ? 3 : chips.length;
  chips.forEach((label, index) => {
    const i = index % columns;
    if (index && i === 0) y += 62;
    const count = Math.min(columns, chips.length - index + i);
    const width = (right - left + gap) / count - gap;
    const x = left + i * (width + gap);
    output.push(`<rect x="${x}" y="${y}" width="${width}" height="50" fill="none" stroke="${blue}" opacity=".72"/>`);
    output.push(display(x + 12, y + 36, label, 35, blue, width - 24));
  });
  y += 99;
  output.push(text(left, y, 'OPEN SOURCE & COMMUNITY ROLES', 'small'));
  const names = { microsoft: 'Microsoft', cncf: 'CNCF', docker: 'Docker', kubernetes: 'Kubernetes', modelcontextprotocol: 'MCP', 'iii-hq': 'iii' };
  const orgs = data.ecosystemOrganizations;
  const cols = compact ? 4 : orgs.length;
  orgs.forEach((org, index) => {
    const i = index % cols;
    if (index && i === 0) y += 103;
    const count = Math.min(cols, orgs.length - index + i);
    const x = left + (i + .5) * (right - left) / count;
    if (org.avatarDataUri) {
      output.push(`<rect x="${x - 27}" y="${y + 18}" width="54" height="54" fill="#ffffff" stroke="${blue}"/>
        <image href="${escapeXml(org.avatarDataUri)}" x="${x - 22}" y="${y + 23}" width="44" height="44"/>`);
    }
    output.push(text(x, y + 97, org.displayName ?? names[org.login] ?? org.login, 'small', 'middle'));
  });
  return { height: y + 125, body: output.join('') };
}
