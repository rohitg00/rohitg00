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

export function line(x, y, endX, endY) {
  return `<path d="M${x} ${y}L${endX} ${endY}" stroke="currentColor" opacity=".13"/>`;
}

export function icon(x, y, size, path, color) {
  return `<g aria-hidden="true" transform="translate(${x} ${y}) scale(${size / 24})" fill="none" stroke="${color}" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="${path}"/></g>`;
}

export function changeStyle(change) {
  return change > 0 ? 'up' : change < 0 ? 'down' : 'muted';
}
