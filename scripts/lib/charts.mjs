import { text } from './svg.mjs';

export function sparkline(trend, x, y, width, height, { blue }) {
  if (trend.change === null) return '';
  const { rows } = trend;
  const start = Date.parse(rows[0].date);
  const duration = Date.parse(rows.at(-1).date) - start;
  const stars = rows.map(row => row.stars);
  const low = Math.min(...stars);
  const range = Math.max(...stars) - low;
  const points = rows.map(row => {
    const dx = width * (Date.parse(row.date) - start) / duration;
    const dy = range ? height * (1 - (row.stars - low) / range) : height / 2;
    return [dx.toFixed(2), dy.toFixed(2)];
  });
  const path = 'M' + points.map(point => point.join(',')).join(' L');
  return `<g transform="translate(${x} ${y})" fill="${blue}">
    <path d="${path} V${height + 6} H0 Z" opacity=".10"/>
    <path d="${path}" fill="none" stroke="${blue}" stroke-width="3" stroke-linejoin="round"/>
    <circle cx="${width}" cy="${points.at(-1)[1]}" r="5"/>
  </g>`;
}

export function radar(values, cx, cy, radius, compact, { blue }) {
  const axes = ['creation', 'shipping', 'collaboration', 'maintenance', 'community'];
  const point = (i, scale) => {
    const angle = -Math.PI / 2 + i * Math.PI * 2 / axes.length;
    return [cx + Math.cos(angle) * radius * scale, cy + Math.sin(angle) * radius * scale]
      .map(n => n.toFixed(1)).join(',');
  };
  const rings = [.25, .5, .75, 1].map(scale =>
    `<polygon points="${axes.map((_, i) => point(i, scale)).join(' ')}"/>`).join('');
  const rays = axes.map((_, i) => `<path d="M${cx} ${cy}L${point(i, 1)}"/>`).join('');
  const scores = axes.map((key, i) => point(i, values[key] / 100)).join(' ');
  const labels = [
    [cx, cy - radius - 10, 'CREATION', 'middle'],
    [cx + radius + 9, cy - 15, 'SHIPPING', 'start'],
    [cx + radius * .8, cy + radius + 12, compact ? 'COLLAB.' : 'COLLABORATION', 'middle'],
    [cx - radius * .8, cy + radius + 12, compact ? 'MAINT.' : 'MAINTENANCE', 'middle'],
    [cx - radius - 9, cy - 15, 'COMMUNITY', 'end'],
  ];
  return `<g fill="none" stroke="${blue}" opacity=".42">${rings}${rays}</g>
    <polygon points="${scores}" fill="url(#halftone)" stroke="${blue}" stroke-width="2"/>
    <circle cx="${cx}" cy="${cy}" r="3" fill="currentColor"/>
    ${labels.map(([x, y, label, anchor]) => text(x, y, label, 'axis', anchor)).join('')}`;
}
