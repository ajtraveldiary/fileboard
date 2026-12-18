import { useEffect } from "react"

/**
 * Names the browser tab after the page ("Employees · FileBoard"), so tabs,
 * history and screen readers tell pages apart. No title: just "FileBoard".
 */
export function usePageTitle(title: string | undefined) {
  useEffect(() => {
    document.title = title ? `${title} · FileBoard` : "FileBoard"
  }, [title])
}
