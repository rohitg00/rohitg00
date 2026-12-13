// Each ridge is a series of cubic curves. The contours drift towards a second
// silhouette, so the line spacing changes with the slope of the hill.
function ridge(top, base, count, opacity, { blue, tint }) {
  const contour = t => {
    const points = top.map((n, i) => (n + (base[i] - n) * t).toFixed(1));
    return `M${points[0]} ${points[1]} C${points.slice(2).join(' ')}`;
  };
  const strokes = Array.from({ length: count }, (_, i) => contour(i / count));
  return `<path d="${strokes[0]} V300 H0 Z" fill="${tint}"/>
    <path d="${strokes.join(' ')}" fill="none" stroke="${blue}" stroke-width="1.5" opacity="${opacity}"/>`;
}

export function landscape({ compact, palette }) {
  const { blue, ink, tint } = palette;
  const horizon = ridge(
    [0,245, 142,259, 206,88, 335,143, 474,204, 557,65, 780,83],
    [0,310, 150,310, 242,197, 365,221, 485,249, 629,139, 780,169],
    15, .34, palette,
  );
  const hills = ridge(
    [0,230, 177,182, 244,295, 419,159, 527,75, 622,238, 780,165],
    [0,315, 161,319, 257,297, 418,254, 558,216, 628,333, 780,213],
    24, .72, palette,
  );
  const foreground = ridge(
    [0,274, 165,315, 318,190, 452,211, 607,235, 658,111, 780,126],
    [0,344, 134,337, 306,320, 493,327, 611,332, 702,284, 780,308],
    32, 1, palette,
  );
  const transform = compact ? 'translate(35 171) scale(.66)' : 'translate(350 0)';
  return `<defs>
    <linearGradient id="mist"><stop stop-color="white" stop-opacity="0"/><stop offset=".44" stop-color="white"/></linearGradient>
    <mask id="sky"><rect width="780" height="300" fill="url(#mist)"/></mask>
    <pattern id="grain" width="8" height="8" patternUnits="userSpaceOnUse">
      <circle cx="2" cy="2" r="1" fill="${blue}" opacity=".18"/>
    </pattern>
  </defs>
  <g aria-hidden="true" transform="${transform}" mask="url(#sky)">
    <rect width="780" height="300" fill="url(#grain)"/>
    <circle cx="510" cy="113" r="70" fill="${blue}"/>
    <path stroke="${tint}" stroke-width="3" d="M438 116h144M438 126h144M438 136h144M438 146h144M438 156h144"/>
    <path transform="translate(0 ${compact ? 18 : 0})" fill="none" stroke="${ink}" stroke-width="2.5" stroke-linecap="round" d="M331 78q8 0 12 6 2-6 10-9M361 61q6 0 9 4 2-4 7-6M378 88q5-1 8 3 3-5 9-6"/>
    ${horizon}${hills}${foreground}
    <g transform="translate(641 122) scale(.82)" fill="${ink}">
      <circle cy="-6" r="5"/>
      <path d="M-4 0Q0-2 5 0L10 22 7 23 4 12 5 30 9 48 4 50 0 31-4 55-10 58-5 30-5 12-9 25-12 24Z"/>
    </g>
  </g>`;
}
