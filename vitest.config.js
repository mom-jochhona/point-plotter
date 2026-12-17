import { defineConfig, mergeConfig } from "vitest/config";
import viteConfig from "./vite.config.js";

export default mergeConfig(
  viteConfig,
  defineConfig({
    test: {
      exclude: ["tests/e2e/**", "**/node_modules/**"],
      coverage: {
        provider: "v8",
        include: ["app.jsx", "app/**/*.{js,jsx}", "lib/**/*.js"],
        exclude: ["**/*.test.{js,jsx}", "**/*.spec.{js,jsx}"],
        reporter: ["text", "html", "lcov"],
        reportsDirectory: "./coverage",
      },
    },
  }),
);
