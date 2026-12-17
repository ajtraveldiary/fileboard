/**
 * Plain-English text for what can go wrong outside the app's own checks:
 * the browser refusing to store data, or a page failing to download.
 */

function errorName(error: unknown) {
  if (error && typeof error === "object" && "name" in error) {
    return String((error as { name: unknown }).name)
  }
  return ""
}

function errorText(error: unknown) {
  if (error instanceof Error) return error.message
  if (typeof error === "string") return error
  return ""
}

/** Dexie wraps the browser's error; its `inner` is the one that tells. */
function innerName(error: unknown) {
  if (error && typeof error === "object" && "inner" in error) {
    return errorName((error as { inner: unknown }).inner)
  }
  return ""
}

/** The storage is full. */
export function isQuotaError(error: unknown) {
  return [errorName(error), innerName(error)].includes("QuotaExceededError")
}

/** The browser does not let the app open its storage at all. */
export function isStorageBlockedError(error: unknown) {
  const names = [errorName(error), innerName(error)]
  return names.some((name) =>
    [
      "MissingAPIError",
      "OpenFailedError",
      "DatabaseClosedError",
      "InvalidStateError",
      "SecurityError",
      "VersionError",
    ].includes(name)
  )
}

/** A page's code could not be downloaded: offline, or a newer version is out. */
export function isLoadError(error: unknown) {
  const text = errorText(error)
  return (
    errorName(error) === "ChunkLoadError" ||
    /dynamically imported module|Importing a module script failed|error loading dynamically imported/i.test(
      text
    )
  )
}

const quotaText =
  "This browser has no room left for FileBoard's data. Free some space on the device, or delete old saved documents, then try again."

const blockedText =
  "This browser is not letting FileBoard keep data on this device. A private or incognito window, or a setting that blocks site data, can do this. Open FileBoard in a normal window and try again."

/** Why a save or a delete failed, for a message beside its button. */
export function saveErrorText(
  error: unknown,
  action: "saved" | "deleted" = "saved"
) {
  if (isQuotaError(error)) return quotaText
  if (isStorageBlockedError(error)) return blockedText
  const text = errorText(error).replace(/\.$/, "")
  return text
    ? `It could not be ${action}: ${text}. Try again.`
    : `It could not be ${action}. Try again.`
}

/** Title and text for the page shown when a page fails to open. */
export function pageErrorText(error: unknown): {
  title: string
  description: string
} {
  if (isLoadError(error)) {
    return {
      title: "This page could not be downloaded",
      description:
        "Check the internet connection and reload. If FileBoard was just updated, reloading gets the new version.",
    }
  }
  if (isQuotaError(error)) {
    return { title: "No room to keep data", description: quotaText }
  }
  if (isStorageBlockedError(error)) {
    return { title: "Data cannot be kept here", description: blockedText }
  }
  return {
    title: "Something went wrong",
    description: errorText(error) || "An unknown error happened.",
  }
}
