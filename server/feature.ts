import { isRecord } from "paseo-plugin-core";
import type { Feature, Json } from "paseo-plugin-core/runtime/modules";
import gt from "semver/functions/gt.js";
import valid from "semver/functions/valid.js";

// Renderer records accepted by core can be displayed even when SemVer cannot compare them.
function isVersion(value: unknown): value is string {
  return typeof value === "string" && value.length > 0 && value.length <= 256;
}

function isCount(value: unknown) {
  return value === null || (typeof value === "number" && Number.isSafeInteger(value) && value >= 0);
}

function release(input: Json) {
  if (!isRecord(input) || !isVersion(input.version) || typeof input.tag !== "string") {
    throw new Error("Expected an AWF version and a release tag");
  }
  const latest = valid(input.tag);
  if (!latest) throw new Error("Invalid AWF release");
  return { latest, version: input.version };
}

export default {
  operations: {
    "awf.version": {
      validate(version) {
        if (version !== null && !isVersion(version)) throw new Error("Invalid AWF version");
      },
      execute: (version) => version,
    },
    "awf.counts": {
      validate(status) {
        if (status === null) return;
        if (!isRecord(status) || !isVersion(status.version)) throw new Error("Invalid AWF status");
        for (const key of ["efforts", "worktrees", "topics", "pending"]) {
          if (!isCount(status[key])) throw new Error(`Invalid AWF count for ${key}`);
        }
      },
      execute: (status) => status,
    },
    "awf.update": {
      validate(input) {
        release(input);
      },
      execute(input) {
        const { latest, version } = release(input);
        return gt(latest, version) ? latest : null;
      },
    },
  },
} satisfies Feature;
