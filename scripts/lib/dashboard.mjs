const day = 86_400_000;

function sameRepository(project, repo) {
  if (project.id !== undefined) return Number.isSafeInteger(project.id) && project.id === repo.id;
  // Snapshots taken before IDs were recorded must match both the name and creation time.
  return project.name === repo.name && project.createdAt === repo.createdAt &&
    typeof project.createdAt === 'string' && Number.isFinite(Date.parse(project.createdAt));
}

export function starTrend(history, start, end, total, repo) {
  const rows = history.filter(row => row.date >= start && row.date < end)
    .map(row => ({
      date: row.date,
      stars: repo ? row.projects?.find(project => sameRepository(project, repo))?.stars : row.ownedStars,
    }))
    .filter(row => Number.isSafeInteger(row.stars));
  rows.push({ date: end, stars: total });
  const baseline = rows[0].date === start ? rows[0].stars : null;
  const change = baseline === null ? null : total - baseline;
  return { rows, change, percent: baseline ? (change * 100 / baseline).toFixed(1) : null };
}

export function dashboard(snapshot, history, projectHistory) {
  const { metrics, ranking, topRepositories } = snapshot;
  const end = snapshot.generatedAt.slice(0, 10);
  const start = new Date(Date.parse(end) - 30 * day).toISOString().slice(0, 10);
  const before = history.find(row => row.date === start);
  const { world, uk, comparisons } = ranking.gitRanks;
  const checked = row => row?.measuredAt?.slice(0, 10) === end ? row : null;
  const benchmarks = Object.entries({ india: 'India', china: 'China', usa: 'US' }).map(([key, label]) => {
    const entry = checked(comparisons[key]);
    return { label, entry: entry?.stars === metrics.ownedStars ? entry : null };
  });
  const projects = topRepositories.map(repo => ({
    ...repo,
    trend: starTrend(projectHistory, start, end, repo.stars, repo),
  }));
  return {
    ...snapshot, start, end, before, projects, benchmarks,
    world: checked(world), uk: checked(uk),
    trend: starTrend(history, start, end, metrics.ownedStars),
  };
}
