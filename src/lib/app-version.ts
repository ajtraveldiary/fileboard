/**
 * Tells whether a newer build of the app has been deployed than the one this
 * tab is running. Every build gives the app's script a new file name
 * ("/assets/index-<hash>.js"), so the deployed index.html names a different
 * script once there is a new version.
 */

/** The path of the module script an HTML page loads, or null if it has none. */
export function entryScript(html: string): string | null {
  for (const [tag] of html.matchAll(/<script\b[^>]*>/gi)) {
    if (!/\btype=["']module["']/i.test(tag)) continue
    const src = /\bsrc=["']([^"']+)["']/i.exec(tag)?.[1]
    if (src) return new URL(src, "https://app.invalid").pathname
  }
  return null
}

/** The path of the script this tab is running. */
export function loadedEntryScript(): string | null {
  const script = document.querySelector<HTMLScriptElement>(
    'script[type="module"][src]'
  )
  return script ? new URL(script.src).pathname : null
}

/**
 * True when the deployed app names a different script than this tab runs.
 * False when they match, and when the check cannot be made (offline).
 */
export async function isNewVersionDeployed(): Promise<boolean> {
  const loaded = loadedEntryScript()
  if (!loaded) return false
  try {
    const response = await fetch("/", { cache: "no-store" })
    if (!response.ok) return false
    const deployed = entryScript(await response.text())
    return deployed !== null && deployed !== loaded
  } catch {
    return false
  }
}
