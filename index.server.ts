import type { PluginHandlerContext } from "@getpaseo/plugin/server";
import { readAwfVersion } from "paseo-plugin-core/awf";
import { createAdapter } from "paseo-plugin-core/runtime";
import { latestReleaseTag } from "./server/release";
import { readCounts } from "./server/status";
import { countsRpc, updateRpc, versionRpc } from "./shared/rpc";

async function projectRoot({ paseo }: PluginHandlerContext, id: string) {
  const { projects } = await paseo.projects.list();
  const project = projects.find((p) => p.projectId === id);
  if (!project) throw new Error("Project unavailable on this host.");
  return project.projectRootPath;
}

export default createAdapter({ id: "hypnotox-awf" }, (server, adapter) => {
  server.handle(versionRpc, async ({ projectId }, ctx) => {
    const version = await readAwfVersion(await projectRoot(ctx, projectId));
    return versionRpc.output.parse(await adapter.invoke(ctx.paseo, versionRpc.name, version));
  });
  server.handle(countsRpc, async ({ projectId }, ctx) => {
    const root = await projectRoot(ctx, projectId);
    const version = await readAwfVersion(root);
    const snapshot = version ? { version, ...(await readCounts(root)) } : null;
    return countsRpc.output.parse(await adapter.invoke(ctx.paseo, countsRpc.name, snapshot));
  });
  server.handle(updateRpc, async ({ version }, { paseo }) => {
    const tag = await latestReleaseTag();
    return updateRpc.output.parse(await adapter.invoke(paseo, updateRpc.name, { version, tag }));
  });
  return () => {};
});
