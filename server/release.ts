export async function latestReleaseTag() {
  const response = await fetch("https://api.github.com/repos/hypnotox/agentic-workflows/releases/latest", {
    headers: { Accept: "application/vnd.github+json", "User-Agent": "paseo-awf" },
    signal: AbortSignal.timeout(5000),
  });
  if (!response.ok) throw new Error(`Release lookup returned HTTP ${response.status}`);
  const body: unknown = await response.json();
  if (!body || typeof body !== "object" || !("tag_name" in body) || typeof body.tag_name !== "string") {
    throw new Error("Invalid AWF release");
  }
  return body.tag_name;
}
