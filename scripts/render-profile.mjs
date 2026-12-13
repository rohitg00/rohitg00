import { readFile } from 'node:fs/promises';

import { writeProfileAssets } from './lib/assets.mjs';

const config = JSON.parse(await readFile(new URL('../config/profile.json', import.meta.url), 'utf8'));
const snapshot = JSON.parse(await readFile(new URL('../data/profile.json', import.meta.url), 'utf8'));
const history = JSON.parse(await readFile(new URL('../data/public-profile-history.json', import.meta.url), 'utf8'));
await writeProfileAssets(config, snapshot, history);
console.log('Rendered README and light and dark banners for desktop and mobile.');
