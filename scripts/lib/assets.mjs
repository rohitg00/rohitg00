import { readFile, writeFile } from 'node:fs/promises';

import { dashboard } from './dashboard.mjs';
import { renderProfileSvg } from './profile-svg.mjs';
import { renderReadme } from './readme.mjs';

const root = new URL('../../', import.meta.url);

export async function readJson(path) {
  return JSON.parse(await readFile(new URL(path, root), 'utf8'));
}

export async function writeProfileAssets(snapshot, history, projectHistory) {
  const data = dashboard(snapshot, history, projectHistory);
  const readme = new URL('README.md', root);
  const content = renderReadme(await readFile(readme, 'utf8'), data);
  for (const theme of ['light', 'dark']) {
    for (const compact of [false, true]) {
      const svg = renderProfileSvg(data, { compact, theme });
      const name = `profile${compact ? '-mobile' : ''}${theme === 'dark' ? '-dark' : ''}`;
      await writeFile(new URL(`assets/${name}.svg`, root), svg + '\n');
    }
  }
  await writeFile(readme, content);
}
