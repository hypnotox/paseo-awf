import { gt, valid } from "semver";

export async function availableUpdate(version: string, request: typeof fetch = fetch) {
  const response = await request("https://api.github.com/repos/hypnotox/agentic-workflows/releases/latest", {
    headers: { Accept: "application/vnd.github+json", "User-Agent": "paseo-awf" },
    signal: AbortSignal.timeout(5000),
  });
  if (!response.ok) throw new Error(`Release lookup returned HTTP ${response.status}`);
  const body: unknown = await response.json();
  const latest =
    body && typeof body === "object" && "tag_name" in body && typeof body.tag_name === "string"
      ? valid(body.tag_name)
      : null;
  if (!latest) throw new Error("Invalid AWF release");
  return gt(latest, version) ? latest : null;
}
