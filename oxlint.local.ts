import { defineConfig } from "oxlint";

// Project-owned lint rules for this Software Scope. hi writes this file once and never changes it.
export default defineConfig({
  overrides: [
    {
      // shadcn/ui primitives keep the shape the CLI writes, so `shadcn add --diff`
      // stays readable. pnpm-workspace.yaml only holds pnpm settings here, so the
      // monorepo check in ui-placement does not apply to this single package.
      files: ["ui/**"],
      rules: {
        "frontend-layers/ui-placement": "off",
        "func-style": "off",
        "import/consistent-type-specifier-style": "off",
        "sort-keys": "off",
      },
    },
  ],
  rules: {},
});
