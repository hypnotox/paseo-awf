import type { PluginClientContext } from "@getpaseo/plugin/client";
import { awfVersionsDirectory } from "paseo-plugin-core/contracts/awf";
import { versionsRpc } from "../shared/rpc";

export function provideVersions(client: Pick<PluginClientContext, "paseo" | "rpc">) {
  let stopped = false;
  let retry: ReturnType<typeof setTimeout> | undefined;
  let unregister: (() => void) | undefined;

  async function connect() {
    let serverId: string;
    try {
      serverId = (await client.paseo.hosts.list()).self.serverId;
    } catch {
      if (!stopped) retry = setTimeout(connect, 5000);
      return;
    }
    if (stopped) return;
    unregister = awfVersionsDirectory().register(serverId, async (input) => {
      if (stopped || input.serverId !== serverId) throw new Error("AWF host unavailable.");
      return client.rpc(versionsRpc, input);
    });
  }

  void connect();
  return () => {
    stopped = true;
    clearTimeout(retry);
    unregister?.();
  };
}
