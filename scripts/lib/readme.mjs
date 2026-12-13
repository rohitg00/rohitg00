import { date, number, rank, signed } from './svg.mjs';

function contributionLinks(highlights = []) {
  const lines = [];
  for (const [kind, title] of [['company', 'Company repositories'], ['project', 'Open-source projects']]) {
    const group = highlights.filter(item => item.kind === kind);
    if (!group.length) continue;
    const links = group.map(({ label, url }) => `[${label}](${url})`);
    lines.push(`**${title}** · ${links.join(' · ')}`, '');
  }
  return lines;
}

export function renderReadme(markdown, data) {
  const start = '<!-- dashboard:start -->';
  const end = '<!-- dashboard:end -->';
  const before = markdown.indexOf(start);
  const after = markdown.indexOf(end);
  if (before < 0 || after < before || before !== markdown.lastIndexOf(start) || after !== markdown.lastIndexOf(end)) {
    throw new Error('Missing or duplicate README dashboard markers');
  }
  const { metrics, profile, ranking, projects, world, uk, benchmarks, before: previous } = data;
  const lines = [
    '<details>',
    '<summary>Project links and statistics</summary>',
    '',
    `**Project growth from ${date(data.start)} to ${date(data.end)}**`,
    '',
    `My ${profile.originalRepositoryCount} public repositories have **${number(metrics.ownedStars)} stars** and ${number(metrics.ownedForks)} forks. These totals exclude archived repositories and forks of other projects.`,
    '',
  ];
  if (data.trend.change !== null) {
    lines.push(`The 30-day change across all of them was ${signed(data.trend.change)} stars.`, '');
  }
  for (const repo of projects) {
    const change = repo.trend.change === null ? '' : ` (${signed(repo.trend.change)})`;
    lines.push(`- [${repo.name}](${repo.url}) · ${number(repo.stars)} stars${change} · ${number(repo.forks)} forks`);
  }
  lines.push('',
    ...(data.techStack?.length ? [`I work with ${new Intl.ListFormat('en-GB').format(data.techStack)}.`, ''] : []),
    ...contributionLinks(data.ecosystemOrganizations),
    ...(data.communityRoles ?? []).flatMap(({ role, url }) => [`**Community** · [${role}](${url})`, '']),
    `My public activity over ${metrics.windowDays} days included ${number(metrics.commits)} commits, ${number(metrics.pullRequests)} pull requests, ${number(metrics.issues)} issues and ${number(metrics.reviews)} reviews.`,
    '',
    '**Rankings**',
    '',
    `I have ${number(profile.followers)} followers on GitHub.`,
    '',
  );
  for (const [label, entry] of [['World', world], ['UK', uk]]) {
    if (entry) lines.push(`- [GitRanks · ${label} ${rank(entry.position)}](${entry.source}) with ${number(entry.stars)} indexed stars.`);
  }
  for (const [label, position, prior] of [
    ['followers', ranking.followerWorld.position, previous?.followerRank],
    ['stars on my leading project', ranking.topProjectWorld.position, previous?.topProjectRank],
  ]) {
    if (!position) continue;
    const move = prior - position;
    const change = prior && move ? `, ${move > 0 ? 'up' : 'down'} ${number(Math.abs(move))} ${Math.abs(move) === 1 ? 'place' : 'places'} in 30 days` : '';
    lines.push(`- GitHub Search estimates a worldwide rank of ${number(position)} by ${label}${change}.`);
  }
  const comparisons = benchmarks.filter(b => b.entry).map(({ label, entry }) => `[${label} ${rank(entry.position)}](${entry.source})`);
  if (comparisons.length) lines.push('', `My star total would place me at these positions on other country leaderboards. ${comparisons.join(' · ')}`);
  lines.push('', '[How the statistics are calculated](./RANKING.md)', '', '</details>');
  return markdown.slice(0, before + start.length) + '\n\n' + lines.join('\n') + '\n\n' + markdown.slice(after);
}
