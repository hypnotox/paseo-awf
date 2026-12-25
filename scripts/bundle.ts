import { readFile } from "node:fs/promises";
import { build } from "esbuild";
import { bundleHooks, updateBundle } from "paseo-plugin-core/bundle";

const root = new URL("../", import.meta.url);
const mode = process.argv.includes("--check") ? "check" : "write";
await bundleHooks(build, root, [{ entry: "server/feature.ts", output: "server/core.mjs" }], mode);
const license = await readFile(new URL("node_modules/semver/LICENSE", root), "utf8");
await updateBundle(root, "server/semver.LICENSE", license, mode);
