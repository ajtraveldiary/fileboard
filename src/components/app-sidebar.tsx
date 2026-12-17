// Layout follows the free ReUI example c-sidebar-1: brand tile header, labelled
// groups with count badges, and a separated footer.
import { useLiveQuery } from "dexie-react-hooks"
import {
  Archive,
  Building2,
  Calculator,
  FileStack,
  LayoutGrid,
  Settings,
  Users,
} from "lucide-react"
import type { LucideIcon } from "lucide-react"
import { Link, useMatch } from "react-router"

import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  SidebarSeparator,
} from "@/components/ui/sidebar"
import { db } from "@/lib/db"

interface NavItemProps {
  to: string
  label: string
  icon: LucideIcon
  /** Also highlight the item on routes below `to`. */
  matchChildren?: boolean
  /** Count shown at the end of the row; hidden when 0 or still loading. */
  badge?: number
}

function NavItem({
  to,
  label,
  icon: Icon,
  matchChildren,
  badge,
}: NavItemProps) {
  const match = useMatch({ path: to, end: !matchChildren })

  return (
    <SidebarMenuItem>
      <SidebarMenuButton
        isActive={match !== null}
        tooltip={label}
        render={<Link to={to} />}
      >
        <Icon aria-hidden="true" />
        <span>{label}</span>
      </SidebarMenuButton>
      {badge ? <SidebarMenuBadge>{badge}</SidebarMenuBadge> : null}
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

export function AppSidebar() {
  const employeeCount = useLiveQuery(() => db.employees.count())
  const documentCount = useLiveQuery(() => db.documents.count())

  return (
    <Sidebar variant="inset" collapsible="icon">
      <SidebarHeader>
        <BrandLink />
      </SidebarHeader>

      <SidebarContent role="navigation" aria-label="Main">
        <SidebarGroup>
          <SidebarGroupLabel>Workspace</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              <NavItem to="/" label="Documents" icon={LayoutGrid} />
              <NavItem
                to="/saved"
                label="Saved documents"
                icon={Archive}
                badge={documentCount}
              />
              <NavItem
                to="/employees"
                label="Employees"
                icon={Users}
                badge={employeeCount}
              />
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        <SidebarGroup>
          <SidebarGroupLabel>Office</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              <NavItem to="/office" label="Office profile" icon={Building2} />
              <NavItem
                to="/pay-calculator"
                label="Pay calculator"
                icon={Calculator}
              />
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter>
        <SidebarSeparator className="mx-0" />
        <SidebarMenu>
          <NavItem
            to="/settings"
            label="Settings"
            icon={Settings}
            matchChildren
          />
        </SidebarMenu>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  )
}
