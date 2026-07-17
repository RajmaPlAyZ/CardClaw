"use client"

import { useUser } from "@clerk/nextjs"
import { useState } from "react"
import { toast } from "sonner"
import {
  UserIcon,
  MailIcon,
  CalendarIcon,
  ShieldCheckIcon,
  PencilIcon,
  CheckIcon,
  XIcon,
  Loader2Icon,
} from "lucide-react"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import { EmailAvatar } from "@/components/nav-user"

// ─── Inline editable field ────────────────────────────────────────────────────
function EditableField({
  label,
  value,
  onSave,
  icon,
  readOnly = false,
}: {
  label: string
  value: string
  onSave?: (v: string) => Promise<void>
  icon: React.ReactNode
  readOnly?: boolean
}) {
  const [editing, setEditing] = useState(false)
  const [draft,   setDraft]   = useState(value)
  const [saving,  setSaving]  = useState(false)

  // Keep draft in sync if Clerk updates the value externally
  useState(() => { setDraft(value) })

  async function handleSave() {
    if (!onSave || draft.trim() === value) { setEditing(false); return }
    setSaving(true)
    try {
      await onSave(draft.trim())
      toast.success(`${label} updated`)
      setEditing(false)
    } catch {
      toast.error(`Failed to update ${label}`)
    } finally {
      setSaving(false)
    }
  }

  function handleCancel() {
    setDraft(value)
    setEditing(false)
  }

  return (
    <div className="flex flex-col gap-1.5">
      <Label className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
        {label}
      </Label>

      {editing ? (
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground/40 pointer-events-none">
              {icon}
            </span>
            <Input
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              className="pl-9"
              onKeyDown={(e) => {
                if (e.key === "Enter")  handleSave()
                if (e.key === "Escape") handleCancel()
              }}
              autoFocus
              disabled={saving}
            />
          </div>
          <Button size="icon" className="size-9 shrink-0" onClick={handleSave} disabled={saving}>
            {saving ? <Loader2Icon className="size-4 animate-spin" /> : <CheckIcon className="size-4" />}
          </Button>
          <Button size="icon" variant="ghost" className="size-9 shrink-0" onClick={handleCancel} disabled={saving}>
            <XIcon className="size-4" />
          </Button>
        </div>
      ) : (
        <div className="flex items-center gap-2 group">
          <div className="relative flex-1">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground/40 pointer-events-none">
              {icon}
            </span>
            <div className="flex h-9 w-full items-center rounded-md border border-transparent bg-muted/30 pl-9 pr-3 text-sm">
              {value || <span className="italic text-muted-foreground/40">Not set</span>}
            </div>
          </div>
          {!readOnly && onSave && (
            <Button
              size="icon"
              variant="ghost"
              className="size-9 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity"
              onClick={() => setEditing(true)}
              title={`Edit ${label}`}
            >
              <PencilIcon className="size-3.5" />
            </Button>
          )}
        </div>
      )}
    </div>
  )
}

// ─── ProfilePanel ─────────────────────────────────────────────────────────────
export function ProfilePanel() {
  const { user, isLoaded } = useUser()

  if (!isLoaded) {
    return (
      <div className="flex flex-col gap-4">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="h-14 rounded-lg bg-muted/30 animate-pulse" />
        ))}
      </div>
    )
  }

  const email     = user?.primaryEmailAddress?.emailAddress ?? ""
  const name      = user?.fullName ?? user?.username ?? ""
  const firstName = user?.firstName ?? ""
  const lastName  = user?.lastName  ?? ""
  const createdAt = user?.createdAt
    ? new Intl.DateTimeFormat("en-GB", { dateStyle: "long" }).format(new Date(user.createdAt))
    : "—"

  return (
    <div className="flex flex-col gap-5">

      {/* ── Identity card ─────────────────────────────────────────────────── */}
      <Card>
        <CardContent className="flex items-center gap-5 py-5">
          <EmailAvatar
            email={email}
            name={name}
            className="size-16 rounded-xl text-2xl"
          />
          <div className="flex flex-col gap-1.5 min-w-0">
            <p className="text-lg font-semibold leading-tight truncate">{name || "—"}</p>
            <p className="text-sm text-muted-foreground truncate">{email}</p>
            <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
              <Badge variant="outline" className="gap-1 text-xs border-green-500/40 text-green-400">
                <ShieldCheckIcon className="size-3" /> Verified
              </Badge>
              <Badge variant="outline" className="text-xs text-muted-foreground">
                Exhibition Staff
              </Badge>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* ── Editable name fields ───────────────────────────────────────────── */}
      <Card>
        <CardHeader className="pb-3 pt-5">
          <CardTitle className="text-sm font-semibold">Personal Information</CardTitle>
          <CardDescription className="text-xs">
            Hover a field and click the pencil icon to edit. Press Enter to save, Escape to cancel.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4 pb-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <EditableField
              label="First Name"
              value={firstName}
              onSave={async (v) => { await user?.update({ firstName: v }) }}
              icon={<UserIcon />}
            />
            <EditableField
              label="Last Name"
              value={lastName}
              onSave={async (v) => { await user?.update({ lastName: v }) }}
              icon={<UserIcon />}
            />
          </div>

          <Separator />

          <EditableField
            label="Email Address"
            value={email}
            icon={<MailIcon />}
            readOnly
          />

          <div className="flex flex-col gap-1.5">
            <Label className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
              Member Since
            </Label>
            <div className="flex h-9 items-center gap-2 rounded-md bg-muted/30 px-3 text-sm text-muted-foreground">
              <CalendarIcon className="size-4 shrink-0 text-muted-foreground/40" />
              {createdAt}
            </div>
          </div>
        </CardContent>
      </Card>

    </div>
  )
}
