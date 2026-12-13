import { readFile, writeFile } from 'node:fs/promises';

import { renderProfileSvg } from './profile-svg.mjs';
import { renderReadme } from './readme.mjs';

export async function writeProfileAssets(config, snapshot, history) {
  const readme = new URL('../../README.md', import.meta.url);
  const content = renderReadme(await readFile(readme, 'utf8'), config, snapshot);
  for (const theme of ['light', 'dark']) {
    for (const compact of [false, true]) {
      const svg = renderProfileSvg(snapshot, history, { compact, theme });
      const name = `profile${compact ? '-mobile' : ''}${theme === 'dark' ? '-dark' : ''}`;
      await writeFile(new URL(`../../assets/${name}.svg`, import.meta.url), svg + '\n');
    }
  }
  await writeFile(readme, content);
}
