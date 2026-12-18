import { defineConfig } from "vitest/config";
import preact from "@preact/preset-vite";

export default defineConfig({
  root: "app",
  base: "/point-plotter/",
  publicDir: "../public",
  plugins: [preact()],
  build: {
    outDir: "../dist",
    emptyOutDir: true,
  },
  test: {
    include: ["**/*.test.{js,jsx,ts,tsx}"],
  },
});
