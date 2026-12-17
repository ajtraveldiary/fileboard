# Using UI components

- Build every screen from what is already installed. Check these folders first:
  - `src/components/reui/`: ReUI widgets (data-grid/, filters/, cascader/, number-field, stepper, date-selector, badge, alert, frame, file-type, sortable, icon-tile)
  - `src/components/number-input.tsx`: ReUI number field with − / + steppers for whole numbers (pay, days)
  - `src/components/ui/`: shadcn Base UI primitives (button, input, dialog, tabs, popover, calendar, select, ...)
  - `src/hooks/`: use-file-upload, use-copy-to-clipboard, use-mobile
- Prefer the ReUI version when both exist (for example `@/components/reui/badge` over a shadcn badge).
- Need something that is not installed? Follow `docs/rules/installing-components.md`. Do not hand-write a replacement.
- Icons: `lucide-react` only. No other icon packages, no inline SVG icon sets.
- Primitives are Base UI (`@base-ui/react`), not Radix:
  - There is no `asChild`. To make a trigger render as another component, use `render`:
    `<PopoverTrigger render={<Button variant="outline" />}>...</PopoverTrigger>`
  - Never put a `<Button>` inside a `*Trigger` as a child: that nests `<button>` in `<button>`.
- Data tables use the ReUI Data Grid (`@/components/reui/data-grid/*`, built on TanStack Table). Do not build tables by hand.
- Date range pickers use `ui/calendar` in a `ui/popover`, or `reui/date-selector`.
- Style with Tailwind v4 utilities and the theme variables in `src/index.css` (`bg-background`, `text-muted-foreground`, ...). No hard-coded colors.
- Treat `src/components/ui/` and `src/components/reui/` as vendored. Change them only to fix a real bug, and say so, because a reinstall overwrites them.
