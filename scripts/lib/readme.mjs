const number = value => value.toLocaleString('en-US');
const date = iso => new Date(iso).toLocaleDateString('en-GB', {
  day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC',
});

function section(markdown, name, content) {
  const start = `<!-- ${name}:start -->`;
  const end = `<!-- ${name}:end -->`;
  const before = markdown.indexOf(start);
  const after = markdown.indexOf(end);
  if (before < 0 || after < before || before !== markdown.lastIndexOf(start) || after !== markdown.lastIndexOf(end)) {
    throw new Error(`Missing or duplicate README markers for ${name}`);
  }
  return markdown.slice(0, before + start.length) + '\n\n' + content + '\n\n' + markdown.slice(after);
}

function projects(config, repositories) {
  const lines = [];
  for (const { repo, title, example } of config.projects) {
    const current = repositories.find(item => item.name === repo);
    if (!current) continue;
    const url = `https://github.com/${config.username}/${repo}`;
    lines.push(`**[${title}](${url})** · ${number(current.stars)} stars<br>${example}`);
  }
  if (!lines.length) throw new Error('No featured projects in the public repository list.');
  return lines.join('\n\n');
}

export function renderReadme(markdown, config, snapshot) {
  const { profile, metrics, essays, repositories } = snapshot;
  const writing = essays.map(({ date: published, title, url }) => {
    const label = title.replaceAll('&', '&amp;').replace(/([\\[\]*_`~<>])/g, '\\$1');
    return `- [${label}](${url}) · ${date(published)}`;
  });
  const activity = [
    '<details>',
    `<summary>GitHub activity · ${date(snapshot.generatedAt)}</summary>`,
    '',
    `My ${number(profile.originalRepositoryCount)} original public repositories have ${number(metrics.ownedStars)} stars. ${number(profile.followers)} people follow me on GitHub.`,
    '',
    `Over ${metrics.windowDays} days, my public work included ${number(metrics.commits)} commits, ${number(metrics.pullRequests)} pull requests, ${number(metrics.issues)} issues and ${number(metrics.reviews)} reviews.`,
    '',
    '[Sources and counting rules](./RANKING.md)',
    '',
    '</details>',
  ];
  let result = section(markdown, 'projects', projects(config, repositories));
  result = section(result, 'essays', writing.length ? writing.join('\n') : '[Read the blog](https://rohitghumare.com/blog/)');
  return section(result, 'activity', activity.join('\n'));
}
