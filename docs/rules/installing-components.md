# Installing components

- Install with the shadcn CLI only, not the ReUI MCP server (its daily requests are limited):
  `npx shadcn add @reui/<name> -y`
- Registry, already in `components.json`: `"@reui": "https://reui.io/r/{style}/{name}.json"` (style is `base-nova`).
- Free only. Allowed:
  - ReUI primitives and hooks: `@reui/data-grid`, `@reui/stepper`, `@reui/use-file-upload`, ...
  - Free examples: `@reui/c-<component>-<n>`, used as reference code only. Do not keep example files in `src/components/examples/`: copy what you need into app code, then delete the example.
  - Standard shadcn components ReUI depends on (`npx shadcn add button dialog ...`).
- Never install Pro blocks (names without `c-`, such as `dashboard-1`, `app-shell-3`), custom icon packs, or anything that asks for a license key.
- Not sure if an item is free? Check it before installing. 200 means free, 401 means Pro:
  `curl -sL -o /dev/null -w "%{http_code}" https://reui.io/r/base-nova/<name>.json`
- See what an item contains without installing: `npx shadcn view @reui/<name>`
- Do not overwrite existing files unless asked (`--overwrite` is off by default).
- After installing, run `npm run build` and fix:
  - TanStack/other type imports flagged by `verbatimModuleSyntax`: change them to `import type`.
  - Triggers wrapping a `<Button>`: use the `render` prop (see `docs/rules/ui-components.md`).
- Remove npm packages that nothing in `src` imports anymore.
