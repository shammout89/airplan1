import vinext from "vinext";
import { defineConfig } from "vite";
import hostingConfig from "./.openai/hosting.json";
import { readExecutionProfile } from "./scripts/execution-profile.mjs";
import { configureToolEnvironment } from "./scripts/tool-environment.mjs";
import { sites } from "./scripts/vite/sites-vite-plugin";
import { connectorPreview } from "./scripts/vite/connector-preview-plugin.mjs";

const SITE_CREATOR_PLACEHOLDER_DATABASE_ID =
  "00000000-0000-4000-8000-000000000000";

const { d1, r2 } = hostingConfig;

// macOS Seatbelt blocks FSEvents, so Codex previews need polling for HMR.
const isCodexSeatbeltSandbox = process.env.CODEX_SANDBOX === "seatbelt";
const managedLinux = readExecutionProfile() === "managed-linux";

export default defineConfig(async ({ command }) => {
  configureToolEnvironment(process.cwd());

  // Wrangler snapshots its log path while the Cloudflare plugin is imported.
  const { cloudflare } = await import("@cloudflare/vite-plugin");

  const serve = command === "serve";

  return {
    server: {
      ...(managedLinux
        ? { host: "0.0.0.0", allowedHosts: ["terminal.local"] }
        : {}),
      ...(isCodexSeatbeltSandbox
        ? { watch: { useFsEvents: false, usePolling: true } }
        : {}),
    },
    plugins: [
      vinext(),
      sites({ mockAuth: !managedLinux }),
      connectorPreview(),
      cloudflare({
        viteEnvironment: { name: "rsc", childEnvironments: ["ssr"] },
        inspectorPort: false,
        // Plugin v2 uses the native camelCase Worker config. The entry Worker
        // must set an entrypoint; otherwise the plugin treats it as assets-only.
        config: (loaded) => ({
          ...loaded,
          worker: {
            ...loaded.worker,
            entrypoint: "./worker/index.ts",
            compatibilityFlags: ["nodejs_compat", "fetch_redirect_error"],
            // One hourly pass; each workspace runs only when its own interval has passed.
            triggers: [{ type: "scheduled", schedule: "23 * * * *" }],
            env: {
              ...(d1
                ? {
                    [d1]: {
                      type: "d1",
                      name: "site-creator-d1",
                      id: SITE_CREATOR_PLACEHOLDER_DATABASE_ID,
                    },
                  }
                : {}),
              ...(r2
                ? { [r2]: { type: "r2", name: "site-creator-r2" } }
                : {}),
              ...(serve
                ? {
                    CONNECTORS: {
                      type: "worker",
                      worker: "sites-connector-preview",
                      exportName: "ConnectorPreview",
                    },
                  }
                : {}),
            },
          },
        }),
        ...(serve
          ? {
              auxiliaryWorkers: [
                {
                  config: {
                    name: "sites-connector-preview",
                    entrypoint: "./scripts/connector-preview/worker.mjs",
                    compatibilityDate: "2026-05-15",
                  },
                },
              ],
            }
          : {}),
      }),
    ],
  };
});
