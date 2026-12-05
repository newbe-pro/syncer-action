import { defineConfig } from "vite-plus"

export default defineConfig({
  test: {
    // Vitest v4 compatibility: preserve mock call history.
    // Remove after tests no longer rely on calls from setup or earlier tests.
    // https://viteplus.dev/guide/vitest-v5#remove-unneeded-compatibility-settings
    // https://vitest.dev/guide/migration/#clearmocks-is-enabled-by-default
    clearMocks: false,
  },
  fmt: {
    semi: false,
    printWidth: 200,
    ignorePatterns: ["**/*.md", "**/*.mdx", "**/*.json", "**/*.jsonc", "**/*.toml", "**/*.yaml", "**/*.yml", "**/*.html", "pnpm-lock.yaml", "node_modules/**"],
  },
  lint: {
    jsPlugins: [{ name: "vite-plus", specifier: "vite-plus/oxlint-plugin" }],
    rules: { "vite-plus/prefer-vite-plus-imports": "error" },
    // typeCheck stays off: tsc (npm run typecheck) owns type checking; Vite+'s checker reports false positives here.
    options: { typeAware: true },
    ignorePatterns: ["node_modules/**"],
  },
})
