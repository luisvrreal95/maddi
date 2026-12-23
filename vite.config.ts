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

// The generator lives in scripts/, which .gitignore skips; these two files are committed on purpose
// (git add -f), so every clone has them: Lovable, Vercel and local.
import { apiContractPlugin } from "./scripts/api-contract";
import { loadEnv } from "vite";

// .env is not in git, so builds made from the repository (Lovable's preview and publish builds,
// Vercel) may get no VITE_SUPABASE_* values; the generated Supabase client then throws on load
// and every page and API call answers 500. These are the public (publishable) values only.
const fileEnv = loadEnv("production", process.cwd(), "VITE_");
const publicEnv = (name: string, fallback: string) =>
  JSON.stringify(process.env[name] || fileEnv[name] || fallback);
const supabaseDefine = {
  "import.meta.env.VITE_SUPABASE_URL": publicEnv(
    "VITE_SUPABASE_URL",
    "https://szmflagbbuxcuuxpvnkt.supabase.co",
  ),
  "import.meta.env.VITE_SUPABASE_PROJECT_ID": publicEnv(
    "VITE_SUPABASE_PROJECT_ID",
    "szmflagbbuxcuuxpvnkt",
  ),
  "import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY": publicEnv(
    "VITE_SUPABASE_PUBLISHABLE_KEY",
    "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InN6bWZsYWdiYnV4Y3V1eHB2bmt0Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjYzNDI0ODcsImV4cCI6MjA4MTkxODQ4N30.61eam46oYTUoo2d0-xMJhNsyDcXuBfpPI_2yiHbSyFY",
  ),
};

export default defineConfig({
  vite: { plugins: [apiContractPlugin()], define: supabaseDefine },
  tanstackStart: {
    // Redirect TanStack Start's bundled server entry to src/server.ts (our SSR error wrapper).
    // nitro/vite builds from this
    server: { entry: "server" },
  },
});
