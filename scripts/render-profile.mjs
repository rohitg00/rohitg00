import { readJson, writeProfileAssets } from './lib/assets.mjs';

await writeProfileAssets(
  await readJson('data/profile.json'),
  await readJson('data/public-profile-history.json'),
  await readJson('data/project-history.json'),
);
console.log('Rendered desktop and mobile dashboards in both themes.');
