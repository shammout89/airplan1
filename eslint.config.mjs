import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
// ESLint 10 resolves imports from this config's own directory, so the plugin is
// taken from the eslint-config-next entry that already registers it (npm nests
// that package when its ESLint peer range is narrower than ESLint 10).
const jsxA11y = nextVitals
  .map((config) => config.plugins?.["jsx-a11y"])
  .find(Boolean);

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  globalIgnores([
    "dist/**",
    "dist-node/**",
    ".vinext/**",
    ".cloudflare/**",
    ".wrangler/**",
    ".sites-runtime/**",
    "outputs/**",
    "work/**",
  ]),
  {
    files: ["app/**/*.{ts,tsx}"],
    rules: {
      ...jsxA11y.flatConfigs.recommended.rules,
      // Focus moves into the field the user just revealed (a dialog opened, or
      // an inline edit started on the row they clicked), which WAI-ARIA APG
      // recommends. A blanket ban would degrade that flow, and this
      // environment cannot re-verify focus behaviour in a browser.
      "jsx-a11y/no-autofocus": "off",
      // A backdrop click is an auxiliary shortcut: the dialog has its own
      // close button and Escape handling, and scripts/a11y-audit.mjs requires a
      // keyboard path for every interactive role while allowing
      // role="presentation" backdrops.
      "jsx-a11y/click-events-have-key-events": "off",
      // onKeyDown on a non-interactive container is the dialog's own Escape
      // handler: the keyboard direction of this rule, not the failure it
      // guards against. Mouse handlers are still checked.
      "jsx-a11y/no-noninteractive-element-interactions": [
        "error",
        { handlers: ["onClick", "onMouseDown", "onMouseUp", "onKeyPress", "onKeyUp"] },
      ],
    },
  },
  {
    files: ["components/ui/**/*.{ts,tsx}", "hooks/use-mobile.ts"],
    rules: {
      // These files are vendored verbatim from shadcn@4.17.0. Keep the
      // registry source intact while applying the stricter rules to Site code.
      "@typescript-eslint/no-unused-vars": "off",
      "react-hooks/purity": "off",
      "react-hooks/set-state-in-effect": "off",
    },
  },
]);

export default eslintConfig;
