import { date, number, rank, signed } from './svg.mjs';

function contributionLinks(highlights = []) {
  if (!highlights.length) return [];
  const lines = ['<details>', '<summary>Open source · What I contributed</summary>', ''];
  for (const [kind, title] of [['company', 'Company repositories'], ['project', 'Open-source projects']]) {
    const group = highlights.filter(item => item.kind === kind);
    if (!group.length) continue;
    lines.push(`**${title}**`, '');
    for (const { label, url, summary } of group) {
      lines.push(`- [${label}](${url}) · ${summary}`);
    }
    lines.push('');
  }
  return [...lines, '</details>', ''];
}

export function renderReadme(markdown, data) {
  const start = '<!-- dashboard:start -->';
  const end = '<!-- dashboard:end -->';
  const before = markdown.indexOf(start);
  const after = markdown.indexOf(end);
  if (before < 0 || after < before || before !== markdown.lastIndexOf(start) || after !== markdown.lastIndexOf(end)) {
    throw new Error('Missing or duplicate README dashboard markers');
  }
  const { metrics, profile, ranking, projects, world, uk, benchmarks } = data;
  const lines = [
    ...contributionLinks(data.ecosystemOrganizations),
    '<details>',
    '<summary>Text summary and project links</summary>',
    '',
    ...(data.techStack?.length ? [`I work with ${new Intl.ListFormat('en-GB').format(data.techStack)}.`, ''] : []),
    `On ${date(data.end)}, my ${profile.originalRepositoryCount} public repositories had **${number(metrics.ownedStars)} stars** and ${number(metrics.ownedForks)} forks. These totals exclude forks of other projects and archived repositories.`,
    '',
    [
      `I have ${number(profile.followers)} followers on GitHub.`,
      ranking.followerWorld.position && `GitHub Search puts me at rank ${number(ranking.followerWorld.position)} worldwide by followers.`,
      ranking.topProjectWorld.position && `My most starred project is at rank ${number(ranking.topProjectWorld.position)} by stars.`,
    ].filter(Boolean).join(' '),
    '',
  ];
  for (const [label, entry] of [['World', world], ['UK', uk]]) {
    if (entry) lines.push(`- [GitRanks · ${label} ${rank(entry.position)}](${entry.source}) with ${number(entry.stars)} indexed stars.`);
  }
  const comparisons = benchmarks.filter(b => b.entry).map(({ label, entry }) => `[${label} ${rank(entry.position)}](${entry.source})`);
  if (comparisons.length) lines.push('', `My GitHub star count would place me at these positions on the country leaderboards. ${comparisons.join(' · ')}`);
  lines.push('',
    `My public activity over ${metrics.windowDays} days included ${number(metrics.commits)} commits, ${number(metrics.pullRequests)} pull requests, ${number(metrics.issues)} issues and ${number(metrics.reviews)} reviews.`,
    '',
    `**Project growth from ${date(data.start)} to ${date(data.end)}**`,
    '',
  );
  if (data.trend.change !== null) {
    lines.push(`Across those repositories, the net change was ${signed(data.trend.change)} stars.`, '');
  }
  for (const repo of projects) {
    const change = repo.trend.change === null ? 'no baseline' : signed(repo.trend.change);
    lines.push(`- [${repo.name}](${repo.url}) · ${number(repo.stars)} stars (${change}) · ${number(repo.forks)} forks`);
  }
  lines.push('', '</details>');
  return markdown.slice(0, before + start.length) + '\n\n' + lines.join('\n') + '\n\n' + markdown.slice(after);
}
