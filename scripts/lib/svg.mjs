import { readFileSync } from 'node:fs';
import opentype from 'opentype.js';

const fontBytes = readFileSync(new URL('../../assets/fonts/VT323-Regular.ttf', import.meta.url));
const font = opentype.parse(fontBytes.buffer.slice(fontBytes.byteOffset, fontBytes.byteOffset + fontBytes.byteLength));

export function escapeXml(value) {
  return String(value ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&apos;');
}

export function display(x, y, value, size, color, maxWidth) {
  const fit = Math.min(size, maxWidth / Math.max(1, font.getAdvanceWidth(value, 1)));
  // The font library's SVG formatter can serialize fractional glyph coordinates as NaN.
  const fields = { M: ['x', 'y'], L: ['x', 'y'], Q: ['x1', 'y1', 'x', 'y'], C: ['x1', 'y1', 'x2', 'y2', 'x', 'y'], Z: [] };
  const path = font.getPath(value, x, y, fit).commands.map(command =>
    command.type + fields[command.type].map(key => command[key].toFixed(2)).join(' '),
  ).join(' ');
  return `<path d="${path}" fill="${color}" aria-label="${escapeXml(value)}"/>`;
}

export const number = value => value.toLocaleString('en-US');
export const rank = value => Number.isInteger(value) && value > 0 ? '#' + number(value) : 'N/A';
export const signed = value => (value > 0 ? '+' : '') + number(value);

export function date(iso, year = true) {
  return new Date(iso).toLocaleDateString('en-GB', {
    day: 'numeric', month: 'short', year: year ? 'numeric' : undefined, timeZone: 'UTC',
  });
}

export function text(x, y, value, style = '', anchor = 'start') {
  return `<text x="${x}" y="${y}" class="${style}" text-anchor="${anchor}">${escapeXml(value)}</text>`;
}

export function line(x, y, endX, endY, dash = false) {
  return `<path d="M${x} ${y}L${endX} ${endY}" stroke="currentColor" opacity="${dash ? '.23' : '.42'}" ${dash ? 'stroke-dasharray="3 5"' : ''}/>`;
}

export function impactField(x, y, scale, { ink: INK, blue: BLUE }) {
  const dots = Array.from({ length: 230 }, (_, i) => {
    const angle = i * 2.399963;
    const radius = 48 + (i % 37) * 8.2;
    const cx = 362 + Math.cos(angle) * radius;
    const cy = (256 + Math.sin(angle) * radius * .28 - 155) * .5;
    return `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${.5 + (i % 4) * .25}" opacity="${.16 + (i % 7) * .08}" />`;
  }).join('');
  const ripples = Array.from({ length: 8 }, (_, ring) => {
    const points = Array.from({ length: 80 }, (_, i) => {
      const px = 12 + i * 9;
      const py = (216 + ring * 12 + 28 * Math.sin(i / 12 + ring * .10) + 6 * Math.sin(i / 5) - 155) * .5;
      return `${i ? 'L' : 'M'}${px.toFixed(1)} ${py.toFixed(1)}`;
    }).join(' ');
    return `<path d="${points}" fill="none" stroke="${BLUE}" stroke-width="${ring % 3 ? 1.5 : 2.5}" stroke-dasharray="${ring % 2 ? '1 5' : '16 4 2 5'}" opacity=".84" />`;
  }).join('');
  return `<g transform="translate(${x} ${y}) scale(${scale})" aria-hidden="true"><g fill="${BLUE}">${dots}</g>${ripples}<g transform="translate(553 50) scale(.95)" fill="${INK}"><circle cy="-6" r="4"/><path d="M-3 0L4 0L7 24L4 25L2 13L3 33L9 51L5 53L-1 37L-4 54L-8 53L-4 32L-4 13L-7 25L-10 24Z"/></g></g>`;
}
