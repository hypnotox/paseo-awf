import { defineRpc } from "@getpaseo/plugin";
import { z } from "zod";

const project = z.strictObject({ projectId: z.string().min(1) });
const version = z.string().min(1);
const count = z.number().int().nonnegative().nullable();
export const versionRpc = defineRpc({ name: "awf.version", input: project, output: version.nullable() });
export const countsRpc = defineRpc({
  name: "awf.counts",
  input: project,
  output: z
    .object({
      version,
      efforts: count,
      worktrees: count,
      topics: count,
      pending: count,
    })
    .nullable(),
});
export const updateRpc = defineRpc({
  name: "awf.update",
  input: z.strictObject({ version: version.max(256) }),
  output: version.nullable(),
});
