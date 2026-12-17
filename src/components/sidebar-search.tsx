// The sidebar's search box and what it finds: document types, pages, saved
// documents and employees. While the box has text, the results take the
// place of the sidebar's usual groups.
import { useLiveQuery } from "dexie-react-hooks"
import { FileText, Search, UserRound, X } from "lucide-react"
import type { LucideIcon } from "lucide-react"
import { useRef } from "react"
import { Link } from "react-router"

import { categoryIcons, pageLinks } from "@/components/sidebar-links"
import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarInput,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar"
import type { NavigationSearch } from "@/hooks/use-navigation-search"
import { documentTypes } from "@/lib/document-types"
import { displayText, listEmployees } from "@/lib/employees"
import { getOfficeProfile } from "@/lib/office-profile"
import { savedEntry, savedEntryText } from "@/lib/saved-orders"
import { listDocuments } from "@/lib/storage"

/** Rows shown per group before "Show all". */
const LIMIT = 5

interface SidebarSearchProps {
  query: string
  onQueryChange: (query: string) => void
}

export function SidebarSearch({ query, onQueryChange }: SidebarSearchProps) {
  const { setOpen } = useSidebar()
  const input = useRef<HTMLInputElement>(null)

  return (
    <>
      <div className="relative group-data-[collapsible=icon]:hidden">
        <Search
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 left-2 size-4 -translate-y-1/2 text-muted-foreground"
        />
        <SidebarInput
          ref={input}
          type="search"
          aria-label="Search documents, saved orders and employees"
          placeholder="Search"
          value={query}
          onChange={(event) => onQueryChange(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Escape") onQueryChange("")
          }}
          className="pr-8 pl-8 [&::-webkit-search-cancel-button]:hidden"
        />
        {query && (
          <button
            type="button"
            aria-label="Clear search"
            onClick={() => {
              onQueryChange("")
              input.current?.focus()
            }}
            className="absolute top-1/2 right-1 flex size-6 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground [&>svg]:size-4"
          >
            <X aria-hidden="true" />
          </button>
        )}
      </div>

      {/* With only icons showing, a search button opens the sidebar. */}
      <SidebarMenu className="hidden group-data-[collapsible=icon]:flex">
        <SidebarMenuItem>
          <SidebarMenuButton
            tooltip="Search"
            onClick={() => {
              setOpen(true)
              requestAnimationFrame(() => input.current?.focus())
            }}
          >
            <Search aria-hidden="true" />
            <span>Search</span>
          </SidebarMenuButton>
        </SidebarMenuItem>
      </SidebarMenu>
    </>
  )
}

function matcher(query: string) {
  const words = query.trim().toLowerCase().split(/\s+/)
  return (...texts: string[]) => {
    const text = texts.join(" ").toLowerCase()
    return words.every((word) => text.includes(word))
  }
}

interface ResultProps {
  to: string
  label: string
  detail?: string
  icon: LucideIcon
  state?: NavigationSearch
  onNavigate: () => void
}

function Result({
  to,
  label,
  detail,
  icon: Icon,
  state,
  onNavigate,
}: ResultProps) {
  return (
    <SidebarMenuItem>
      <SidebarMenuButton
        size={detail ? "lg" : "default"}
        render={<Link to={to} state={state} onClick={onNavigate} />}
      >
        <Icon aria-hidden="true" />
        <span className="grid min-w-0 flex-1 leading-tight">
          <span className="truncate">{label}</span>
          {detail && (
            <span className="truncate text-xs text-sidebar-foreground/70">
              {detail}
            </span>
          )}
        </span>
      </SidebarMenuButton>
    </SidebarMenuItem>
  )
}

function ShowAll({
  to,
  count,
  query,
  onNavigate,
}: {
  to: string
  count: number
  query: string
  onNavigate: () => void
}) {
  if (count <= LIMIT) return null
  return (
    <SidebarMenuItem>
      <SidebarMenuButton
        size="sm"
        className="text-sidebar-foreground/70"
        render={
          <Link
            to={to}
            state={{ search: query } satisfies NavigationSearch}
            onClick={onNavigate}
          />
        }
      >
        <span>Show all {count}</span>
      </SidebarMenuButton>
    </SidebarMenuItem>
  )
}

interface SearchResultsProps {
  query: string
  /** Called when a result is opened: clears the search, closes the phone sheet. */
  onNavigate: () => void
}

export function SearchResults({ query, onNavigate }: SearchResultsProps) {
  const matches = matcher(query)

  const savedEntries = useLiveQuery(async () => {
    const [documents, profile] = await Promise.all([
      listDocuments(),
      getOfficeProfile(),
    ])
    return documents.map((document) => savedEntry(document, profile))
  })
  const employees = useLiveQuery(listEmployees)

  const foundTypes = documentTypes.filter((type) =>
    matches(type.title, type.description, type.category)
  )
  const foundPages = pageLinks.filter((page) =>
    matches(page.label, page.keywords)
  )
  const foundSaved = (savedEntries ?? []).filter((entry) =>
    matches(savedEntryText(entry))
  )
  const foundEmployees = (employees ?? []).filter((employee) =>
    matches(
      employee.pen,
      employee.name.en,
      employee.name.ml,
      employee.designation.en,
      employee.designation.ml
    )
  )

  const loading = savedEntries === undefined || employees === undefined
  const nothing =
    !loading &&
    foundTypes.length +
      foundPages.length +
      foundSaved.length +
      foundEmployees.length ===
      0

  return (
    <div role="region" aria-label="Search results" aria-live="polite">
      {nothing && (
        <p className="px-4 py-2 text-sm text-sidebar-foreground/70">
          Nothing matches "{query.trim()}".
        </p>
      )}

      {foundTypes.length > 0 && (
        <SidebarGroup>
          <SidebarGroupLabel>Documents</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {foundTypes.map((type) => {
                const Icon = categoryIcons[type.category]
                return type.available ? (
                  <Result
                    key={type.id}
                    to={`/documents/${type.id}`}
                    label={type.title}
                    icon={Icon}
                    onNavigate={onNavigate}
                  />
                ) : (
                  <SidebarMenuItem key={type.id}>
                    <SidebarMenuButton aria-disabled="true">
                      <Icon aria-hidden="true" />
                      <span className="truncate">{type.title}</span>
                      <span className="ml-auto text-xs">Soon</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                )
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      )}

      {foundPages.length > 0 && (
        <SidebarGroup>
          <SidebarGroupLabel>Pages</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {foundPages.map((page) => (
                <Result
                  key={page.to}
                  to={page.to}
                  label={page.label}
                  icon={page.icon}
                  onNavigate={onNavigate}
                />
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      )}

      {foundSaved.length > 0 && (
        <SidebarGroup>
          <SidebarGroupLabel>Saved documents</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {foundSaved.slice(0, LIMIT).map((entry) => (
                <Result
                  key={entry.id}
                  to={`/documents/${entry.document.type}/${entry.id}`}
                  label={entry.fileNumber}
                  detail={entry.employees.join(", ") || undefined}
                  icon={FileText}
                  onNavigate={onNavigate}
                />
              ))}
              <ShowAll
                to="/saved"
                count={foundSaved.length}
                query={query.trim()}
                onNavigate={onNavigate}
              />
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      )}

      {foundEmployees.length > 0 && (
        <SidebarGroup>
          <SidebarGroupLabel>Employees</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {foundEmployees.slice(0, LIMIT).map((employee) => (
                <Result
                  key={employee.id}
                  to="/employees"
                  state={{
                    search: employee.pen || displayText(employee.name),
                  }}
                  label={displayText(employee.name) || employee.pen}
                  detail={[displayText(employee.designation), employee.pen]
                    .filter(Boolean)
                    .join(" · ")}
                  icon={UserRound}
                  onNavigate={onNavigate}
                />
              ))}
              <ShowAll
                to="/employees"
                count={foundEmployees.length}
                query={query.trim()}
                onNavigate={onNavigate}
              />
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      )}
    </div>
  )
}
