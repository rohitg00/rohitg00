import { readFile, writeFile } from 'node:fs/promises';

import { writeProfileAssets } from './lib/assets.mjs';
import { refreshEssays } from './lib/essays.mjs';
import { fetchPublicGitHubProfile, resolveGitHubToken } from './lib/github.mjs';
import { finalizeSnapshot, updateHistory } from './lib/model.mjs';

const configPath = new URL('../config/profile.json', import.meta.url);
const snapshotPath = new URL('../data/profile.json', import.meta.url);
const historyPath = new URL('../data/public-profile-history.json', import.meta.url);

async function refresh() {
  const config = JSON.parse(await readFile(configPath, 'utf8'));
  const previous = JSON.parse(await readFile(snapshotPath, 'utf8'));
  const history = JSON.parse(await readFile(historyPath, 'utf8'));
  const now = new Date();
  const [profile, essays] = await Promise.all([
    fetchPublicGitHubProfile(config, resolveGitHubToken(), now),
    refreshEssays(previous.essays),
  ]);

  const featured = new Set(config.projects.map(project => project.repo));
  const repositories = profile.repositories.filter(repo => featured.has(repo.name));
  const snapshot = finalizeSnapshot({ ...profile, repositories, essays }, previous, now);
  const updatedHistory = updateHistory(history, snapshot);
  await writeProfileAssets(config, snapshot, updatedHistory);
  await writeFile(snapshotPath, JSON.stringify(snapshot, null, 2) + '\n');
  await writeFile(historyPath, JSON.stringify(updatedHistory, null, 2) + '\n');
  console.log('Profile updated', snapshot.generatedAt, snapshot.metrics);
}

refresh().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
