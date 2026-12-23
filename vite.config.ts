// @lovable.dev/vite-tanstack-config already includes the following — do NOT add them manually
// or the app will break with duplicate plugins:
//   - TanStack devtools (dev-only, first), tanstackStart, viteReact, tailwindcss, tsConfigPaths,
//     nitro (build-only using cloudflare as a default target), VITE_* env injection, @ path alias,
//     React/TanStack dedupe, error logger plugins, and sandbox detection (port/host/strictPort).
// Never set ssr.external or resolve.external: the Worker has no runtime module resolution, so
// the build fails. Never add compression (compressPublicAssets, vite-plugin-compression):
// hosting already compresses at the edge.
// You can pass additional config via defineConfig({ vite: { ... }, etc... }) if needed.
import { defineConfig } from "@lovable.dev/vite-tanstack-config";

import { existsSync } from "node:fs";

// scripts/ is gitignored, so clones outside Lovable (Vercel) don't have the API contract generator.
// Its output (expo/lib/api.gen.ts, api-contract.json) is committed, so the build can skip it there.
const contractModule = "./scripts/api-contract";
const contractPlugins = existsSync(new URL(`${contractModule}.ts`, import.meta.url))
  ? [(await import(/* @vite-ignore */ `${contractModule}.ts`)).apiContractPlugin()]
  : [];

export default defineConfig({
  vite: { plugins: contractPlugins },
  tanstackStart: {
    // Redirect TanStack Start's bundled server entry to src/server.ts (our SSR error wrapper).
    // nitro/vite builds from this
    server: { entry: "server" },
  },
});
