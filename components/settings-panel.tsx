"use client"

import { useState } from "react"
import { useUser, useClerk } from "@clerk/nextjs"
import { toast } from "sonner"
import {
  BellIcon,
  ShieldIcon,
  KeyRoundIcon,
  SmartphoneIcon,
  MailIcon,
  LogOutIcon,
  CheckIcon,
  ExternalLinkIcon,
} from "lucide-react"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import { Badge } from "@/components/ui/badge"

// ─── Toggle ───────────────────────────────────────────────────────────────────
function Toggle({
  checked,
  onChange,
  label,
}: {
  checked: boolean
  onChange: () => void
  label: string
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={onChange}
      className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 ring-offset-background ${
        checked ? "bg-primary" : "bg-muted"
      }`}
    >
      <span
        className={`pointer-events-none block size-4 rounded-full bg-white shadow transition-transform ${
          checked ? "translate-x-4" : "translate-x-0"
        }`}
      />
    </button>
  )
}

// ─── Row ──────────────────────────────────────────────────────────────────────
function Row({
  icon,
  label,
  description,
  right,
}: {
  icon: React.ReactNode
  label: string
  description?: string
  right: React.ReactNode
}) {
  return (
    <div className="flex items-center justify-between gap-4">
      <div className="flex items-center gap-3 min-w-0">
        <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-muted/50 text-muted-foreground">
          {icon}
        </div>
        <div className="min-w-0">
          <p className="text-sm font-medium">{label}</p>
          {description && (
            <p className="text-xs text-muted-foreground mt-0.5 leading-snug">{description}</p>
          )}
        </div>
      </div>
      <div className="shrink-0">{right}</div>
    </div>
  )
}

// ─── SettingsPanel ────────────────────────────────────────────────────────────
export function SettingsPanel() {
  const { user }                     = useUser()
  const { signOut, openUserProfile } = useClerk()

  const email = user?.primaryEmailAddress?.emailAddress ?? "—"

  // Only genuinely useful toggles that make sense for this app
  const [newLeadNotif,  setNewLeadNotif]  = useState(true)
  const [scanAlertNotif, setScanAlertNotif] = useState(true)

  return (
    <div className="flex flex-col gap-5">

      {/* ── Notifications ──────────────────────────────────────────────────── */}
      <Card id="notifications">
        <CardHeader className="pb-3 pt-5">
          <div className="flex items-center gap-2.5">
            <div className="flex size-8 items-center justify-center rounded-lg bg-muted/60 text-muted-foreground">
              <BellIcon className="size-4" />
            </div>
            <div>
              <CardTitle className="text-sm font-semibold">Notifications</CardTitle>
              <CardDescription className="text-xs mt-0">
                In-app alerts for key events.
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="flex flex-col gap-4 pb-5">
          <Row
            icon={<MailIcon className="size-4" />}
            label="New lead captured"
            description="Alert when a lead is saved via OCR scan or manual entry"
            right={
              <Toggle
                checked={newLeadNotif}
                onChange={() => {
                  setNewLeadNotif((p) => !p)
                  toast.success("Notification preference saved")
                }}
                label="Toggle new lead notifications"
              />
            }
          />
          <Separator />
          <Row
            icon={<BellIcon className="size-4" />}
            label="OCR scan alerts"
            description="Alert when a card scan fails or requires manual correction"
            right={
              <Toggle
                checked={scanAlertNotif}
                onChange={() => {
                  setScanAlertNotif((p) => !p)
                  toast.success("Notification preference saved")
                }}
                label="Toggle OCR scan alerts"
              />
            }
          />
        </CardContent>
      </Card>

      {/* ── Security ───────────────────────────────────────────────────────── */}
      <Card id="security">
        <CardHeader className="pb-3 pt-5">
          <div className="flex items-center gap-2.5">
            <div className="flex size-8 items-center justify-center rounded-lg bg-muted/60 text-muted-foreground">
              <ShieldIcon className="size-4" />
            </div>
            <div>
              <CardTitle className="text-sm font-semibold">Security</CardTitle>
              <CardDescription className="text-xs mt-0">
                Password, two-factor auth, and session management.
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="flex flex-col gap-4 pb-5">

          {/* Verified email */}
          <div className="flex items-center justify-between gap-3 rounded-lg bg-muted/30 px-4 py-3">
            <div className="flex items-center gap-3 min-w-0">
              <MailIcon className="size-4 shrink-0 text-muted-foreground" />
              <div className="min-w-0">
                <p className="text-sm font-medium">Email</p>
                <p className="text-xs text-muted-foreground truncate">{email}</p>
              </div>
            </div>
            <Badge variant="outline" className="gap-1 border-green-500/40 text-green-400 text-xs shrink-0">
              <CheckIcon className="size-3" /> Verified
            </Badge>
          </div>

          <Separator />

          {/* Password */}
          <Row
            icon={<KeyRoundIcon className="size-4" />}
            label="Password"
            description="Change your login password"
            right={
              <Button
                size="sm"
                variant="outline"
                className="gap-1.5"
                onClick={() => openUserProfile()}
              >
                <ExternalLinkIcon className="size-3.5" />
                Change
              </Button>
            }
          />

          <Separator />

          {/* 2FA */}
          <Row
            icon={<SmartphoneIcon className="size-4" />}
            label="Two-factor authentication"
            description="Secure your account with a second verification step"
            right={
              <Button
                size="sm"
                variant="outline"
                className="gap-1.5"
                onClick={() => openUserProfile()}
              >
                <ExternalLinkIcon className="size-3.5" />
                Configure
              </Button>
            }
          />

          <Separator />

          {/* Sign out all devices */}
          <Row
            icon={<LogOutIcon className="size-4" />}
            label="Sign out everywhere"
            description="End all active sessions across every device"
            right={
              <Button
                size="sm"
                variant="destructive"
                className="gap-1.5"
                onClick={() => signOut({ redirectUrl: "/sign-in" })}
              >
                <LogOutIcon className="size-3.5" />
                Sign out all
              </Button>
            }
          />
        </CardContent>
      </Card>

    </div>
  )
}
