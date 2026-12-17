import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import { RouterProvider } from "react-router"

import "./index.css"
import { ThemeProvider } from "@/components/theme-provider.tsx"
import { router } from "@/router"

// After a new version is deployed, a tab opened earlier may ask for a page
// file that the server no longer has. Reload to get the new version, but at
// most once a minute so a file that is truly missing cannot loop.
window.addEventListener("vite:preloadError", (event) => {
  const key = "fileboard:reloaded-for-missing-file"
  const last = Number(sessionStorage.getItem(key) ?? 0)
  if (Date.now() - last < 60_000) return
  sessionStorage.setItem(key, String(Date.now()))
  event.preventDefault()
  window.location.reload()
})

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ThemeProvider>
      <RouterProvider router={router} />
    </ThemeProvider>
  </StrictMode>
)
