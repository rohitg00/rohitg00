import { createHash } from 'node:crypto';

export function finalizeSnapshot(profile, previous, now = new Date()) {
  const fingerprint = createHash('sha256').update(JSON.stringify(profile)).digest('hex');
  return {
    schemaVersion: 2,
    ...profile,
    fingerprint,
    generatedAt: previous?.fingerprint === fingerprint ? previous.generatedAt : now.toISOString(),
  };
}

export function updateHistory(history, snapshot) {
  const { ownedStars, commits, pullRequests, issues, reviews } = snapshot.metrics;
  const entry = {
    date: snapshot.generatedAt.slice(0, 10),
    followers: snapshot.profile.followers,
    ownedStars, commits, pullRequests, issues, reviews,
  };
  return [...history.filter(row => row.date < entry.date), entry].slice(-365);
}
