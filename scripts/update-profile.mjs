import { writeFile } from 'node:fs/promises';

import { readJson, writeProfileAssets } from './lib/assets.mjs';
import { fetchPublicGitHubProfile, resolveGitHubToken } from './lib/github.mjs';
import { refreshGitRanks } from './lib/gitranks.mjs';
import { finalizeSnapshot, updateHistory, updateProjectHistory } from './lib/model.mjs';

async function save(name, data) {
  await writeFile(new URL('../data/' + name, import.meta.url), JSON.stringify(data, null, 2) + '\n');
}

async function refresh() {
  const config = await readJson('config/profile.json');
  const previous = await readJson('data/profile.json');
  const now = new Date();
  const profile = await fetchPublicGitHubProfile(config, resolveGitHubToken(), now);
  profile.ranking.gitRanks = await refreshGitRanks(config, profile.metrics.ownedStars, previous.ranking?.gitRanks, now);

  const snapshot = finalizeSnapshot(profile, previous, now);
  const history = updateHistory(await readJson('data/public-profile-history.json'), snapshot);
  const projects = updateProjectHistory(await readJson('data/project-history.json'), snapshot);
  await writeProfileAssets(snapshot, history, projects);
  await save('profile.json', snapshot);
  await save('public-profile-history.json', history);
  await save('project-history.json', projects);
  console.log('Profile updated', snapshot.generatedAt, snapshot.metrics, snapshot.ranking);
}

refresh().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
