import { mkdir, mkdtemp, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { PluginServerContext } from "@getpaseo/plugin/server";
import { connectRuntime, type Daemon } from "paseo-plugin-core/runtime";
import { expect, it, onTestFinished, vi } from "vitest";
import contribute from "../index.server.ts";
import { countsRpc, updateRpc, versionRpc, versionsRpc } from "../shared/rpc.ts";

async function setup() {
  const root = await mkdtemp(join(tmpdir(), "awf-rpc-"));
  vi.stubEnv("HOME", root);
  vi.stubEnv("USERPROFILE", root);
  onTestFinished(async () => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    await rm(root, { recursive: true, force: true });
  });
  const peer = join(root, "peer");
  const plugins = {
    "hypnotox-awf": { path: process.cwd() },
    "hypnotox-peer": { path: peer },
  };
  const projects = [{ projectId: "here", projectRootPath: root }];
  const paseo = {
    projects: { list: async () => ({ projects }) },
    hosts: { list: async () => ({ self: { serverId: "awf-test" } }) },
    config: { get: async () => ({ config: { plugins } }) },
  };
  const handle = vi.fn();
  const close = contribute({ handle, addHook: () => () => {} } as unknown as PluginServerContext);
  onTestFinished(close);
  const call = (
    contract: typeof versionRpc | typeof countsRpc | typeof updateRpc | typeof versionsRpc,
    input: unknown,
  ) => {
    const handler = handle.mock.calls.find(([rpc]) => rpc === contract)?.[1];
    return handler(contract.input.parse(input), { paseo });
  };
  return {
    root,
    projects,
    versions: (input: unknown) =>
      call(versionsRpc, input).then((value: unknown) => versionsRpc.output.parse(value)),
    get: (contract: typeof versionRpc | typeof countsRpc, projectId = "here") => call(contract, { projectId }),
    update: (version: string) => call(updateRpc, { version }),
    async joinPeer(source: string) {
      await mkdir(join(peer, "server"), { recursive: true });
      await writeFile(join(peer, "server/core.mjs"), source);
      await mkdir(join(peer, "node_modules"));
      await symlink(
        join(process.cwd(), "node_modules/paseo-plugin-core"),
        join(peer, "node_modules/paseo-plugin-core"),
        "junction",
      );
      const runtime = await connectRuntime({ id: "hypnotox-peer", paseo: paseo as unknown as Daemon });
      onTestFinished(() => runtime.close());
      return runtime;
    },
  };
}

it("resolves only registered projects, reading fresh repository state on each request", async () => {
  const { root, get } = await setup();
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

it("only offers newer releases and distinguishes a failed lookup from up to date", async () => {
  const { update } = await setup();
  const request = vi.fn(async () => Response.json({ tag_name: "v0.10.0" }));
  vi.stubGlobal("fetch", request);
  await expect(update("0.9.9")).resolves.toBe("0.10.0");
  await expect(update("0.10.0")).resolves.toBeNull();
  await expect(update("0.11.0")).resolves.toBeNull();
  request.mockResolvedValueOnce(new Response(null, { status: 403 }));
  await expect(update("0.10.0")).rejects.toThrow("HTTP 403");
  request.mockResolvedValueOnce(Response.json({ tag_name: "invalid" }));
  await expect(update("0.10.0")).rejects.toThrow("Invalid AWF release");
});

it("keeps local counts available while GitHub is slow or offline", async () => {
  const { root, get, update } = await setup();
  await mkdir(join(root, ".awf"));
  await writeFile(join(root, ".awf/VERSION"), "01.2.3");
  await mkdir(join(root, "docs/decisions"), { recursive: true });
  await writeFile(join(root, "docs/decisions/broken.md"), "no metadata");
  vi.stubGlobal("fetch", async () => {
    await expect(get(versionRpc)).resolves.toBe("01.2.3");
    await expect(get(countsRpc)).resolves.toMatchObject({ version: "01.2.3", efforts: 0, pending: null });
    throw new Error("offline");
  });
  await expect(update("1.2.3")).rejects.toThrow("offline");
  await expect(get(countsRpc)).resolves.toMatchObject({ topics: 0 });
});

it("lets peers intercept snapshots and the release comparison without project details", async () => {
  const { root, get, update, joinPeer } = await setup();
  await mkdir(join(root, ".awf"));
  await writeFile(join(root, ".awf/VERSION"), "1.0.0");
  vi.stubGlobal("fetch", async () => Response.json({ tag_name: "v2.0.0" }));
  await expect(get(versionRpc)).resolves.toBe("1.0.0");
  const peer = await joinPeer(`
    import assert from "node:assert/strict";
    export default { hooks: {
      "awf.version": {
        transform(version) { return version === "1.0.0" ? "1.1.0" : version },
        guard(version) { return version !== null || "missing marker" }
      },
      "awf.counts": {
        transform(status) {
          assert.deepEqual(status, { version: "1.0.0", efforts: 0, worktrees: 0, topics: 0, pending: 0 });
          return { ...status, pending: -1 };
        }
      },
      "awf.update": {
        transform(release) {
          assert.deepEqual(release, { version: "1.0.0", tag: "v2.0.0" });
          return { ...release, tag: "v0.9.0" };
        }
      }
    }};
  `);
  await expect(get(versionRpc)).resolves.toBe("1.1.0");
  await expect(get(countsRpc)).rejects.toThrow(/invalid AWF count/i);
  await expect(update("1.0.0")).resolves.toBeNull();
  await rm(join(root, ".awf/VERSION"));
  await expect(get(versionRpc)).rejects.toThrow("missing marker");
  await peer.close();
  await expect(get(versionRpc)).resolves.toBeNull();
  await expect(update("1.0.0")).resolves.toBe("2.0.0");
});

it("lists only registered AWF markers on the requested daemon, preserving unreadable entries", async () => {
  const { root, projects, versions } = await setup();
  const host = { serverId: "awf-test" };
  expect(() => versions({ ...host, path: root })).toThrow();
  await expect(versions({ serverId: "elsewhere" })).rejects.toThrow(/host/);
  projects.push(
    { projectId: "missing", projectRootPath: join(root, "missing") },
    { projectId: "broken", projectRootPath: join(root, "broken") },
  );
  await mkdir(join(root, "missing"));
  await mkdir(join(root, "broken/.awf"), { recursive: true });
  await writeFile(join(root, "broken/.awf/VERSION"), "bad");
  await mkdir(join(root, ".awf"));
  await writeFile(join(root, ".awf/VERSION"), "0.71.0");
  await expect(versions(host)).resolves.toEqual([
    { projectId: "here", version: "0.71.0" },
    { projectId: "broken", version: null },
  ]);
  projects.length = 0;
  await expect(versions(host)).resolves.toEqual([]);
});
