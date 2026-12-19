/** How long a page's code may take to download before the app gives up. */
export const pageLoadLimitMs = 15_000

/**
 * Downloads a page's code, or fails after `limitMs`. A download that neither
 * arrives nor fails (a stalled connection) would otherwise leave the page on
 * its loading skeleton for good; failing shows "This page could not be
 * downloaded" with a Reload button instead.
 */
export function loadPage<T>(
  load: () => Promise<T>,
  limitMs = pageLoadLimitMs
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      const error = new Error(
        `The page took over ${limitMs / 1000} seconds to download.`
      )
      // The name the app's error page reads as a failed download.
      error.name = "ChunkLoadError"
      reject(error)
    }, limitMs)
    load().then(
      (value) => {
        clearTimeout(timer)
        resolve(value)
      },
      (error: unknown) => {
        clearTimeout(timer)
        reject(error)
      }
    )
  })
}
