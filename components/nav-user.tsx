"use client"

import { useUser, useClerk } from "@clerk/nextjs"
import {
  UserIcon,
  Settings2Icon,
  LogOutIcon,
  ChevronsUpDownIcon,
} from "lucide-react"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar"

// ─── Shared email-initial avatar ──────────────────────────────────────────────
export function EmailAvatar({
  email,
  name,
  className = "size-8 rounded-lg text-sm",
}: {
  email: string
  name: string
  className?: string
}) {
  const initial = (name?.[0] ?? email?.[0] ?? "?").toUpperCase()
  const hue     = email.split("").reduce((acc, ch) => acc + ch.charCodeAt(0), 0) % 360
  return (
    <div
      className={`flex shrink-0 items-center justify-center font-bold text-white select-none ${className}`}
      style={{ background: `oklch(0.55 0.18 ${hue})` }}
      aria-label={name || email}
    >
      {initial}
    </div>
  )
}

// ─── NavUser ──────────────────────────────────────────────────────────────────
export function NavUser({
  user: _fallback,
}: {
  user: { name: string; email: string; avatar: string }
}) {
  const { user, isLoaded } = useUser()
  const { signOut }        = useClerk()
  const { isMobile }       = useSidebar()

  const displayName  = isLoaded ? (user?.fullName ?? user?.username ?? "Account") : "…"
  const displayEmail = isLoaded ? (user?.primaryEmailAddress?.emailAddress ?? "")  : ""

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <SidebarMenuButton
                size="lg"
                className="aria-expanded:bg-muted data-[state=open]:bg-muted"
              />
            }
          >
            <EmailAvatar email={displayEmail} name={displayName} />
            <div className="grid flex-1 text-left text-sm leading-tight overflow-hidden">
              <span className="truncate font-semibold">{displayName}</span>
              <span className="truncate text-xs text-muted-foreground">{displayEmail}</span>
            </div>
            <ChevronsUpDownIcon className="ml-auto size-4 text-muted-foreground" />
          </DropdownMenuTrigger>

          <DropdownMenuContent
            className="w-60"
            side={isMobile ? "bottom" : "right"}
            align="end"
            sideOffset={6}
          >
            {/* Identity header — plain div, not DropdownMenuLabel, to avoid Base UI group context requirement */}
            <div className="flex items-center gap-3 px-3 py-2.5">
              <EmailAvatar email={displayEmail} name={displayName} />
              <div className="grid flex-1 leading-tight overflow-hidden">
                <span className="truncate font-semibold text-sm">{displayName}</span>
                <span className="truncate text-xs text-muted-foreground">{displayEmail}</span>
              </div>
            </div>

            <DropdownMenuSeparator />

            <DropdownMenuGroup>
              <DropdownMenuItem render={<a href="/dashboard/profile" />} className="gap-2 cursor-pointer">
                <UserIcon className="size-4" />
                Profile
              </DropdownMenuItem>
              <DropdownMenuItem render={<a href="/dashboard/settings" />} className="gap-2 cursor-pointer">
                <Settings2Icon className="size-4" />
                Settings
              </DropdownMenuItem>
            </DropdownMenuGroup>

            <DropdownMenuSeparator />

            <DropdownMenuItem
              variant="destructive"
              onClick={() => signOut({ redirectUrl: "/sign-in" })}
              className="gap-2 cursor-pointer"
            >
              <LogOutIcon className="size-4" />
              Sign out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  )
}
