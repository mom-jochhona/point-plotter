import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { expect, test as base } from "@playwright/test";

export { expect };

export const test = base.extend({
  page: async ({ page }, use, testInfo) => {
    if (process.env.E2E_COVERAGE !== "1") {
      await use(page);
      return;
    }

    const client = await page.context().newCDPSession(page);
    await client.send("Debugger.enable");
    await client.send("Profiler.enable");
    await client.send("Profiler.startPreciseCoverage", {
      callCount: false,
      detailed: true,
    });

    try {
      await use(page);
    } finally {
      const { result } = await client.send("Profiler.takePreciseCoverage");
      const baseUrl = testInfo.project.use.baseURL;
      const appOrigin = new URL(baseUrl).origin;
      const scripts = [];

      for (const script of result) {
        if (!script.url.startsWith(appOrigin)) continue;

        const pathname = new URL(script.url).pathname;
        if (
          pathname !== "/app.jsx" &&
          !pathname.startsWith("/app/") &&
          !pathname.startsWith("/lib/")
        ) {
          continue;
        }

        const { scriptSource } = await client.send("Debugger.getScriptSource", {
          scriptId: script.scriptId,
        });

        scripts.push({
          url: script.url,
          source: scriptSource,
          functions: script.functions,
        });
      }

      await client.send("Profiler.stopPreciseCoverage");
      await client.detach();

      const outputDirectory = join(process.cwd(), ".coverage", "e2e");
      await mkdir(outputDirectory, { recursive: true });
      const outputFile = join(
        outputDirectory,
        `coverage-${testInfo.workerIndex}-${testInfo.parallelIndex}-${testInfo.testId}.json`,
      );

      await writeFile(outputFile, JSON.stringify({ scripts }, null, 2));
    }
  },
});
