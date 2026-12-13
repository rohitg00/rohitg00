export function sparkline(trend, x, y, width, height, { blue, paper }, large = false) {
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
  const end = points.at(-1)[1];
  return `<g class="star-trend" transform="translate(${x} ${y})" fill="${blue}">${large ? `<path d="M0 0H${width} M0 ${height / 2}H${width} M0 ${height}H${width}" stroke="currentColor" opacity=".14" stroke-dasharray="3 6"/>
    <path d="${path} V${height + 10} H0 Z" fill="url(#wash)"/>
    <circle cx="${width}" cy="${end}" r="14" opacity=".15"/>` : ''}
    <path d="${path}" fill="none" stroke="${blue}" stroke-width="${large ? 4 : 3}" stroke-linecap="round" stroke-linejoin="round"/>${large ? `<circle cx="${width}" cy="${end}" r="7" stroke="${paper}" stroke-width="2"/>` : ''}
  </g>`;
}
