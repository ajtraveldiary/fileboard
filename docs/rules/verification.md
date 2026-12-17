# Checking a change

- `npm run build` must pass (runs `tsc -b`, then `vite build`). Warnings about `"use client"` / `"use no memo"` directives are expected and harmless.
- `npm run lint` for app code.
- Dev server: the `fileboard-dev` entry in `.claude/launch.json` (`npm run dev`, port 5173).
- For UI changes, open the page, click through what changed and check the console for errors (nested `<button>` warnings mean a trigger needs the `render` prop).
