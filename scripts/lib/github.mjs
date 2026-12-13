import { execFileSync } from 'node:child_process';

import { githubApi } from './github-cli.mjs';

const ACTIVITY_FIELDS = {
  commits: 'commitContributionsByRepository',
  pullRequests: 'pullRequestContributionsByRepository',
  issues: 'issueContributionsByRepository',
  reviews: 'pullRequestReviewContributionsByRepository',
};
const REPOSITORY_LIMIT = 100;
const MAX_SPLIT_DEPTH = 4;

function contributionsQuery(fields) {
  const selections = fields.map(field => `
    ${ACTIVITY_FIELDS[field]}(maxRepositories: ${REPOSITORY_LIMIT}) {
      repository { visibility }
      contributions(first: 1) { totalCount }
    }`).join('\n');
  return `
    query PublicContributions($login: String!, $from: DateTime!, $to: DateTime!) {
      user(login: $login) {
        contributionsCollection(from: $from, to: $to) { ${selections} }
      }
    }`;
}

const ORGANIZATION_QUERY = `
  query PublicOrganization($query: String!) {
    search(query: $query, type: ISSUE, first: 1) {
      issueCount
      nodes {
        ... on PullRequest {
          mergedAt
          repository {
            visibility
            owner { __typename login avatarUrl url }
          }
        }
      }
    }
  }
`;

const LANGUAGES_QUERY = `
  query RepositoryLanguages($owner: String!, $name: String!) {
    repository(owner: $owner, name: $name) {
      visibility
      languages(first: 100, orderBy: { field: SIZE, direction: DESC }) {
        totalSize
        edges { size node { name color } }
      }
    }
  }
`;

export function languageShares(languages) {
  if (!languages?.totalSize) return [];
  if (!languages.edges?.length || languages.edges.some(edge => !isCount(edge?.size) || !edge.node?.name)
    || languages.edges.reduce((sum, edge) => sum + edge.size, 0) > languages.totalSize) {
    throw new Error('Invalid public language data.');
  }
  return languages.edges.map(({ size, node }) => ({
    name: node.name,
    color: node.color ?? '#777777',
    percentage: Math.round(size / languages.totalSize * 1000) / 10,
  }));
}

export function resolveGitHubToken(environment = process.env) {
  const token = environment.GH_TOKEN || environment.GITHUB_TOKEN;
  if (token) {
    return token;
  }

  try {
    return execFileSync('gh', ['auth', 'token'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
  } catch {
    throw new Error('Set GITHUB_TOKEN or authenticate the GitHub CLI before refreshing the profile.');
  }
}

function isCount(value) {
  return Number.isSafeInteger(value) && value >= 0;
}

export function sumPublicContributions(rows) {
  if (!Array.isArray(rows)) throw new Error('Missing contribution data.');
  return rows
    .filter(({ repository }) => repository?.visibility === 'PUBLIC')
    .reduce((total, { contributions }) => {
      if (!isCount(contributions?.totalCount)) throw new Error('Invalid public contribution count.');
      return total + contributions.totalCount;
    }, 0);
}

const isoTime = seconds => new Date(seconds * 1000).toISOString();

async function fetchActivity(login, token, api, start, end, fields = Object.keys(ACTIVITY_FIELDS), depth = 0) {
  const result = await api('graphql', token, {
    query: contributionsQuery(fields),
    variables: { login, from: isoTime(start), to: isoTime(end) },
  });
  const collection = result.data?.user?.contributionsCollection;
  if (result.errors?.length || !collection) throw new Error('GitHub did not return complete contribution data.');

  const totals = {};
  const capped = [];
  for (const field of fields) {
    const rows = collection[ACTIVITY_FIELDS[field]];
    if (Array.isArray(rows) && rows.length >= REPOSITORY_LIMIT) capped.push(field);
    else totals[field] = sumPublicContributions(rows);
  }
  if (!capped.length) return totals;
  if (depth >= MAX_SPLIT_DEPTH || start === end) {
    throw new Error(`GitHub contribution data still at repository limit for ${capped.join(', ')}.`);
  }

  // GitHub includes both endpoints, so the second half starts one second past the midpoint.
  const middle = Math.floor((start + end) / 2);
  const first = await fetchActivity(login, token, api, start, middle, capped, depth + 1);
  const second = await fetchActivity(login, token, api, middle + 1, end, capped, depth + 1);
  for (const field of capped) totals[field] = first[field] + second[field];
  return totals;
}

async function fetchRepositories(username, token, api) {
  const owner = username.toLowerCase();
  const path = `/users/${encodeURIComponent(username)}/repos?type=owner&sort=created&direction=asc&per_page=100`;
  const repositories = new Map();
  const pageEnds = new Set();
  for (let page = 1; ; page++) {
    const batch = await api(`${path}&page=${page}`, token);
    if (!Array.isArray(batch)) throw new Error('Expected a list of GitHub repositories.');
    for (const repo of batch) {
      if (repo.visibility !== 'public' || repo.private !== false || repo.fork !== false ||
          repo.archived !== false || repo.owner?.login?.toLowerCase() !== owner) continue;

      if (!repo.name || ![repo.id, repo.stargazers_count, repo.forks_count].every(isCount)) {
        throw new Error('Incomplete public repository metadata.');
      }
      repositories.set(repo.id, {
        name: repo.name,
        nameWithOwner: repo.full_name,
        url: repo.html_url,
        stars: repo.stargazers_count,
        forks: repo.forks_count,
        updatedAt: repo.pushed_at ?? repo.updated_at,
        createdAt: repo.created_at,
      });
    }
    if (batch.length < 100) break;
    const lastId = batch.at(-1).id;
    if (pageEnds.has(lastId)) throw new Error('GitHub returned a repeated repository page.');
    pageEnds.add(lastId);
  }
  return [...repositories.values()].sort((a, b) =>
    b.stars - a.stars || Date.parse(b.updatedAt) - Date.parse(a.updatedAt) || a.name.localeCompare(b.name, 'en'),
  );
}

async function fetchLanguages(repo, username, token, api) {
  const result = await api('graphql', token, {
    query: LANGUAGES_QUERY,
    variables: { owner: username, name: repo.name },
  });
  const repository = result.data?.repository;
  if (result.errors?.length || repository?.visibility !== 'PUBLIC' || !isCount(repository.languages?.totalSize)) {
    throw new Error('Incomplete public language data.');
  }
  return { ...repo, languages: languageShares(repository.languages) };
}

async function searchPosition(type, query, token, api) {
  try {
    const result = await api(`/search/${type}?q=${encodeURIComponent(query)}&per_page=1`, token);
    return result.incomplete_results === false && isCount(result.total_count) ? result.total_count + 1 : null;
  } catch {
    return null;
  }
}

async function avatarDataUri(source, fetcher) {
  if (!source) return null;
  try {
    const url = new URL(source);
    if (url.origin !== 'https://avatars.githubusercontent.com') return null;
    url.searchParams.set('s', '64');
    const response = await fetcher(url, { redirect: 'error', signal: AbortSignal.timeout(15_000) });
    const type = response.headers.get('content-type')?.split(';')[0];
    if (!response.ok || !['image/png', 'image/jpeg', 'image/webp'].includes(type)) return null;
    const bytes = Buffer.from(await response.arrayBuffer());
    if (!bytes.length || bytes.length > 150_000) return null;
    return `data:${type};base64,${bytes.toString('base64')}`;
  } catch {
    return null;
  }
}

async function fetchEcosystem(config, token, api, fetcher) {
  const priorities = config.contributedOrganizationPriority ?? [];
  const contributed = priorities.map(async login => {
    const result = await api('graphql', token, {
      query: ORGANIZATION_QUERY,
      variables: { query: `is:pr is:merged is:public author:${config.username} org:${login}` },
    });
    const search = result.data?.search;
    const node = search?.nodes?.[0];
    const owner = node?.repository?.owner;
    if (result.errors?.length || !isCount(search?.issueCount) || !search.issueCount ||
        !node?.mergedAt || node.repository?.visibility !== 'PUBLIC' ||
        owner?.__typename !== 'Organization' || owner.login?.toLowerCase() !== login.toLowerCase()) return null;
    return {
      login: owner.login, url: owner.url, avatarUrl: owner.avatarUrl,
      mergedPullRequests: search.issueCount, relationship: 'merged-public-prs',
    };
  });
  const affiliations = (config.featuredAffiliations ?? []).map(async affiliation => {
    const organization = await api(`/orgs/${encodeURIComponent(affiliation.login)}`, token);
    if (organization.login?.toLowerCase() !== affiliation.login.toLowerCase()) return null;
    return {
      login: organization.login,
      displayName: affiliation.label ?? organization.name ?? organization.login,
      url: organization.html_url,
      avatarUrl: organization.avatar_url,
      relationship: affiliation.relationship,
    };
  });
  const lookups = await Promise.allSettled([...contributed, ...affiliations]);
  const marks = new Map();
  for (const { value: organization } of lookups) {
    if (!organization) continue;
    const brand = organization.login.toLowerCase().replace(/-(?:hq|experimental)$/, '');
    if (!marks.has(brand)) marks.set(brand, organization);
  }
  return Promise.all([...marks.values()].slice(0, config.contributedOrganizations ?? 7).map(async organization => ({
    ...organization, avatarDataUri: await avatarDataUri(organization.avatarUrl, fetcher),
  })));
}

export async function fetchPublicGitHubProfile(config, token, now = new Date(), api = githubApi, fetcher = fetch) {
  const { username, activityWindowDays } = config;
  const end = Math.floor(now.getTime() / 1000);
  const start = end - activityWindowDays * 86_400;
  const [profile, repositories, activity] = await Promise.all([
    api(`/users/${encodeURIComponent(username)}`, token),
    fetchRepositories(username, token, api),
    fetchActivity(username, token, api, start, end),
  ]);

  if (!isCount(profile.followers)) throw new Error('Invalid follower count.');

  const selected = repositories.slice(0, config.topRepositories ?? 5);
  const [first] = selected;
  const [topRepositories, followerPosition, topProjectPosition, ecosystemOrganizations] = await Promise.all([
    Promise.all(selected.map(repo => fetchLanguages(repo, username, token, api))),
    searchPosition('users', `type:user followers:>${profile.followers}`, token, api),
    first ? searchPosition('repositories', `is:public fork:false stars:>${first.stars}`, token, api) : null,
    fetchEcosystem(config, token, api, fetcher),
  ]);

  return {
    profile: {
      login: profile.login,
      name: profile.name,
      followers: profile.followers,
      originalRepositoryCount: repositories.length,
    },
    metrics: {
      ownedStars: repositories.reduce((total, repo) => total + repo.stars, 0),
      ownedForks: repositories.reduce((total, repo) => total + repo.forks, 0),
      ...activity,
      windowDays: activityWindowDays,
      windowStart: isoTime(start).slice(0, 10),
      windowEnd: isoTime(end).slice(0, 10),
    },
    ranking: {
      followerWorld: {
        position: followerPosition,
        measuredValue: profile.followers,
        source: 'GitHub Search',
        method: 'users with more followers plus one',
      },
      topProjectWorld: {
        position: topProjectPosition,
        measuredValue: first?.stars ?? 0,
        repository: first?.nameWithOwner ?? null,
        source: 'GitHub Search',
        method: 'repositories with more stars plus one',
      },
    },
    topRepositories,
    ecosystemOrganizations,
    techStack: config.techStack,
  };
}
