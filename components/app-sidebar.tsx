"use client"

import * as React from "react"
import { NavMain } from "@/components/nav-main"
import { NavSecondary } from "@/components/nav-secondary"
import { NavUser } from "@/components/nav-user"
import { Separator } from "@/components/ui/separator"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar"
import {
  LayoutDashboardIcon,
  ScanLineIcon,
  UsersIcon,
  BarChart3Icon,
  DownloadIcon,
  Settings2Icon,
  CircleHelpIcon,
  HandGrabIcon,
  PackageIcon,
} from "lucide-react"

const data = {
  user: {
    name: "Exhibition Staff",
    email: "staff@cardclaw.app",
    avatar: "",
  },
  navMain: [
    { title: "Overview",      url: "/dashboard",           icon: <LayoutDashboardIcon /> },
    { title: "Intake Portal", url: "/dashboard/intake",    icon: <ScanLineIcon />        },
    { title: "All Leads",     url: "/dashboard/leads",     icon: <UsersIcon />           },
    { title: "Analytics",     url: "/dashboard/analytics", icon: <BarChart3Icon />       },
    { title: "Products",      url: "/dashboard/products",  icon: <PackageIcon />         },
    { title: "Export",        url: "/dashboard/export",    icon: <DownloadIcon />        },
  ],
  navSecondary: [
    { title: "Settings", url: "/dashboard/settings", icon: <Settings2Icon /> },
    { title: "Help",     url: "#",                   icon: <CircleHelpIcon /> },
  ],
}

export function AppSidebar({ ...props }: React.ComponentProps<typeof Sidebar>) {
  return (
    <Sidebar collapsible="offcanvas" {...props}>
      {/* ── Brand header ────────────────────────────────────────────────── */}
      <SidebarHeader className="pb-0">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              className="h-auto! py-3.5! data-[slot=sidebar-menu-button]:p-2.5!"
              render={<a href="/dashboard" />}
            >
              <div className="flex size-9 items-center justify-center rounded-lg bg-primary text-primary-foreground shrink-0">
                <HandGrabIcon className="size-5!" />
              </div>
              <div className="flex flex-col gap-0">
                <span className="text-lg! font-bold tracking-tight leading-tight">CardClaw</span>
                <span className="text-[11px] font-medium text-muted-foreground leading-tight tracking-widest uppercase">
                  Lead Capture
                </span>
              </div>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
        <Separator className="mt-2" />
      </SidebarHeader>

      <SidebarContent className="pt-3">
        <NavMain items={data.navMain} />
        <NavSecondary items={data.navSecondary} className="mt-auto" />
      </SidebarContent>

      <SidebarFooter>
        <Separator className="mb-2" />
        <NavUser user={data.user} />
      </SidebarFooter>
    </Sidebar>
  )
}
