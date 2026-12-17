import { useEffect, useState } from "react"

import { isNewVersionDeployed } from "@/lib/app-version"

/** How often an open tab checks for a new version. */
const checkEveryMs = 5 * 60 * 1000

/**
 * True once a newer version of the app has been deployed than this tab runs.
 * Checks when the clerk comes back to the tab and every few minutes while it
 * is in view. Off in development, where Vite reloads changes itself.
 */
export function useNewVersion(enabled = import.meta.env.PROD) {
  const [available, setAvailable] = useState(false)

  useEffect(() => {
    if (!enabled || available) return
    let stopped = false
    let checking = false

    async function check() {
      if (checking || document.visibilityState !== "visible") return
      checking = true
      const deployed = await isNewVersionDeployed()
      checking = false
      if (deployed && !stopped) setAvailable(true)
    }

    const timer = window.setInterval(check, checkEveryMs)
    document.addEventListener("visibilitychange", check)
    window.addEventListener("focus", check)
    return () => {
      stopped = true
      window.clearInterval(timer)
      document.removeEventListener("visibilitychange", check)
      window.removeEventListener("focus", check)
    }
  }, [enabled, available])

  return available
}
