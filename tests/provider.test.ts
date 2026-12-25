import type { PluginClientContext } from "@getpaseo/plugin/client";
import { awfVersionsDirectory } from "paseo-plugin-core/contracts/awf";
import { expect, it, onTestFinished, vi } from "vitest";
import { provideVersions } from "../client/provider.ts";
import { versionsRpc } from "../shared/rpc.ts";

function setup() {
  const self = { serverId: "awf-client" };
  const list = vi.fn(async () => ({ self }));
  const rpc = vi.fn(async () => []);
  const client = { paseo: { hosts: { list } }, rpc } as unknown as PluginClientContext;
  function start() {
    const stop = provideVersions(client);
    onTestFinished(stop);
    return stop;
  }
  const loader = () => awfVersionsDirectory().read().get(self.serverId);
  return { self, list, rpc, start, loader };
}

it("publishes the installed client's RPC only for its own host and lifetime", async () => {
  const { self, start, loader, rpc } = setup();
  const stop = start();
  await Promise.resolve();
  const load = loader();
  if (!load) throw new Error("Missing AWF loader");
  await expect(load({ serverId: "other" })).rejects.toThrow();
  await expect(load(self)).resolves.toEqual([]);
  expect(rpc).toHaveBeenCalledWith(versionsRpc, self);
  stop();
  expect(loader()).toBeUndefined();
  await expect(load(self)).rejects.toThrow();
  expect(rpc).toHaveBeenCalledTimes(1);
});

it("ignores host discovery that completes after cleanup", async () => {
  const { start, loader } = setup();
  const stop = start();
  stop();
  await Promise.resolve();
  expect(loader()).toBeUndefined();
});

it("recovers from a transient host lookup failure and cancels retries on cleanup", async () => {
  vi.useFakeTimers();
  onTestFinished(() => {
    vi.useRealTimers();
  });
  const { start, loader, list } = setup();
  list.mockRejectedValueOnce(new Error("offline"));
  const stop = start();
  await vi.advanceTimersByTimeAsync(5000);
  expect(loader()).toBeDefined();
  stop();
  list.mockRejectedValueOnce(new Error("offline"));
  const cancel = start();
  await Promise.resolve();
  cancel();
  await vi.advanceTimersByTimeAsync(5000);
  expect(list).toHaveBeenCalledTimes(3);
  expect(loader()).toBeUndefined();
});
