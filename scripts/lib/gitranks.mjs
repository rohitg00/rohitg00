const isCount = value => Number.isSafeInteger(value) && value >= 0;

function leaderboard(text, source, country) {
  const lines = text.split(/\r?\n/).map(line => line.trim());
  const title = country ? `${country} Stars Ranking` : 'Stars Ranking';
  const header = lines.indexOf('| Rank | Login | Location | Stars |');
  if (lines[0] !== `Title: ${title}` || !lines.includes(`URL Source: ${source.replace('https:', 'http:')}`)
    || !lines.includes(`Final URL: ${source}`) || header < 0 || lines[header + 1] !== '| --- | --- | --- | --- |') {
    throw new Error('Unexpected leaderboard');
  }
  const rows = [];
  for (const line of lines.slice(header + 2)) {
    if (!line.startsWith('|')) break;
    // Locations can contain pipes, so read scores from the right.
    const cells = line.split('|').map(cell => cell.trim());
    const position = Number(cells[1].match(/^(\d+)(?:[↑↓]\d+)?$/)?.[1]);
    const value = cells.at(-2);
    const stars = cells.length >= 6 && line.endsWith('|') && /^(?:\d+|\d{1,3}(?:,\d{3})+)$/.test(value)
      ? Number(value.replaceAll(',', '')) : NaN;
    rows.push({ position, login: cells[2], stars });
  }
  return rows;
}

function publishedRank(rows, username) {
  const label = `${username}](https://gitranks.com/profile/${username})`;
  const matches = rows.filter(({ login }) => login === `[${label}` || login?.endsWith(`)${label}`));
  if (matches.length !== 1) return null;
  const { position, stars } = matches[0];
  return position === rows.indexOf(matches[0]) + 1 && position <= 100 && isCount(stars)
    ? { position, stars } : null;
}

function comparison(rows, stars) {
  if (!isCount(stars) || rows.length !== 100 || rows.at(-1).stars > stars
    || rows.some((row, i) => row.position !== i + 1 || !isCount(row.stars))) return null;
  return { position: 1 + rows.filter(row => row.stars > stars).length, stars };
}

function cached(previous, source, now) {
  if (previous?.source !== source || !['fresh', 'cached'].includes(previous.status)
    || !isCount(previous.position) || previous.position < 1 || previous.position > 100
    || !isCount(previous.stars) || typeof previous.measuredAt !== 'string'
    || !(Date.parse(previous.measuredAt) <= now.getTime())) return null;
  return { ...previous, status: 'cached' };
}

export async function refreshGitRanks(config, ownedStars, previous, now = new Date(), fetcher = fetch) {
  const targets = [{ key: 'world' }, ...config.creatorBenchmarkCountries];
  const entries = await Promise.all(targets.map(async ({ key, path }) => {
    const source = path ? `https://gitranks.com/country/${encodeURIComponent(path)}/stars/1` : 'https://gitranks.com/by/stars/1';
    const direct = key === 'world' || key === 'uk';
    try {
      const response = await fetcher(`https://r.jina.ai/${source.replace('https:', 'http:')}`, {
        headers: { Accept: 'text/plain', 'X-No-Cache': 'true', 'User-Agent': 'rohitg00-profile-rank' },
        signal: AbortSignal.timeout(45_000),
      });
      if (!response.ok) throw new Error('Unavailable');
      const rows = leaderboard(await response.text(), source, path);
      const rank = direct ? publishedRank(rows, config.username) : comparison(rows, ownedStars);
      if (rank) return [key, { ...rank, source, measuredAt: now.toISOString(), status: 'fresh' }];
    } catch {
      // Each board can be unavailable independently.
    }
    const prior = direct ? previous?.[key] : previous?.comparisons?.[key];
    return [key, cached(prior, source, now)];
  }));
  const { world, uk, ...comparisons } = Object.fromEntries(entries);
  return { world, uk, comparisons };
}
