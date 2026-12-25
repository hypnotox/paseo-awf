import { AWF } from "paseo-plugin-core/contracts/awf";
import type { Feature, Json } from "paseo-plugin-core/runtime/modules";
import gt from "semver/functions/gt.js";
import valid from "semver/functions/valid.js";

function release(input: Json) {
  if (!AWF.update.isInput(input)) {
    throw new Error("Expected an AWF version and a release tag");
  }
  const latest = valid(input.tag);
  if (!latest) throw new Error("Invalid AWF release");
  return { latest, version: input.version };
}

export default {
  operations: {
    [AWF.version.name]: {
      validate(version) {
        if (!AWF.version.isInput(version)) throw new Error("Invalid AWF version");
      },
      execute: (version) => version,
    },
    [AWF.counts.name]: {
      validate(status) {
        if (!AWF.counts.isInput(status)) throw new Error("Invalid AWF counts");
      },
      execute: (status) => status,
    },
    [AWF.update.name]: {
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
