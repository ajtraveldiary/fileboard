// Layout follows the free ReUI example c-sidebar-1: brand tile header, labelled
// groups with count badges, and a separated footer. From the top: title,
// search, Featured, Pinned, Documents (by category), Tools, then the User
// section in the footer.
import { useLiveQuery } from "dexie-react-hooks"
import { ChevronRight, FileStack, Pin, PinOff } from "lucide-react"
import type { LucideIcon } from "lucide-react"
import { useState } from "react"
import type { ReactNode } from "react"
import { Link, useMatch } from "react-router"

import {
  categoryIcons,
  employeesLink,
  officeProfileLink,
  payCalculatorLink,
  savedDocumentsLink,
  settingsLink,
} from "@/components/sidebar-links"
import { SearchResults, SidebarSearch } from "@/components/sidebar-search"
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuAction,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  SidebarRail,
  SidebarSeparator,
  useSidebar,
} from "@/components/ui/sidebar"
import { usePinnedDocuments } from "@/hooks/use-pinned-documents"
import { db } from "@/lib/db"
import {
  documentCategories,
  documentTypes,
  featuredDocumentTypes,
  getDocumentType,
} from "@/lib/document-types"
import type { DocumentCategory, DocumentType } from "@/lib/document-types"

/** Closes the phone sheet after a link in it is opened. */
function useCloseOnPhone() {
  const { isMobile, setOpenMobile } = useSidebar()
  return () => {
    if (isMobile) setOpenMobile(false)
  }
}

interface NavItemProps {
  to: string
  label: string
  icon: LucideIcon
  /** Also highlight the item on routes below `to`. */
  matchChildren?: boolean
  /** Count shown at the end of the row; hidden when 0 or still loading. */
  badge?: number
  /** A button at the end of the row, shown on hover (e.g. pin). */
  action?: ReactNode
}

function NavItem({
  to,
  label,
  icon: Icon,
  matchChildren,
  badge,
  action,
}: NavItemProps) {
  const match = useMatch({ path: to, end: !matchChildren })
  const closeOnPhone = useCloseOnPhone()

  return (
    <SidebarMenuItem>
      <SidebarMenuButton
        isActive={match !== null}
        tooltip={label}
        render={<Link to={to} onClick={closeOnPhone} />}
      >
        <Icon aria-hidden="true" />
        <span>{label}</span>
      </SidebarMenuButton>
      {badge ? <SidebarMenuBadge>{badge}</SidebarMenuBadge> : null}
      {action}
    </SidebarMenuItem>
  )
}

function BrandLink() {
  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <SidebarMenuButton size="lg" render={<Link to="/" />}>
          <span
            aria-hidden="true"
            className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground"
          >
            <FileStack className="size-4" />
          </span>
          <span className="grid min-w-0 flex-1 text-left leading-tight">
            <span className="truncate text-sm font-medium">FileBoard</span>
            <span className="truncate text-xs text-sidebar-foreground/70">
              Kerala Govt. documents
            </span>
          </span>
        </SidebarMenuButton>
      </SidebarMenuItem>
    </SidebarMenu>
  )
}

type TogglePin = (id: string) => void

/** Pin or unpin button for a row in Featured or Pinned. */
function PinAction({
  type,
  pinned,
  onToggle,
}: {
  type: DocumentType
  pinned: boolean
  onToggle: TogglePin
}) {
  const Icon = pinned ? PinOff : Pin
  return (
    <SidebarMenuAction
      showOnHover
      aria-label={`${pinned ? "Unpin" : "Pin"} ${type.title}`}
      title={pinned ? "Unpin" : "Pin"}
      onClick={() => onToggle(type.id)}
    >
      <Icon aria-hidden="true" />
    </SidebarMenuAction>
  )
}

function FeaturedGroup({
  pinned,
  onToggle,
}: {
  pinned: string[]
  onToggle: TogglePin
}) {
  if (featuredDocumentTypes.length === 0) return null
  return (
    <SidebarGroup>
      <SidebarGroupLabel>Featured</SidebarGroupLabel>
      <SidebarGroupContent>
        <SidebarMenu>
          {featuredDocumentTypes.map((type) => (
            <NavItem
              key={type.id}
              to={`/documents/${type.id}`}
              label={type.title}
              icon={categoryIcons[type.category]}
              matchChildren
              action={
                <PinAction
                  type={type}
                  pinned={pinned.includes(type.id)}
                  onToggle={onToggle}
                />
              }
            />
          ))}
        </SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
  )
}

function PinnedGroup({
  pinned,
  onToggle,
}: {
  pinned: string[]
  onToggle: TogglePin
}) {
  const types = pinned
    .map((id) => getDocumentType(id))
    .filter((type): type is DocumentType => type !== undefined)

  return (
    // With only icons showing, an empty Pinned group takes no room.
    <SidebarGroup
      className={
        types.length === 0 ? "group-data-[collapsible=icon]:hidden" : undefined
      }
    >
      <SidebarGroupLabel>Pinned</SidebarGroupLabel>
      <SidebarGroupContent>
        {types.length === 0 ? (
          <p className="px-2 text-xs text-sidebar-foreground/70">
            Point at a document and press <Pin className="inline size-3" /> to
            keep it here.
          </p>
        ) : (
          <SidebarMenu>
            {types.map((type) => (
              <NavItem
                key={type.id}
                to={`/documents/${type.id}`}
                label={type.title}
                icon={categoryIcons[type.category]}
                matchChildren
                action={<PinAction type={type} pinned onToggle={onToggle} />}
              />
            ))}
          </SidebarMenu>
        )}
      </SidebarGroupContent>
    </SidebarGroup>
  )
}

function DocumentTypeLink({
  type,
  pinned,
  onToggle,
}: {
  type: DocumentType
  pinned: boolean
  onToggle: TogglePin
}) {
  const match = useMatch({ path: `/documents/${type.id}`, end: false })
  const closeOnPhone = useCloseOnPhone()

  if (!type.available) {
    return (
      <SidebarMenuSubItem>
        <SidebarMenuSubButton
          render={<span />}
          aria-disabled="true"
          title="Coming soon"
        >
          <span className="min-w-0 flex-1 truncate">{type.title}</span>
          <span className="text-xs">Soon</span>
        </SidebarMenuSubButton>
      </SidebarMenuSubItem>
    )
  }

  const Icon = pinned ? PinOff : Pin
  return (
    <SidebarMenuSubItem>
      <SidebarMenuSubButton
        isActive={match !== null}
        className="pr-7"
        render={<Link to={`/documents/${type.id}`} onClick={closeOnPhone} />}
      >
        <span>{type.title}</span>
      </SidebarMenuSubButton>
      {/* Sub rows have no menu-button peer, so the hover reveal is set here. */}
      <SidebarMenuAction
        aria-label={`${pinned ? "Unpin" : "Pin"} ${type.title}`}
        title={pinned ? "Unpin" : "Pin"}
        onClick={() => onToggle(type.id)}
        className="top-1 group-focus-within/menu-sub-item:opacity-100 group-hover/menu-sub-item:opacity-100 md:opacity-0"
      >
        <Icon aria-hidden="true" />
      </SidebarMenuAction>
    </SidebarMenuSubItem>
  )
}

function CategoryItem({
  category,
  pinned,
  onToggle,
}: {
  category: DocumentCategory
  pinned: string[]
  onToggle: TogglePin
}) {
  const { state, isMobile, setOpen } = useSidebar()
  const [open, setCategoryOpen] = useState(true)
  const types = documentTypes.filter((type) => type.category === category)
  const Icon = categoryIcons[category]

  return (
    <Collapsible
      open={open}
      onOpenChange={(next) => {
        // With only icons showing, the list would open out of sight:
        // open the sidebar and show the list instead.
        if (state === "collapsed" && !isMobile) {
          setOpen(true)
          setCategoryOpen(true)
        } else {
          setCategoryOpen(next)
        }
      }}
      render={<SidebarMenuItem />}
    >
      <CollapsibleTrigger render={<SidebarMenuButton tooltip={category} />}>
        <Icon aria-hidden="true" />
        <span>{category}</span>
        <ChevronRight
          aria-hidden="true"
          className="ml-auto transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] in-data-panel-open:rotate-90"
        />
      </CollapsibleTrigger>
      <CollapsibleContent>
        <SidebarMenuSub>
          {types.map((type) => (
            <DocumentTypeLink
              key={type.id}
              type={type}
              pinned={pinned.includes(type.id)}
              onToggle={onToggle}
            />
          ))}
        </SidebarMenuSub>
      </CollapsibleContent>
    </Collapsible>
  )
}

export function AppSidebar() {
  const employeeCount = useLiveQuery(() => db.employees.count())
  const documentCount = useLiveQuery(() => db.documents.count())
  const { pinned, togglePin } = usePinnedDocuments()
  const { state, isMobile } = useSidebar()
  const closeOnPhone = useCloseOnPhone()
  const [query, setQuery] = useState("")
  // Results need the full width; with only icons showing, the usual groups stay.
  const searching = query.trim() !== "" && (state === "expanded" || isMobile)

  return (
    <Sidebar variant="inset" collapsible="icon">
      <SidebarHeader>
        <BrandLink />
        <SidebarSearch query={query} onQueryChange={setQuery} />
      </SidebarHeader>

      <SidebarContent role="navigation" aria-label="Main">
        {searching ? (
          <SearchResults
            query={query}
            onNavigate={() => {
              setQuery("")
              closeOnPhone()
            }}
          />
        ) : (
          <>
            <FeaturedGroup pinned={pinned} onToggle={togglePin} />
            <PinnedGroup pinned={pinned} onToggle={togglePin} />

            <SidebarGroup>
              <SidebarGroupLabel>Documents</SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  {documentCategories.map((category) => (
                    <CategoryItem
                      key={category}
                      category={category}
                      pinned={pinned}
                      onToggle={togglePin}
                    />
                  ))}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>

            <SidebarGroup>
              <SidebarGroupLabel>Tools</SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  <NavItem {...payCalculatorLink} />
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          </>
        )}
      </SidebarContent>

      <SidebarFooter>
        <SidebarSeparator className="mx-0" />
        <SidebarGroup className="p-0">
          <SidebarGroupLabel>User</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              <NavItem {...employeesLink} badge={employeeCount} />
              <NavItem {...officeProfileLink} />
              <NavItem {...savedDocumentsLink} badge={documentCount} />
              <NavItem {...settingsLink} matchChildren />
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  )
}
