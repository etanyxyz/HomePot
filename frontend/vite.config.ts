import { defineConfig } from "vitest/config";

// One ES module output, no CDN, works offline (plan §2). The bundle is
// committed at custom_components/homepot/www/homepot-panel.js.
export default defineConfig({
  build: {
    lib: {
      entry: "src/homepot-panel.ts",
      formats: ["es"],
      fileName: () => "homepot-panel.js",
    },
    outDir: "dist",
    emptyOutDir: true,
    minify: true,
    target: "es2022",
    modulePreload: { polyfill: false },
  },
  test: {
    environment: "happy-dom",
    include: ["test/**/*.test.ts"],
  },
});
