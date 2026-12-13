# How to read the dashboard

The [snapshot](./data/profile.json) supplies the [profile](./README.md) with public counts and rankings. Dates use UTC. Expand **Project links and statistics** below the dashboard for repository links, individual contributions and the ranking sources.

## Stars, forks and 30-day growth

The [GitHub collector](./scripts/lib/github.mjs) totals stars and forks across all public repositories owned by `rohitg00`, excluding forks and archived projects. It checks every page and counts each repository ID once. The dashboard shows the five most starred projects. The snapshot also records each project's language shares by byte count.

Growth subtracts the star count **exactly 30 calendar days earlier** from the current count. The percentage divides that change by the earlier count, when positive. Charts connect recorded points and scale each series independently. Transfers and archives can change the account total.

The [account history](./data/public-profile-history.json) keeps up to 365 daily observations. The [project history](./data/project-history.json) keeps up to 91 days. New observations track each project by its GitHub repository ID. Older snapshots have no ID, so a match requires both the name and the exact creation timestamp. A new repository that reuses a name cannot inherit its predecessor's stars. When there is no matching starting observation, the dashboard omits the change and chart.

Each backfilled day in the project history includes the `source` commit for its original `data/public-profile.json`, such as the [12 December 2026 snapshot](https://github.com/rohitg00/rohitg00/blob/6f88fc18797d40ae0b6f1e594b236e22825ab92a/data/public-profile.json). New rows come from the current snapshot.

## Ranks

- The expandable summary uses **GitHub Search** to estimate worldwide follower rank by counting user accounts with more followers and adding one. Project rank counts public, non-fork repositories with more stars than the leading project and adds one. Ties share a position. The index can lag. Failed or incomplete searches leave ranks unavailable.
- **GitRanks** publishes the [world](https://gitranks.com/by/stars/1) and [UK](https://gitranks.com/country/United%20Kingdom/stars/1) positions. The [collector](./scripts/lib/gitranks.mjs) reads each board through Jina Reader and verifies a unique `rohitg00` row with a valid position and star count. GitRanks indexes stars independently, so totals can differ from GitHub's.
- The **India, China and US** comparisons on the dashboard show where the current GitHub star total would place, regardless of residency. Each comparison counts higher scores and adds one. It requires positions 1 through 100, valid counts and a final score at or below the GitHub total.

If a board fails verification, its cached result retains its original date. The dashboard and text summary only show results checked on the snapshot's UTC date. Comparisons must also match the current GitHub star total.

## Open-source work

The [Google Developer Expert role](https://www.docker.com/contributors/rohit-ghumare/) is a community affiliation. The remaining company and project names in the text summary link to [public pull requests](./config/profile.json). The collector checks the public base repository, author, merge date and canonical pull request URL on every refresh. Examples that fail verification are omitted.

The tech stack uses [SVGL](https://svgl.app/) icons. The [bundled logos](./assets/logos/README.md) render offline in both themes.

## Public activity

Activity covers the trailing 365 days. When GitHub returns its limit of 100 repositories for an activity type, the collector splits that period into two non-overlapping intervals and sums only that type again. If any interval still reaches the limit after four levels of splitting, the refresh stops. Only rows marked `PUBLIC` count. The collector omits restricted totals, private repository names, titles and commit messages.

## Historical data

The snapshot retains the [Builder Index](./scripts/lib/model.mjs) for continuity with the account history. This custom score stays off the dashboard. Each input scores `min(100, 100 × ln(1 + count) / ln(1 + cap))`. Components and the final weighted sum round to one decimal place.

| Component | Weight | Input | Cap |
| --- | --- | --- | --- |
| Creation | 35% | Stars across eligible projects | 100,000 |
| Shipping | 25% | Commits | 1,000 |
| Collaboration | 20% | 65% pull request score plus 35% review score | 250 pull requests, 500 reviews |
| Maintenance | 10% | Issues opened | 250 |
| Community | 10% | Followers | 10,000 |

## Rebuild and refresh

Use Node.js 20 or newer and run `npm ci`. Run `npm run verify` to test and render offline, or `npm run render` to render only. The [renderer](./scripts/lib/assets.mjs) builds light and dark SVGs for desktop and mobile from the same saved data and updates the README text between the dashboard markers.

For fresh data, authenticate GitHub CLI and run `npm run update` locally. The [update workflow](./.github/workflows/update-public-profile.yml) runs on `master` at minutes 17 and 47 of each hour, after generator changes or on manual request. GitHub can delay scheduled runs and cache images.
