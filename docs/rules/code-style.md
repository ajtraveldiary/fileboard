# Code style

- Stack: Vite 8, React 19, TypeScript (strict), Tailwind CSS v4.
- Imports use the `@/` alias for `src/` (`@/components/ui/button`, `@/lib/utils`).
- Type-only imports must use `import type` / `type X` (`verbatimModuleSyntax` is on).
- Merge class names with `cn` from `@/lib/utils`.
- Formatting follows `.prettierrc`: no semicolons, double quotes, 2 spaces, trailing commas (es5), Tailwind class sorting. Run `npm run format` on files you changed.
- `noUnusedLocals` / `noUnusedParameters` are off only because vendored ReUI code trips them. Still leave no unused code in app files (`npm run lint` reports it).
- Function components, named exports. Keep components in `src/components/`, hooks in `src/hooks/`, helpers in `src/lib/`.
- Theme: `ThemeProvider` in `src/components/theme-provider.tsx`; press `d` in the app to toggle dark mode.
