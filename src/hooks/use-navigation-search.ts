import { useLocation } from "react-router"

/** Router state that opens a list page with its search box filled in. */
export interface NavigationSearch {
  search: string
}

/**
 * The search a link opened this page with (the sidebar's search results do
 * this), and a key that changes on every visit so the list starts afresh.
 */
export function useNavigationSearch() {
  const location = useLocation()
  const state = location.state as Partial<NavigationSearch> | null
  return {
    initialQuery: typeof state?.search === "string" ? state.search : "",
    key: location.key,
  }
}
