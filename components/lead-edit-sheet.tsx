"use client"

import * as React from "react"
import { useMutation, useQuery } from "convex/react"
import { api } from "@/convex/_generated/api"
import { toast } from "sonner"
import {
  Loader2Icon, SaveIcon, XIcon,
  UserIcon, BuildingIcon, BriefcaseIcon,
  MailIcon, PhoneIcon, GlobeIcon,
  FlameIcon, ThermometerIcon, SnowflakeIcon,
  PackageIcon, MapPinIcon, MapIcon,
} from "lucide-react"

import {
  Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle,
} from "@/components/ui/sheet"
import { Button }   from "@/components/ui/button"
import { Input }    from "@/components/ui/input"
import { Label }    from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Separator }from "@/components/ui/separator"
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select"
import { type ConvexLead } from "@/components/data-table"

// ── Status config ─────────────────────────────────────────────────────────────
const STATUS_OPTIONS = ["Hot", "Warm", "Cold"] as const
type LeadStatus = (typeof STATUS_OPTIONS)[number]

const STATUS_CONFIG: Record<LeadStatus, { icon: React.ReactNode; ring: string; pill: string }> = {
  Hot:  { icon: <FlameIcon className="size-3.5" />,       ring: "ring-red-500/60",   pill: "border-red-500/40   bg-red-500/10   text-red-400"   },
  Warm: { icon: <ThermometerIcon className="size-3.5" />, ring: "ring-amber-500/60", pill: "border-amber-500/40 bg-amber-500/10 text-amber-400" },
  Cold: { icon: <SnowflakeIcon className="size-3.5" />,   ring: "ring-blue-500/60",  pill: "border-blue-500/40  bg-blue-500/10  text-blue-400"  },
}

// ── Icon field ────────────────────────────────────────────────────────────────
function Field({
  id, label, type = "text", placeholder, value, onChange, icon, readOnly = false,
}: {
  id: string; label: string; type?: string; placeholder?: string
  value: string; onChange?: (v: string) => void; icon: React.ReactNode; readOnly?: boolean
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id} className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
        {label}
      </Label>
      <div className="relative">
        <span className="absolute left-3 top-1/2 -translate-y-1/2 flex size-4 items-center justify-center text-muted-foreground/50 pointer-events-none [&>svg]:size-4">
          {icon}
        </span>
        <Input
          id={id}
          type={type}
          placeholder={placeholder}
          value={value}
          onChange={readOnly ? undefined : (e) => onChange?.(e.target.value)}
          readOnly={readOnly}
          className={`pl-9 h-10 ${readOnly ? "opacity-60 cursor-default" : ""}`}
          autoComplete="off"
        />
      </div>
    </div>
  )
}

// ── Main component ────────────────────────────────────────────────────────────
interface LeadEditSheetProps {
  lead: ConvexLead | null
  open: boolean
  onClose: () => void
}

export function LeadEditSheet({ lead, open, onClose }: LeadEditSheetProps) {
  const updateLead = useMutation(api.leads.update)
  const products   = useQuery(api.products.list) ?? []

  const [draft,   setDraft]   = React.useState<Partial<ConvexLead>>({})
  const [saving,  setSaving]  = React.useState(false)
  const [dirty,   setDirty]   = React.useState(false)

  // Populate draft when lead changes
  React.useEffect(() => {
    if (lead) {
      setDraft({
        name:            lead.name,
        company:         lead.company,
        designation:     lead.designation,
        email:           lead.email,
        phone:           lead.phone,
        website:         lead.website,
        addressLine1:    lead.addressLine1 ?? "",
        addressLine2:    lead.addressLine2 ?? "",
        city:            lead.city         ?? "",
        state:           lead.state        ?? "",
        postalCode:      lead.postalCode   ?? "",
        country:         lead.country      ?? "",
        productInterest: lead.productInterest,
        status:          lead.status,
        notes:           lead.notes ?? "",
      })
      setDirty(false)
    }
  }, [lead])

  function set<K extends keyof ConvexLead>(key: K, value: ConvexLead[K]) {
    setDraft((prev) => ({ ...prev, [key]: value }))
    setDirty(true)
  }

  async function handleSave() {
    if (!lead) return
    setSaving(true)
    try {
      await updateLead({
        id:              lead._id,
        name:            draft.name?.trim(),
        company:         draft.company?.trim(),
        designation:     draft.designation?.trim(),
        email:           draft.email?.trim(),
        phone:           draft.phone?.trim(),
        website:         draft.website?.trim(),
        addressLine1:    (draft.addressLine1 as string)?.trim() || undefined,
        addressLine2:    (draft.addressLine2 as string)?.trim() || undefined,
        city:            (draft.city         as string)?.trim() || undefined,
        state:           (draft.state        as string)?.trim() || undefined,
        postalCode:      (draft.postalCode   as string)?.trim() || undefined,
        country:         (draft.country      as string)?.trim() || undefined,
        productInterest: draft.productInterest,
        status:          draft.status as LeadStatus,
        notes:           (draft.notes?.trim()) || undefined,
      })
      toast.success(`${draft.name} updated`, {
        description: `${draft.company} · ${draft.status}`,
      })
      setDirty(false)
      onClose()
    } catch {
      toast.error("Failed to save changes")
    } finally {
      setSaving(false)
    }
  }

  function handleClose() {
    if (dirty) {
      // Warn if unsaved — simple confirm
      if (!window.confirm("You have unsaved changes. Discard them?")) return
    }
    onClose()
  }

  if (!lead) return null

  return (
    <Sheet open={open} onOpenChange={(v) => !v && handleClose()}>
      <SheetContent className="w-full sm:max-w-lg flex flex-col gap-0 p-0 overflow-y-auto">

        {/* Header */}
        <SheetHeader className="px-6 py-4 border-b shrink-0">
          <div className="flex items-center justify-between">
            <div>
              <SheetTitle className="text-base">Edit Lead</SheetTitle>
              <SheetDescription className="text-xs mt-0.5">
                {lead.name} · {lead.company}
              </SheetDescription>
            </div>
            {dirty && (
              <span className="text-[11px] text-amber-400 font-medium">Unsaved changes</span>
            )}
          </div>
        </SheetHeader>

        {/* Body */}
        <div className="flex flex-col gap-5 px-6 py-5 flex-1">

          {/* Contact info */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field id="edit-name"        label="Full Name"   placeholder="Jane Smith"          icon={<UserIcon />}      value={draft.name ?? ""}        onChange={(v) => set("name", v)} />
            <Field id="edit-company"     label="Company"     placeholder="Acme Corp"           icon={<BuildingIcon />}  value={draft.company ?? ""}     onChange={(v) => set("company", v)} />
            <Field id="edit-designation" label="Designation" placeholder="Head of Procurement" icon={<BriefcaseIcon />} value={draft.designation ?? ""} onChange={(v) => set("designation", v)} />
            <Field id="edit-email"       label="Email"       placeholder="jane@acme.com"        icon={<MailIcon />}      value={draft.email ?? ""}       onChange={(v) => set("email", v)} type="email" />
            <Field id="edit-phone"       label="Phone"       placeholder="+1 555 000 0000"      icon={<PhoneIcon />}     value={draft.phone ?? ""}       onChange={(v) => set("phone", v)} type="tel" />
            <Field id="edit-website"     label="Website"     placeholder="https://acme.com"     icon={<GlobeIcon />}     value={draft.website ?? ""}     onChange={(v) => set("website", v)} />
          </div>

          <Separator />

          {/* Address */}
          <div className="flex flex-col gap-3">
            <div className="flex items-center gap-2">
              <MapPinIcon className="size-3.5 text-muted-foreground" />
              <span className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">Address</span>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <Field id="edit-addr1"  label="Address Line 1" placeholder="123 Main Street"    icon={<MapPinIcon />} value={(draft.addressLine1 as string) ?? ""} onChange={(v) => set("addressLine1", v)} />
              </div>
              <div className="sm:col-span-2">
                <Field id="edit-addr2"  label="Address Line 2" placeholder="Suite 400, Floor 2" icon={<MapIcon />}    value={(draft.addressLine2 as string) ?? ""} onChange={(v) => set("addressLine2", v)} />
              </div>
              <Field id="edit-city"     label="City"           placeholder="Mumbai"             icon={<MapPinIcon />} value={(draft.city       as string) ?? ""} onChange={(v) => set("city", v)} />
              <Field id="edit-state"    label="State / Region" placeholder="Maharashtra"        icon={<MapIcon />}    value={(draft.state      as string) ?? ""} onChange={(v) => set("state", v)} />
              <Field id="edit-postal"   label="Postal Code"    placeholder="400001"             icon={<MapPinIcon />} value={(draft.postalCode as string) ?? ""} onChange={(v) => set("postalCode", v)} />
              <Field id="edit-country"  label="Country"        placeholder="India"              icon={<MapIcon />}    value={(draft.country   as string) ?? ""} onChange={(v) => set("country", v)} />
            </div>
          </div>

          <Separator />

          {/* Product interest */}
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="edit-product" className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
              Product Interest
            </Label>
            <Select
              value={draft.productInterest ?? ""}
              onValueChange={(v) => v && set("productInterest", v)}
            >
              <SelectTrigger id="edit-product" className="w-full">
                <SelectValue placeholder="Select a product…" />
              </SelectTrigger>
              <SelectContent>
                {products.map((p) => (
                  <SelectItem key={p._id} value={p.value}>
                    <div className="flex flex-col">
                      <span>{p.label}</span>
                      {p.description && <span className="text-xs text-muted-foreground">{p.description}</span>}
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Lead status */}
          <div className="flex flex-col gap-2">
            <Label className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
              Lead Status
            </Label>
            <div className="flex gap-2">
              {STATUS_OPTIONS.map((s) => {
                const cfg    = STATUS_CONFIG[s]
                const active = draft.status === s
                return (
                  <button
                    key={s}
                    type="button"
                    onClick={() => set("status", s)}
                    className={`flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-all ${cfg.pill} ${active ? `ring-2 ring-offset-1 ring-offset-background ${cfg.ring}` : "opacity-40 hover:opacity-70"}`}
                  >
                    {cfg.icon}{s}
                  </button>
                )
              })}
            </div>
          </div>

          <Separator />

          {/* Notes */}
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="edit-notes" className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
              Notes <span className="font-normal normal-case tracking-normal text-muted-foreground/60">(optional)</span>
            </Label>
            <Textarea
              id="edit-notes"
              placeholder="Booth notes, follow-up instructions…"
              value={draft.notes ?? ""}
              onChange={(e) => set("notes", e.target.value)}
              rows={3}
              className="resize-none"
            />
          </div>

          {/* Source (read-only) */}
          <div className="flex flex-col gap-1.5">
            <Label className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">Source</Label>
            <div className="flex h-10 items-center gap-2 rounded-md bg-muted/30 px-3 text-sm text-muted-foreground">
              <PackageIcon className="size-4 text-muted-foreground/50" />
              {lead.scanned ? "OCR Scan (Azure AI)" : "Manual Entry"}
              <span className="ml-auto text-xs text-muted-foreground/50">
                {new Date(lead._creationTime).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })}
              </span>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-3 border-t px-6 py-4 shrink-0">
          <Button variant="ghost" size="sm" onClick={handleClose} className="text-muted-foreground gap-1.5">
            <XIcon className="size-4" />Cancel
          </Button>
          <Button onClick={handleSave} disabled={saving || !dirty} className="gap-2 px-5">
            {saving ? <Loader2Icon className="size-4 animate-spin" /> : <SaveIcon className="size-4" />}
            {saving ? "Saving…" : "Save Changes"}
          </Button>
        </div>

      </SheetContent>
    </Sheet>
  )
}
