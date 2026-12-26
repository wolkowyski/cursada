import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

// eslint-config-next registers the jsx-a11y plugin but turns on only six of its rules.
// Reuse the plugin it already loaded and add its full recommended set.
const jsxA11y = nextVitals.find((config) => config.plugins?.["jsx-a11y"])?.plugins["jsx-a11y"];
if (!jsxA11y) throw new Error("eslint-config-next no longer registers jsx-a11y; add the plugin directly.");

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  { files: ["**/*.{jsx,tsx}"], rules: jsxA11y.flatConfigs.recommended.rules },
  // A sign that a function does too much, not a goal: an even list that reads better whole can be excused.
  { rules: { complexity: ["error", 15], "max-statements": ["error", 50] } },
  globalIgnores([".next/**", "out/**", "build/**", "next-env.d.ts", "coverage/**", "playwright-report/**"]),
]);

export default eslintConfig;
