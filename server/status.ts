import { execFile } from "node:child_process";
import { lstat, readdir, readFile } from "node:fs/promises";
import { dirname, join, relative } from "node:path";
import { promisify } from "node:util";
import { parse } from "yaml";

async function stat(path: string) {
  try {
    return await lstat(path);
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === "ENOENT") return null;
    throw error;
  }
}

async function entries(dir: string) {
  const info = await stat(dir);
  if (!info) return [];
  if (!info.isDirectory()) throw new Error("Expected a directory");
  return readdir(dir, { withFileTypes: true });
}

// Git lists the primary checkout first, even from a linked worktree.
// AWF stores effort memory there, and creates worktrees immediately under .awf/worktrees.
async function shared(root: string) {
  if (!(await stat(join(root, ".git")))) return { primary: root, worktrees: 0 };
  const { stdout } = await promisify(execFile)(
    "git",
    ["--no-optional-locks", "-C", root, "worktree", "list", "--porcelain", "-z"],
    {
      timeout: 5000,
      env: Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith("GIT_"))),
    },
  );
  const paths = stdout
    .split("\0\0")
    .filter((block) => block.startsWith("worktree ") && !block.includes("\0prunable "))
    .map((block) => block.slice(9, block.indexOf("\0")));
  const primary = paths[0];
  if (!primary) throw new Error("No primary checkout");
  const base = join(primary, ".awf", "worktrees");
  return {
    primary,
    worktrees: paths.filter(
      (path) => dirname(path) === base && /^[a-z0-9][a-z0-9_-]*\.[a-z0-9][a-z0-9_-]*$/i.test(relative(base, path)),
    ).length,
  };
}

async function active(primary: string) {
  const base = join(primary, ".awf");
  if ((await stat(base))?.isSymbolicLink()) throw new Error("Expected an AWF directory");
  const dir = join(base, "efforts");
  let count = 0;
  for (const entry of await entries(dir)) {
    if (
      entry.isDirectory() &&
      /^[a-z0-9][a-z0-9_-]*$/i.test(entry.name) &&
      (await stat(join(dir, entry.name, "memory.md")))?.isFile()
    )
      count++;
  }
  return count;
}

async function pending(path: string) {
  const source = await readFile(path, "utf8");
  const header = /^---[ \t]*\r?\n([\s\S]*?)^---[ \t]*\r?$/m.exec(source);
  if (header?.index !== 0) throw new Error("Missing decision metadata");
  const fields: unknown = parse(header[1] ?? "", { maxAliasCount: 0 });
  if (!fields || typeof fields !== "object") throw new Error("Missing decision metadata");
  // Older AWF adopters used status directly, before OKF introduced draft and stable.
  const state = "decision_status" in fields ? fields.decision_status : "status" in fields ? fields.status : null;
  if (state === "pending") return true;
  if (state === "accepted" || state === "active") return false;
  throw new Error("Unknown decision status");
}

async function countMarkdown(dir: string, include?: (file: string) => Promise<boolean>): Promise<number> {
  let count = 0;
  for (const entry of await entries(dir)) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) count += await countMarkdown(path, include);
    else if (
      entry.isFile() &&
      /\.md$/i.test(entry.name) &&
      !/^(?:index|log)\.md$/i.test(entry.name) &&
      (!include || (await include(path)))
    )
      count++;
  }
  return count;
}

export async function readCounts(root: string) {
  const checkout = shared(root);
  const docs = join(root, "docs");
  async function documents(kind: "topics" | "decisions") {
    if ((await stat(docs))?.isSymbolicLink()) throw new Error("Expected a docs directory");
    return countMarkdown(join(docs, kind), kind === "decisions" ? pending : undefined);
  }
  // An unavailable category should not look empty or hide the other counts.
  const [efforts, worktrees, topics, decisions] = await Promise.all([
    checkout.then(({ primary }) => active(primary)).catch(() => null),
    checkout.then((data) => data.worktrees).catch(() => null),
    documents("topics").catch(() => null),
    documents("decisions").catch(() => null),
  ]);
  return { efforts, worktrees, topics, pending: decisions };
}
