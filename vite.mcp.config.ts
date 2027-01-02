import { copyFileSync } from "node:fs";
import path from "node:path";
import { defineConfig } from "vite";

// Builds the MCP server to one file, with everything it needs, beside the manifest for Claude Desktop
export default defineConfig({
  build: {
    ssr: "mcp/main.ts",
    outDir: "dist-mcp/wake-well",
    target: "node20",
    copyPublicDir: false,
    rollupOptions: { output: { entryFileNames: "index.mjs", codeSplitting: false } },
  },
  ssr: { noExternal: true },
  resolve: { alias: { "@": path.resolve(import.meta.dirname, "./src") } },
  plugins: [{
    name: "manifest",
    writeBundle: () => copyFileSync("mcp/manifest.json", "dist-mcp/wake-well/manifest.json"),
  }],
});
