import { defineRpc } from "@getpaseo/plugin";
import {
  AWF,
  type AwfProjectVersion,
  type AwfStatus,
  isAwfProjectVersions,
} from "paseo-plugin-core/contracts/awf";
import { z } from "zod";

const project = z.strictObject({ projectId: z.string().min(1) });
const version = z.string().min(1);
export const versionRpc = defineRpc({
  name: AWF.version.name,
  input: project,
  output: z.custom<string | null>(AWF.version.isResult),
});
export const countsRpc = defineRpc({
  name: AWF.counts.name,
  input: project,
  output: z.custom<AwfStatus | null>(AWF.counts.isResult),
});
export const updateRpc = defineRpc({
  name: AWF.update.name,
  input: z.strictObject({ version: version.max(256) }),
  output: z.custom<string | null>(AWF.update.isResult),
});

export const versionsRpc = defineRpc({
  name: "awf.versions",
  input: z.strictObject({ serverId: z.string().min(1) }),
  output: z.custom<AwfProjectVersion[]>(isAwfProjectVersions),
});
