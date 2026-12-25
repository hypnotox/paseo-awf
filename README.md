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

Opening or refreshing the details asks GitHub for the latest public AWF release. The request sends no project paths, contents or installed version. Local counts work offline. The plugin never runs the repository's launcher, modifies files, or stores agent associations.

## Install from a local checkout

Use Paseo 0.22.4 or newer with plugins enabled, Node.js 22.18 or newer, npm and Git. From this directory on the daemon host, run

```sh
npm ci
paseo plugin install "$PWD"
paseo plugin ls hypnotox-awf
```

Allow **AWF** in each Paseo app where you want the pill. After changing the source, run `npm run check` and reload the plugin with `paseo plugin reload hypnotox-awf`.

For version badges across projects and the **AWF adopters** filter, use [Better Projects](https://github.com/hypnotox/paseo-better-projects). Each plugin works independently and uses the same [core](https://github.com/hypnotox/paseo-plugin-core) reader.
