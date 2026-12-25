import { execFile } from "node:child_process";
import { mkdir, mkdtemp, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { promisify } from "node:util";
import { afterEach, beforeEach, expect, it } from "vitest";
import { availableUpdate } from "../server/release.ts";
import { readCounts } from "../server/status.ts";

let root: string;
beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), "awf-view-"));
});
afterEach(() => rm(root, { recursive: true, force: true }));

async function file(path: string, text = "") {
  const full = join(root, path);
  await mkdir(dirname(full), { recursive: true });
  await writeFile(full, text);
}
const empty = { efforts: 0, worktrees: 0, topics: 0, pending: 0 };

it("reports zero when optional directories are absent", async () => {
  expect(await readCounts(root)).toEqual(empty);
});

it("counts active efforts, nested topics and pending decisions without following links", async () => {
  await file(".awf/efforts/valid_1/memory.md");
  await file(".awf/efforts/bad.slug/memory.md");
  await file(".awf/efforts/no-memory/notes.md");
  await file(".awf/effort-archive/old/memory.md");
  await file(".awf/worktrees/stale.default/README.md");
  await file("docs/topics/global.md");
  await file("docs/topics/sub/feature.MD");
  await file("docs/topics/sub/index.md");
  await file("docs/topics/log.md");
  await file("docs/topics/other.txt");
  await symlink(root, join(root, "docs/topics/loop"));
  await file("docs/decisions/api.md", "---\r\ndecision_status: 'pending' # proposal\r\nstatus: draft\r\n---\r\n");
  await file(
    "docs/decisions/v2/other.md",
    "---\ndecision_status: accepted\nstatus: draft\n---\ndecision_status: pending",
  );
  await file("docs/decisions/index.md", "decision_status: pending");
  expect(await readCounts(root)).toEqual({ ...empty, efforts: 1, topics: 2, pending: 1 });
});

it("recognizes the legacy ADR status field", async () => {
  await file("docs/decisions/older.md", "---\nstatus: pending\n---\n");
  expect((await readCounts(root)).pending).toBe(1);
});

it.each(["status: draft", "decision_status: unknown", "scalar", "decision_status: ["])(
  "keeps other counts when ADR metadata is ambiguous (%s)",
  async (metadata) => {
    await file("docs/topics/current.md");
    await file("docs/decisions/broken.md", `---\n${metadata}\n---\n`);
    expect(await readCounts(root)).toEqual({ ...empty, topics: 1, pending: null });
  },
);

it("shares efforts and AWF worktrees across linked checkouts but reads their own docs", async () => {
  const git = (...args: string[]) => promisify(execFile)("git", ["-C", root, ...args]);
  await git("init", "-b", "main");
  await git(
    "-c",
    "user.name=Fixture",
    "-c",
    "user.email=test@example.invalid",
    "-c",
    "commit.gpgsign=false",
    "commit",
    "--allow-empty",
    "-m",
    "fixture",
  );
  await file(".awf/efforts/feature/memory.md");
  await file("docs/topics/root.md");
  const linked = join(root, ".awf/worktrees/feature.default");
  await git("worktree", "add", "--detach", linked);
  await git("worktree", "add", "--detach", join(root, "other"));
  expect(await readCounts(linked)).toEqual({ ...empty, efforts: 1, worktrees: 1 });
  expect(await readCounts(root)).toEqual({ ...empty, efforts: 1, worktrees: 1, topics: 1 });
});

it("only offers newer releases and distinguishes a failed lookup from up to date", async () => {
  const release = async () => Response.json({ tag_name: "v0.10.0" });
  expect(await availableUpdate("0.9.9", release)).toBe("0.10.0");
  expect(await availableUpdate("0.10.0", release)).toBeNull();
  expect(await availableUpdate("0.11.0", release)).toBeNull();
  await expect(availableUpdate("0.10.0", async () => new Response(null, { status: 403 }))).rejects.toThrow();
  await expect(availableUpdate("0.10.0", async () => Response.json({ tag_name: "invalid" }))).rejects.toThrow();
});
