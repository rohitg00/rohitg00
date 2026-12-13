const day = 86_400_000;

export function starTrend(history, start, end, total, name) {
  const rows = history.filter(row => row.date >= start && row.date < end)
    .map(row => ({ date: row.date, stars: name ? row.stars?.[name] : row.ownedStars }))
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
  const benchmarks = Object.entries(comparisons).map(([key, row]) => ({
    label: { india: 'India', usa: 'USA', china: 'China' }[key] ?? key,
    entry: checked(row)?.stars === metrics.ownedStars ? row : null,
  }));
  const projects = topRepositories.map(repo => ({
    ...repo,
    trend: starTrend(projectHistory, start, end, repo.stars, repo.name),
  }));
  return {
    ...snapshot, start, end, before, projects, benchmarks,
    world: checked(world), uk: checked(uk),
    trend: starTrend(history, start, end, metrics.ownedStars),
  };
}
