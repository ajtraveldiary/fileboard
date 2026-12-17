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
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
} from "@/components/ui/sidebar"

interface NavItemProps {
  to: string
  label: string
  icon: LucideIcon
  /** Also highlight the item on routes below `to`. */
  matchChildren?: boolean
}

function NavItem({ to, label, icon: Icon, matchChildren }: NavItemProps) {
  const match = useMatch({ path: to, end: !matchChildren })

  return (
    <SidebarMenuItem>
      <SidebarMenuButton
        isActive={match !== null}
        tooltip={label}
        render={<Link to={to} />}
      >
        <Icon />
        <span>{label}</span>
      </SidebarMenuButton>
    </SidebarMenuItem>
  )
}

export function AppSidebar() {
  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" render={<Link to="/" />}>
              <div className="flex aspect-square size-8 items-center justify-center rounded-md bg-sidebar-primary text-sidebar-primary-foreground">
                <FileStack className="size-4" />
              </div>
              <div className="grid flex-1 text-left leading-tight">
                <span className="truncate font-semibold">FileBoard</span>
                <span className="truncate text-xs text-muted-foreground">
                  Kerala Govt. documents
                </span>
              </div>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Workspace</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              <NavItem to="/" label="Documents" icon={LayoutGrid} />
              <NavItem to="/saved" label="Saved documents" icon={Archive} />
              <NavItem to="/employees" label="Employees" icon={Users} />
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
