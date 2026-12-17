import { mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { spawn } from "node:child_process";
import { join } from "node:path";

const coverageDirectory = join(process.cwd(), ".coverage", "e2e");
const reportDirectory = join(process.cwd(), "coverage", "e2e");

await rm(coverageDirectory, { recursive: true, force: true });
await rm(reportDirectory, { recursive: true, force: true });
await mkdir(coverageDirectory, { recursive: true });

const command = process.platform === "win32" ? "npx.cmd" : "npx";
const result = await new Promise((resolve) => {
  const child = spawn(
    command,
    ["playwright", "test", "--config=playwright.config.js"],
    {
      stdio: "inherit",
      env: { ...process.env, E2E_COVERAGE: "1" },
    },
  );
  child.on("error", () => resolve(1));
  child.on("exit", (code) => resolve(code ?? 1));
});

const files = (await readdir(coverageDirectory)).filter((file) =>
  file.endsWith(".json"),
);
if (files.length === 0) {
  console.error("No browser coverage was collected.");
  process.exit(result || 1);
}

const scripts = new Map();
for (const file of files) {
  const report = JSON.parse(
    await readFile(join(coverageDirectory, file), "utf8"),
  );
  for (const script of report.scripts) {
    const current = scripts.get(script.url) ?? {
      source: script.source,
      ranges: new Map(),
    };
    for (const range of script.functions.flatMap((fn) => fn.ranges)) {
      const key = `${range.startOffset}:${range.endOffset}`;
      const existing = current.ranges.get(key);
      current.ranges.set(key, {
        startOffset: range.startOffset,
        endOffset: range.endOffset,
        count: (existing?.count ?? 0) + range.count,
      });
    }
    scripts.set(script.url, current);
  }
}

const reports = [];
for (const [url, script] of scripts) {
  const ranges = [...script.ranges.values()];
  const boundaries = [
    ...new Set(
      ranges.flatMap(({ startOffset, endOffset }) => [startOffset, endOffset]),
    ),
  ].sort((a, b) => a - b);
  let totalBytes = 0;
  let coveredBytes = 0;

  for (let index = 0; index < boundaries.length - 1; index += 1) {
    const start = boundaries[index];
    const end = boundaries[index + 1];
    if (end <= start) continue;

    const active = ranges.filter(
      (range) => range.startOffset <= start && range.endOffset >= end,
    );
    if (active.length === 0) continue;

    const innermost = active.reduce((smallest, range) =>
      range.endOffset - range.startOffset <
      smallest.endOffset - smallest.startOffset
        ? range
        : smallest,
    );
    const bytes = end - start;
    totalBytes += bytes;
    if (innermost.count > 0) coveredBytes += bytes;
  }

  if (totalBytes === 0) continue;
  reports.push({
    file: new URL(url).pathname,
    coveredBytes,
    totalBytes,
    percent: Number(((coveredBytes / totalBytes) * 100).toFixed(2)),
  });
}

reports.sort((a, b) => a.file.localeCompare(b.file));
const total = reports.reduce(
  (sum, item) => ({
    coveredBytes: sum.coveredBytes + item.coveredBytes,
    totalBytes: sum.totalBytes + item.totalBytes,
  }),
  { coveredBytes: 0, totalBytes: 0 },
);
const overall = total.totalBytes
  ? (total.coveredBytes / total.totalBytes) * 100
  : 0;

await mkdir(reportDirectory, { recursive: true });
await writeFile(
  join(reportDirectory, "coverage.json"),
  JSON.stringify(
    {
      metric: "V8 byte coverage",
      total: { ...total, percent: Number(overall.toFixed(2)) },
      files: reports,
    },
    null,
    2,
  ),
);

const rows = reports
  .map(
    (item) =>
      `<tr><td>${item.file}</td><td>${item.percent.toFixed(2)}%</td><td>${item.coveredBytes}</td><td>${item.totalBytes}</td></tr>`,
  )
  .join("\n");
const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Playwright E2E coverage</title>
<style>
body{font:16px system-ui,sans-serif;max-width:960px;margin:3rem auto;padding:0 1rem;color:#222}
table{border-collapse:collapse;width:100%;margin-top:1.5rem}
th,td{text-align:left;padding:.65rem;border-bottom:1px solid #ddd}
td:not(:first-child),th:not(:first-child){text-align:right;font-variant-numeric:tabular-nums}
small{color:#555}
</style>
</head>
<body>
<h1>Playwright E2E coverage</h1>
<p><strong>${overall.toFixed(2)}%</strong> byte coverage across ${reports.length} application modules</p>
<small>Based on Chromium V8 executed byte ranges. This is a browser execution report, not Istanbul statement/branch coverage.</small>
<table><thead><tr><th>Module</th><th>Coverage</th><th>Executed bytes</th><th>Executable bytes</th></tr></thead><tbody>${rows}</tbody></table>
</body>
</html>`;
await writeFile(join(reportDirectory, "index.html"), html);

console.log("\nE2E browser coverage (V8 byte coverage)");
console.log("File".padEnd(42) + "Coverage".padStart(12));
for (const item of reports) {
  console.log(
    item.file.padEnd(42) + `${item.percent.toFixed(2)}%`.padStart(12),
  );
}
console.log("Overall".padEnd(42) + `${overall.toFixed(2)}%`.padStart(12));
console.log(`HTML report: ${join("coverage", "e2e", "index.html")}`);

process.exit(result);
