import type { PluginHandlerContext, PluginServerContribution } from "@getpaseo/plugin/server";
import { readAwfVersion } from "paseo-plugin-core/awf";
import { availableUpdate } from "./server/release";
import { readCounts } from "./server/status";
import { countsRpc, updateRpc, versionRpc } from "./shared/rpc";

async function projectRoot({ paseo }: PluginHandlerContext, id: string) {
  const { projects } = await paseo.projects.list();
  const project = projects.find((p) => p.projectId === id);
  if (!project) throw new Error("Project unavailable on this host.");
  return project.projectRootPath;
}

const contribute: PluginServerContribution = (server) => {
  server.handle(versionRpc, async ({ projectId }, ctx) => readAwfVersion(await projectRoot(ctx, projectId)));
  server.handle(countsRpc, async ({ projectId }, ctx) => {
    const root = await projectRoot(ctx, projectId);
    const version = await readAwfVersion(root);
    if (!version) return null;
    return { version, ...(await readCounts(root)) };
  });
  server.handle(updateRpc, ({ version }) => availableUpdate(version));
  return () => {};
};
export default contribute;
