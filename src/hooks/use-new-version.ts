import { useEffect, useState } from "react"
import { useRegisterSW } from "virtual:pwa-register/react"

import { isNewVersionDeployed } from "@/lib/app-version"

/** How often an open tab checks for a new version. */
const checkEveryMs = 5 * 60 * 1000

/**
 * Whether a newer version of the app has been deployed than this tab runs,
 * and how to switch to it. Checks when the clerk comes back to the tab and
 * every few minutes while it is in view. Off in development, where Vite
 * reloads changes itself.
 *
 * The service worker keeps the app's files on the device. When it runs, it
 * finds the new version and downloads it before the notice shows. Where it
 * does not run (not installed yet, or the browser blocks it), the deployed
 * page is compared with this one instead.
 */
export function useNewVersion(enabled = import.meta.env.PROD) {
  const [registration, setRegistration] = useState<ServiceWorkerRegistration>()
  const [deployed, setDeployed] = useState(false)
  const {
    needRefresh: [workerReady],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW: (_url, registered) => setRegistration(registered),
  })
  const available = workerReady || deployed

  useEffect(() => {
    if (!enabled || available) return
    let stopped = false
    let checking = false

    async function check() {
      if (checking || document.visibilityState !== "visible") return
      checking = true
      if (registration?.active) {
        // Offline the check fails; the next one tries again.
        await registration.update().catch(() => undefined)
      } else if ((await isNewVersionDeployed()) && !stopped) {
        setDeployed(true)
      }
      checking = false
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
  }, [enabled, available, registration])

  function reload() {
    if (workerReady) void updateServiceWorker()
    else window.location.reload()
  }

  return { available, reload }
}
