import type { PluginHandlerContext } from "@getpaseo/plugin/server";
import { AWF, type AwfProjectVersion } from "paseo-plugin-core/contracts/awf";
import { createAdapter, invokeOperation } from "paseo-plugin-core/runtime";
import { latestReleaseTag } from "./server/release";
import { readCounts } from "./server/status";
import { readAwfVersion } from "./server/version";
import { countsRpc, updateRpc, versionRpc, versionsRpc } from "./shared/rpc";

async function projectRoot({ paseo }: PluginHandlerContext, id: string) {
  const { projects } = await paseo.projects.list();
  const project = projects.find((p) => p.projectId === id);
  if (!project) throw new Error("Project unavailable on this host.");
  return project.projectRootPath;
}

export default createAdapter({ id: "hypnotox-awf" }, (server, adapter) => {
  server.handle(versionsRpc, async ({ serverId }, { paseo }) => {
    const { self } = await paseo.hosts.list();
    if (serverId !== self.serverId) throw new Error("AWF host mismatch.");
    const entries: AwfProjectVersion[] = [];
    for (const { projectId, projectRootPath } of (await paseo.projects.list()).projects) {
      try {
        const version = await readAwfVersion(projectRootPath);
        if (version !== null) entries.push({ projectId, version });
      } catch {
        entries.push({ projectId, version: null });
      }
    }
    return entries;
  });
  server.handle(versionRpc, async ({ projectId }, ctx) => {
    const version = await readAwfVersion(await projectRoot(ctx, projectId));
    return invokeOperation(adapter, ctx.paseo, AWF.version, version);
  });
  server.handle(countsRpc, async ({ projectId }, ctx) => {
    const root = await projectRoot(ctx, projectId);
    const version = await readAwfVersion(root);
    const snapshot = version ? { version, ...(await readCounts(root)) } : null;
    return invokeOperation(adapter, ctx.paseo, AWF.counts, snapshot);
  });
  server.handle(updateRpc, async ({ version }, { paseo }) => {
    const tag = await latestReleaseTag();
    return invokeOperation(adapter, paseo, AWF.update, { version, tag });
  });
  return () => {};
});
