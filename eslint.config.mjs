import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    files: ["app/**/*.{ts,tsx}", "lib/**/*.{ts,tsx}"],
    rules: {
      // Performance guard: every image goes through OptimizedImage (CDN sizing, srcset, placeholder, fallback, zero CLS).
      "no-restricted-syntax": ["error", { selector: "JSXOpeningElement[name.name='img']", message: "Use <OptimizedImage> (app/Components/OptimizedImage.tsx) instead of a raw <img>." }],
      "no-console": ["error", { allow: ["warn", "error"] }],
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    "e2e/.results/**",
    "e2e/.report/**",
    "e2e/perf/*.mjs",
  ]),
]);

export default eslintConfig;
