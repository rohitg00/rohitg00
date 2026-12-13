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
