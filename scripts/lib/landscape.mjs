// Plot L(x,y) = 0.6x² + (y + 0.38 sin(3x))² and take steps along its negative gradient.
function point(x, y) {
  const loss = 0.6 * x * x + (y + 0.38 * Math.sin(3 * x)) ** 2;
  return `${(196 * x - 68 * y).toFixed(2)},${(32 * x + 56 * y - 84 * loss).toFixed(2)}`;
}

export function landscape({ blue, accent, paper }) {
  const steps = 32;
  const axis = Array.from({ length: steps + 1 }, (_, i) => 2 * i / steps - 1);
  const rows = axis.map(y => axis.map(x => point(x, y)));
  const mesh = rows.slice(1).map((row, i) => {
    const back = rows[i];
    const fill = `M${back.join(' L')} L${row.toReversed().join(' L')} Z`;
    const cross = row.map((p, j) => `M${back[j]} L${p}`).join(' ');
    return `<path d="${fill}" fill="${paper}"/>
      <path d="${fill}" fill="${blue}" fill-opacity=".065"/>
      <path d="M${back.join(' L')} ${cross}" stroke="${blue}" fill="none" stroke-opacity=".74"/>`;
  });
  let x = -0.7, y = -0.95;
  const path = [point(x, y)];
  for (let i = 0; i < 12; i++) {
    const dy = 2 * (y + 0.38 * Math.sin(3 * x));
    const dx = 1.2 * x + dy * 1.14 * Math.cos(3 * x);
    x -= 0.12 * dx;
    y -= 0.12 * dy;
    path.push(point(x, y));
  }
  return `<g stroke-width="1">
    ${mesh.join('\n')}
    <path d="M${rows.at(-1).join(' L')}" stroke="${blue}" fill="none"/>
    <path d="M${path.join(' L')}" stroke="${paper}" stroke-width="6" fill="none"/>
    <path d="M${path.join(' L')}" stroke="${accent}" stroke-width="3" fill="none"/>
    ${path.map((p, i) => `<circle transform="translate(${p})" r="${i === 0 || i === path.length - 1 ? 6 : 3.5}" fill="${accent}" stroke="${paper}" stroke-width="1.5"/>`).join('')}
  </g>`;
}
