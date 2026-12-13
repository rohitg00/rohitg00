import { readFileSync } from 'node:fs';

import { escapeXml, line, text } from './svg.mjs';

const files = {
  Python: 'python.svg',
  TypeScript: 'typescript.svg',
  Rust: { light: 'rust.svg', dark: 'rust_dark.svg' },
  Kubernetes: 'kubernetes.svg',
  MCP: { light: 'model-context-protocol-light.svg', dark: 'model-context-protocol-dark.svg' },
  GitHub: { light: 'github_light.svg', dark: 'github_dark.svg' },
  Microsoft: 'microsoft.svg',
  Docker: 'docker.svg',
  Chainguard: 'chainguard.png',
  Cerbos: 'cerbos.png',
  Motia: 'motia.png',
  CNCF: 'cncf.png',
  OWASP: 'owasp.png',
  agentgateway: 'agentgateway.svg',
  'Hermes Agent': 'hermes.png',
  npmx: 'npmx.png',
};

const sources = new Map();

function logoSource(label, theme) {
  const entry = files[label];
  const file = typeof entry === 'string' ? entry : entry?.[theme];
  if (!file) throw new Error(`Missing logo for ${label}`);
  if (!sources.has(file)) {
    const bytes = readFileSync(new URL(`../../assets/logos/${file}`, import.meta.url));
    const mime = file.endsWith('.svg') ? 'image/svg+xml' : 'image/png';
    sources.set(file, `data:${mime};base64,${bytes.toString('base64')}`);
  }
  return sources.get(file);
}

function logo(label, theme, x, y, size) {
  const source = logoSource(label, theme);
  const name = escapeXml(label);
  const needsBacking = source.startsWith('data:image/png') || label === 'agentgateway';
  const inset = needsBacking ? 3 : 0;
  const frame = !inset ? '' : `<rect x="${x - size / 2}" y="${y}" width="${size}" height="${size}" fill="#ffffff" rx="5"/>`;
  return frame + `<image aria-label="${name}" href="${escapeXml(source)}" x="${x - size / 2 + inset}" y="${y + inset}" width="${size - inset * 2}" height="${size - inset * 2}"><title>${name}</title></image>`;
}

export function techStack(stack, { compact, theme }) {
  const size = compact ? 51 : 43;
  const step = Math.min(compact ? 88 : 68, (compact ? 440 : 328) / stack.length);
  const center = compact ? 270 : 920;
  const marks = stack.map((label, index) => {
    const x = center + (index - (stack.length - 1) / 2) * step;
    return logo(label, theme, x, compact ? 316 : 157, size);
  });
  return `<g aria-label="Tech stack">${marks.join('')}</g>`;
}

export function openSource({ ecosystemOrganizations }, { compact, left, right, theme }) {
  if (!ecosystemOrganizations.length) return { body: '', height: 0 };
  const blocks = [
    text(left, 37, 'FIG_002 / OPEN SOURCE', 'section'),
    text(right, 37, compact ? 'Merged PRs' : 'Merged pull requests', 'small', 'end'),
  ];
  const columns = compact ? 3 : 6;
  const rowHeight = compact ? 147 : 137;
  let y = 79;
  for (const [kind, group] of [['company', 'COMPANIES'], ['project', 'OSS PROJECTS']]) {
    const entries = ecosystemOrganizations.filter(item => item.kind === kind);
    if (!entries.length) continue;
    blocks.push(text(left, y, group, 'label accent'), line(left + (compact ? 171 : 145), y - 6, right, y - 6, true));
    y += 19;
    for (let start = 0; start < entries.length; start += columns) {
      const row = entries.slice(start, start + columns);
      row.forEach(({ label, caption }, i) => {
        const center = left + (i + .5) * (right - left) / row.length;
        blocks.push(
          logo(label, theme, center, y, compact ? 57 : 55),
          text(center, y + 86, label, 'brand', 'middle'),
          text(center, y + 113, caption, 'caption', 'middle'),
        );
      });
      y += rowHeight;
    }
    y += 14;
  }
  return { body: blocks.join(''), height: y - 10 };
}
