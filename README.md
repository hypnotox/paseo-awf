# AWF for Paseo

Open an agent in a project that uses [Agentic Workflows](https://github.com/hypnotox/agentic-workflows). The **AWF** pill above the composer shows the renderer version recorded in `.awf/VERSION` at the registered project root. Press it to see the project status. **Refresh** rereads the files and checks for a newer release.

Part of [paseo-plugins](https://github.com/hypnotox/paseo-plugins), a catalog of published Paseo plugins.

| Display | Source |
| --- | --- |
| Active efforts | Valid effort directories with a regular `memory.md` under `.awf/efforts`, including paused discussions |
| AWF worktrees | Git worktrees under `.awf/worktrees` named `<effort>.<suffix>`, including the default suffix |
| Topics | Markdown files under `docs/topics`, including subdirectories |
| Pending ADRs | Decisions under `docs/decisions` with `decision_status: pending` or the legacy `status: pending` |

Both document counts skip reserved index and log files. For registered Git worktrees, effort memory and AWF worktrees come from the primary checkout. The version and docs come from the registered checkout. Projects without a version record have no pill. An unreadable record displays **AWF ?** and an unavailable count displays **Unavailable**.

Opening or refreshing the details asks GitHub for the latest public AWF release. The request sends no project paths, contents or installed version. Local counts work offline. The plugin never runs the repository's launcher, modifies project files, or stores agent associations.

AWF includes [core](https://github.com/hypnotox/paseo-plugin-core/blob/main/runtime.md) and works on its own. When other participating plugins join the same daemon, they share a worker led by the newest active core. Trusted plugins can transform or veto the version (`awf.version`), the version and counts (`awf.counts`), or the installed version and release tag before comparison (`awf.update`).

The plugin reads files, runs Git and contacts GitHub before calling the worker. Hooks receive no project IDs, paths or document contents from AWF. Core keeps runtime membership in SQLite under `~/.paseo-plugin-core`.

## Install from a local checkout

Use Paseo 0.22.4 or newer with plugins enabled, Node.js 22.18 or newer, npm and Git. From this directory on the daemon host, run

```sh
npm ci
paseo plugin install "$PWD"
paseo plugin ls hypnotox-awf
```

Allow **AWF** in each Paseo app where you want the pill. After changing the source, run `npm run check` and reload the plugin with `paseo plugin reload hypnotox-awf`.

For version badges across projects and the **AWF adopters** filter, use [Better Projects](https://github.com/hypnotox/paseo-better-projects). Allow Better Projects where you open Projects. Install AWF 0.3.0 or later on each host whose badges you want to see and allow it in the app. AWF provides Better Projects with a list of registered project IDs and renderer versions from that host. Missing markers are omitted and unreadable markers have a null version. This batch lookup runs locally without GitHub or worker hooks. The AWF pill works independently of Better Projects.

## Development and releases

After changing `server/feature.ts` or its dependencies, run `npm run bundle` and commit the generated `server/core.mjs` and `server/semver.LICENSE`. Run `npm run check` to verify the bundle and test the worker in a temporary home with local loopback access.

The plugin version is independent of the AWF renderer and core. Before 1.0, use `npm version minor --no-git-tag-version --ignore-scripts` for features or replace `minor` with `patch` for fixes. Run `npm run check` and commit just the version changes in the package and lockfile.

Create an annotated `vX.Y.Z` tag on that commit with the release notes in its message. Pushing the tag publishes a [GitHub release](https://github.com/hypnotox/paseo-awf/releases) after CI passes and the tag matches both files.
