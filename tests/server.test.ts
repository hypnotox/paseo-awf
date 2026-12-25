import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { PluginServerContext } from "@getpaseo/plugin/server";
import { expect, it, vi } from "vitest";
import contribute from "../index.server.ts";
import { countsRpc, versionRpc } from "../shared/rpc.ts";

it("resolves only registered projects, reading fresh repository state on each request", async ({
  onTestFinished,
}) => {
  const root = await mkdtemp(join(tmpdir(), "awf-rpc-"));
  onTestFinished(() => rm(root, { recursive: true, force: true }));
  const handle = vi.fn();
  contribute({ handle } as unknown as PluginServerContext);
  const projects = [{ projectId: "here", projectRootPath: root }];
  const context = { paseo: { projects: { list: async () => ({ projects }) } } };
  const get = (contract: typeof versionRpc | typeof countsRpc, projectId = "here") => {
    const handler = handle.mock.calls.find(([rpc]) => rpc === contract)?.[1];
    return handler(contract.input.parse({ projectId }), context);
  };
  await expect(get(versionRpc, root)).rejects.toThrow();
  await expect(get(versionRpc)).resolves.toBeNull();
  await mkdir(join(root, ".awf"));
  await writeFile(join(root, ".awf", "VERSION"), "0.70.0\n");
  await expect(get(versionRpc)).resolves.toBe("0.70.0");
  await expect(get(countsRpc)).resolves.toMatchObject({
    version: "0.70.0",
    efforts: 0,
    topics: 0,
    worktrees: 0,
    pending: 0,
  });
  await writeFile(join(root, ".awf", "VERSION"), "0.71.0\n");
  await expect(get(countsRpc)).resolves.toMatchObject({ version: "0.71.0" });
  await writeFile(join(root, ".awf", "VERSION"), "broken\n");
  await expect(get(countsRpc)).rejects.toThrow();
  await rm(join(root, ".awf", "VERSION"));
  await expect(get(countsRpc)).resolves.toBeNull();
});
