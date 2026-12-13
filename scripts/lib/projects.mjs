import { sparkline } from './charts.mjs';
import { changeStyle, display, escapeXml, icon, line, number, signed, text } from './svg.mjs';

const book = 'M12 6Q8 3 2 4v15q6-1 10 2 4-3 10-2V4q-6-1-10 2v15';
const names = new Map([
  ['ai-engineering-from-scratch', ['AI Engineering from Scratch', book]],
  ['agentmemory', ['AgentMemory', 'M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5']],
  ['pro-workflow', ['Pro Workflow', 'M4 3h16q2 0 2 2v14q0 2-2 2H4q-2 0-2-2V5q0-2 2-2zM6 8l4 4-4 4M13 16h5']],
  ['awesome-claude-code-toolkit', ['Claude Code Toolkit', 'M3 7h18v14H3zM8 7V4q0-1 1-1h6q1 0 1 1v3M3 13h18M8 11v4m8-4v4']],
  ['DevOps_Books', ['DevOps Books', 'M3 4h5v16H3zM8 6h5v14H8zM13 5l4-1 5 15-4 1z']],
]);

export function projects({ projects }, { compact, left, right, palette }) {
  const cells = [
    text(left, 36, 'Top projects', 'heading'),
    text(right, 36, compact ? 'Past 30 days' : '30 days', 'small muted', 'end'),
  ];
  if (!compact) cells.push(text(right - 116, 36, 'Stars', 'small muted', 'end'));
  const step = compact ? 104 : 78;
  projects.forEach(({ name, stars, trend }, i) => {
    const [title, symbol = book] = names.get(name) ?? [];
    const shortName = name.length > 26 ? name.slice(0, 23) + '...' : name;
    const y = 58 + i * step;
    const x = left + (compact ? 48 : 44);
    const change = trend.change === null ? '' : signed(trend.change);
    const color = changeStyle(trend.change);
    cells.push(line(left, y, right, y),
      `<g aria-label="${escapeXml(name)}">`,
      icon(left, y + (compact ? 19 : 25), compact ? 31 : 28, symbol, palette.blue),
      title ? text(x, y + (compact ? 44 : 47), title, 'project')
        : display(x, y + 46, shortName, compact ? 35 : 30, palette.ink, compact ? 435 : 288));
    if (compact) {
      cells.push(text(x, y + 80, number(stars) + ' stars', 'small muted'),
        text(x + 167, y + 80, change, 'delta ' + color),
        sparkline(trend, right - 99, y + 60, 96, 23, palette));
    } else {
      cells.push(sparkline(trend, right - 313, y + 25, 89, 28, palette),
        text(right - 116, y + 47, number(stars), 'value', 'end'),
        text(right, y + 47, change, 'value ' + color, 'end'));
    }
    cells.push('</g>');
  });
  return { height: 58 + projects.length * step, body: cells.join('') };
}
