import { execFileSync } from 'node:child_process';

import { githubApi } from './github-cli.mjs';

const CONTRIBUTIONS_QUERY = `
  query PublicContributions($login: String!, $from: DateTime!, $to: DateTime!) {
    user(login: $login) {
      contributionsCollection(from: $from, to: $to) {
        commitContributionsByRepository(maxRepositories: 100) {
          repository { visibility }
          contributions(first: 1) { totalCount }
        }
        pullRequestContributionsByRepository(maxRepositories: 100) {
          repository { visibility }
          contributions(first: 1) { totalCount }
        }
        issueContributionsByRepository(maxRepositories: 100) {
          repository { visibility }
          contributions(first: 1) { totalCount }
        }
        pullRequestReviewContributionsByRepository(maxRepositories: 100) {
          repository { visibility }
          contributions(first: 1) { totalCount }
        }
      }
    }
  }
`;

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
      repositories.set(repo.id, { name: repo.name, stars: repo.stargazers_count, forks: repo.forks_count });
    }
    if (batch.length < 100) break;
    const lastId = batch.at(-1).id;
    if (pageEnds.has(lastId)) throw new Error('GitHub returned a repeated repository page.');
    pageEnds.add(lastId);
  }
  return [...repositories.values()].sort((a, b) => a.name.localeCompare(b.name, 'en'));
}

export async function fetchPublicGitHubProfile(config, token, now = new Date(), api = githubApi) {
  const { username, activityWindowDays } = config;
  const from = new Date(now.getTime() - activityWindowDays * 86_400_000).toISOString();
  const to = now.toISOString();
  const [profile, repositories, result] = await Promise.all([
    api(`/users/${encodeURIComponent(username)}`, token),
    fetchRepositories(username, token, api),
    api('graphql', token, { query: CONTRIBUTIONS_QUERY, variables: { login: username, from, to } }),
  ]);

  if (!isCount(profile.followers)) throw new Error('Invalid follower count.');
  const contributions = result.data?.user?.contributionsCollection;
  if (result.errors?.length || !contributions) throw new Error('GitHub did not return complete contribution data.');

  return {
    profile: {
      login: profile.login,
      name: profile.name,
      followers: profile.followers,
      originalRepositoryCount: repositories.length,
    },
    metrics: {
      ownedStars: repositories.reduce((total, repo) => total + repo.stars, 0),
      commits: sumPublicContributions(contributions.commitContributionsByRepository),
      pullRequests: sumPublicContributions(contributions.pullRequestContributionsByRepository),
      issues: sumPublicContributions(contributions.issueContributionsByRepository),
      reviews: sumPublicContributions(contributions.pullRequestReviewContributionsByRepository),
      windowDays: activityWindowDays,
      windowStart: from.slice(0, 10),
      windowEnd: to.slice(0, 10),
    },
    repositories,
  };
}
