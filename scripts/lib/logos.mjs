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
  Google: 'google.svg',
  iii: 'iii.png',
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

function logo(label, theme, x, y, size, title = label) {
  const source = logoSource(label, theme);
  const name = escapeXml(label);
  const needsBacking = source.startsWith('data:image/png') || label === 'agentgateway';
  const inset = needsBacking ? 3 : 0;
  const frame = !inset ? '' : `<rect x="${x - size / 2}" y="${y}" width="${size}" height="${size}" fill="#ffffff" rx="5"/>`;
  return frame + `<image aria-label="${name}" href="${escapeXml(source)}" x="${x - size / 2 + inset}" y="${y + inset}" width="${size - inset * 2}" height="${size - inset * 2}"><title>${escapeXml(title)}</title></image>`;
}

export function techStack(stack, { compact, theme, left }) {
  const size = compact ? 40 : 38;
  const marks = stack.map((label, i) =>
    logo(label, theme, left + size / 2 + i * (size + 24), compact ? 159 : 184, size));
  return `<g aria-label="Tech stack">${marks.join('')}</g>`;
}

export function openSource({ ecosystemOrganizations, communityRoles = [] }, { compact, left, right, theme }) {
  const companies = ecosystemOrganizations.filter(item => item.kind === 'company');
  const groups = [
    { name: communityRoles.length ? 'Companies & programs' : 'Companies', entries: [...communityRoles, ...companies] },
    { name: 'Open-source projects', entries: ecosystemOrganizations.filter(item => item.kind === 'project') },
  ].filter(group => group.entries.length);
  if (!groups.length) return { body: '', height: 0 };

  const parts = [line(left, 0, right, 0), text(left, 61, communityRoles.length ? 'Contributions & community' : 'Contributions', 'heading')];
  const step = compact ? 110 : 99;
  const gap = 52;
  const width = compact ? right - left : (right - left - gap) / 2;
  let bottom = 0;
  groups.forEach(({ name, entries }, i) => {
    const x = compact ? left : left + i * (width + gap);
    const y = compact && i ? bottom + 27 : 110;
    parts.push(text(x, y, name, 'label muted'));
    entries.forEach(({ label, role }, j) => {
      const center = x + (j % 3 + .5) * width / 3;
      const top = y + 25 + Math.floor(j / 3) * step;
      parts.push(logo(label, theme, center, top, compact ? 54 : 50, role),
        text(center, top + (compact ? 81 : 76), label, 'brand', 'middle'));
    });
    bottom = Math.max(bottom, y + 25 + Math.ceil(entries.length / 3) * step);
  });
  if (!compact && groups.length === 2) {
    const center = (left + right) / 2;
    parts.push(line(center, 94, center, bottom - 20));
  }
  return { body: parts.join(''), height: bottom };
}
