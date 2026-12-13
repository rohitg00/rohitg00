# Profile data and artwork

[README](./README.md) links to projects and specific examples from [the profile configuration](./config/profile.json). The order is editorial. The refresh skips any project that no longer appears in the public repository list.

## GitHub data

The [snapshot](./data/profile.json) records the last change in public data. GitHub supplies the data through the GitHub CLI.

- The star total covers all public repositories that I own, excluding forks and archived repositories. Each repository counts once. Someone who stars two projects contributes two stars.
- The chart plots that total by UTC date for up to 30 days. Each point comes from the [daily history](./data/public-profile-history.json) or the latest snapshot. The chart connects available observations and shows the difference between the first and last totals. Archiving or transferring a project can change that difference.
- Each project in the README shows its own star count. The total also includes projects outside that list.
- The follower count comes from my public GitHub profile.
- The activity summary covers the preceding 365 days. GitHub returns up to 100 repositories per contribution type. The generator adds only rows with `PUBLIC` visibility, so counts can be lower than my GitHub calendar totals. It does not save private project names, commit messages, issue titles or pull request titles.

The history keeps one entry per UTC day for up to 365 entries. Only the dates and star totals contribute to the chart.

## Essays

The three most recent posts come from [my blog feed](https://rohitghumare.com/feed.xml). The generator accepts dated articles under `https://rohitghumare.com/blog/`. If the feed fails, the last valid links keep their original publication dates.

## Banner

The orange dots trace 12 gradient descent steps on a sample loss surface. The [drawing code](./scripts/lib/landscape.mjs) uses a learning rate of 0.12 and starts at (−0.7, −0.95). You can [experiment with the learning rate](https://aiengineeringfromscratch.com/learn/math-foundations/optimization#loss-landscape-visualization) in the course.

The README uses GitHub theme markers and responsive images. The compact version fits phones and the narrower profile column beside the tablet sidebar.

## Refresh

Use Node.js 20 or newer. Run the offline checks and rebuild the README and four SVGs from the saved data.

```sh
npm ci
npm run verify
```

To collect fresh public data, authenticate the GitHub CLI and run the updater.

```sh
gh auth login
npm run update
```

The commands write local files. The [update workflow](./.github/workflows/update-public-profile.yml) runs on `master` at minutes 17 and 47 of each hour, after generator changes, or on manual request. GitHub can delay scheduled runs and cache images. The workflow uses the repository token and commits generated files only. Pull requests run the offline checks.

Edit project blurbs in `config/profile.json`. The generator replaces only the marked projects, essays and activity sections in the README. Keep other edits outside these markers.
