"use client"

import * as React from "react"
import { useMutation, useQuery } from "convex/react"
import { useConvexAuth } from "convex/react"
import { api } from "@/convex/_generated/api"
import {
  Loader2, PlusCircleIcon, PackageIcon,
  FlameIcon, ThermometerIcon, SnowflakeIcon,
  UserIcon, BuildingIcon, BriefcaseIcon, MailIcon, PhoneIcon, GlobeIcon, CheckCircle2Icon,
  MapPinIcon, MapIcon,
} from "lucide-react"
import { toast } from "sonner"

import { Button }   from "@/components/ui/button"
import { Input }    from "@/components/ui/input"
import { Label }    from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Separator }from "@/components/ui/separator"
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select"
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog"
import { CameraScanner, type OcrResult } from "@/components/camera-scanner"

// ── Client-only wrapper — prevents hydration mismatch for camera component ────
function ClientOnly({ children }: { children: React.ReactNode }) {
  const [mounted, setMounted] = React.useState(false)
  React.useEffect(() => setMounted(true), [])
  if (!mounted) return (
    <div className="flex flex-col rounded-xl border border-border bg-card overflow-hidden min-h-[340px] items-center justify-center">
      <div className="flex flex-col items-center gap-3 opacity-40">
        <div className="size-9 rounded-full bg-muted-foreground/20" />
        <span className="text-[11px] text-muted-foreground font-mono tracking-widest uppercase">Loading scanner…</span>
      </div>
    </div>
  )
  return <>{children}</>
}

// ─── Types ────────────────────────────────────────────────────────────────────
const STATUS_OPTIONS = ["Hot", "Warm", "Cold"] as const
type LeadStatus = (typeof STATUS_OPTIONS)[number]

interface LeadFormData {
  name: string; company: string; designation: string
  email: string; phone: string; website: string
  addressLine1: string; addressLine2: string
  city: string; state: string; postalCode: string; country: string
  productInterest: string; status: LeadStatus; notes: string
}

const INITIAL_FORM: LeadFormData = {
  name: "", company: "", designation: "",
  email: "", phone: "", website: "",
  addressLine1: "", addressLine2: "",
  city: "", state: "", postalCode: "", country: "",
  productInterest: "", status: "Warm", notes: "",
}

const STATUS_CONFIG: Record<LeadStatus, { icon: React.ReactNode; ring: string; pill: string }> = {
  Hot:  { icon: <FlameIcon className="size-3.5" />,        ring: "ring-red-500/60",   pill: "border-red-500/40   bg-red-500/10   text-red-400"   },
  Warm: { icon: <ThermometerIcon className="size-3.5" />,  ring: "ring-amber-500/60", pill: "border-amber-500/40 bg-amber-500/10 text-amber-400" },
  Cold: { icon: <SnowflakeIcon className="size-3.5" />,    ring: "ring-blue-500/60",  pill: "border-blue-500/40  bg-blue-500/10  text-blue-400"  },
}

// ─── Add product modal ────────────────────────────────────────────────────────
function AddProductModal({
  open, onClose, onAdd,
}: {
  open: boolean
  onClose: () => void
  onAdd: (value: string, label: string, description?: string) => Promise<void>
}) {
  const [label,       setLabel]       = React.useState("")
  const [description, setDescription] = React.useState("")
  const [saving,      setSaving]      = React.useState(false)
  const [error,       setError]       = React.useState("")

  function reset() { setLabel(""); setDescription(""); setError("") }

  function handleClose() { reset(); onClose() }

  async function handleAdd() {
    const trimmed = label.trim()
    if (!trimmed)          { setError("Product name is required."); return }
    if (trimmed.length < 2){ setError("Name must be at least 2 characters."); return }
    const value = trimmed.toLowerCase().replace(/\s+/g, "-").replace(/[^a-z0-9-]/g, "")
    setSaving(true)
    try {
      await onAdd(value, trimmed, description.trim() || undefined)
      toast.success(`"${trimmed}" added`)
      handleClose()
    } catch {
      toast.error("Failed to add product")
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={(v) => !v && handleClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <div className="flex items-center gap-3 mb-1">
            <div className="flex size-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <PackageIcon className="size-5" />
            </div>
            <div>
              <DialogTitle className="text-base">Add New Product</DialogTitle>
              <DialogDescription className="text-xs mt-0.5">
                Saved to your account and available immediately.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="flex flex-col gap-4 py-1">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="new-product-name">Product Name <span className="text-destructive">*</span></Label>
            <Input
              id="new-product-name"
              placeholder="e.g. Pro Bundle 2025"
              value={label}
              onChange={(e) => { setLabel(e.target.value); setError("") }}
              onKeyDown={(e) => e.key === "Enter" && handleAdd()}
              autoFocus
              disabled={saving}
              className={error ? "border-destructive" : ""}
            />
            {error && <p className="text-xs text-destructive">{error}</p>}
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="new-product-desc">
              Description <span className="text-muted-foreground font-normal">(optional)</span>
            </Label>
            <Textarea
              id="new-product-desc"
              placeholder="Brief one-line description…"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={2}
              className="resize-none"
              disabled={saving}
            />
          </div>
          {label.trim() && (
            <div className="rounded-lg border border-dashed bg-muted/20 px-4 py-3">
              <p className="text-[10px] font-medium uppercase tracking-widest text-muted-foreground mb-1.5">Preview</p>
              <div className="flex items-center gap-2">
                <PackageIcon className="size-4 text-muted-foreground shrink-0" />
                <div>
                  <p className="text-sm font-medium leading-tight">{label.trim()}</p>
                  {description.trim() && <p className="text-xs text-muted-foreground mt-0.5">{description.trim()}</p>}
                </div>
              </div>
            </div>
          )}
        </div>

        <DialogFooter className="gap-2 sm:gap-0">
          <Button variant="ghost" onClick={handleClose} type="button" disabled={saving}>Cancel</Button>
          <Button onClick={handleAdd} type="button" className="gap-2" disabled={saving}>
            {saving ? <Loader2 className="size-4 animate-spin" /> : <PlusCircleIcon className="size-4" />}
            Add Product
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// ─── Main component ───────────────────────────────────────────────────────────
export function IntakeForm() {
  const [formData,   setFormData]   = React.useState<LeadFormData>(INITIAL_FORM)
  const [scanDone,   setScanDone]   = React.useState(false)
  const [modalOpen,  setModalOpen]  = React.useState(false)
  const [saving,     setSaving]     = React.useState(false)

  const { isAuthenticated, isLoading } = useConvexAuth()

  // Convex
  const rawProducts   = useQuery(api.products.list)
  const products      = rawProducts ?? []
  const createLead    = useMutation(api.leads.create)
  const createProduct = useMutation(api.products.create)
  const seedDefaults  = useMutation(api.products.seedDefaults)

  // Seed defaults once Convex confirms authentication.
  // Re-run if the product list comes back empty after loading completes.
  React.useEffect(() => {
    if (!isAuthenticated) return
    if (rawProducts === undefined) return   // still loading — wait
    if (rawProducts.length === 0) {
      seedDefaults()                        // triggers re-query automatically via Convex reactivity
    }
  }, [isAuthenticated, rawProducts, seedDefaults])

  function handleChange(e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) {
    setScanDone(false)
    setFormData((prev) => ({ ...prev, [e.target.name]: e.target.value }))
  }

  function handleField(field: keyof LeadFormData, value: string) {
    setFormData((prev) => ({ ...prev, [field]: value }))
  }

  async function handleAddProduct(value: string, label: string, description?: string) {
    if (!isAuthenticated) { toast.error("You must be signed in."); return }
    await createProduct({ value, label, description })
    setFormData((prev) => ({ ...prev, productInterest: value }))
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!isAuthenticated) { toast.error("You must be signed in to save a lead."); return }
    if (!formData.name.trim())  { toast.error("Full name is required.");    return }
    if (!formData.email.trim()) { toast.error("Email address is required."); return }
    setSaving(true)
    try {
      await createLead({
        name:            formData.name.trim(),
        company:         formData.company.trim(),
        designation:     formData.designation.trim(),
        email:           formData.email.trim(),
        phone:           formData.phone.trim(),
        website:         formData.website.trim(),
        addressLine1:    formData.addressLine1.trim() || undefined,
        addressLine2:    formData.addressLine2.trim() || undefined,
        city:            formData.city.trim()         || undefined,
        state:           formData.state.trim()        || undefined,
        postalCode:      formData.postalCode.trim()   || undefined,
        country:         formData.country.trim()      || undefined,
        productInterest: formData.productInterest,
        status:          formData.status,
        notes:           formData.notes.trim() || undefined,
        scanned:         scanDone,
      })
      toast.success(`Lead saved — ${formData.name} @ ${formData.company || "unknown company"}`, {
        description: formData.email,
        icon: <CheckCircle2Icon className="size-5 text-green-400 shrink-0 mt-0.5" />,
        duration: 5000,
      })
      setFormData(INITIAL_FORM)
      setScanDone(false)
    } catch {
      toast.error("Failed to save lead. Please try again.")
    } finally {
      setSaving(false)
    }
  }

  // Called by CameraScanner when Azure OCR returns fields
  function handleOcrResult(result: OcrResult) {
    setScanDone(true)
    setFormData((prev) => ({
      ...prev,
      name:         result.name         || prev.name,
      company:      result.company      || prev.company,
      designation:  result.designation  || prev.designation,
      email:        result.email        || prev.email,
      phone:        result.phone        || prev.phone,
      website:      result.website      || prev.website,
      addressLine1: result.addressLine1 || prev.addressLine1,
      addressLine2: result.addressLine2 || prev.addressLine2,
      city:         result.city         || prev.city,
      state:        result.state        || prev.state,
      postalCode:   result.postalCode   || prev.postalCode,
      country:      result.country      || prev.country,
    }))
  }

  function handleScanReset() {
    setScanDone(false)
  }

  const selectedProduct = products.find((p) => p.value === formData.productInterest)

  return (
    <>
      <AddProductModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onAdd={handleAddProduct}
      />

      <div className="grid grid-cols-1 gap-8 xl:grid-cols-5">
        {/* ── Camera ───────────────────────────────────────────────────────── */}
        <div className="xl:col-span-2">
          <ClientOnly>
            <CameraScanner
              onResult={handleOcrResult}
              onReset={handleScanReset}
              scanDone={scanDone}
            />
          </ClientOnly>
        </div>

        {/* ── Form ─────────────────────────────────────────────────────────── */}
        <div className="xl:col-span-3">
          <form onSubmit={handleSubmit} className="flex flex-col gap-0 rounded-xl border border-border bg-card overflow-hidden">
            <div className="flex items-center justify-between border-b px-5 py-3.5">
              <div>
                <p className="text-sm font-semibold">Lead Details</p>
                <p className="text-xs text-muted-foreground mt-0.5">All fields are editable after OCR fill</p>
              </div>
              <div className="flex items-center gap-1.5">
                {STATUS_OPTIONS.map((s) => {
                  const cfg = STATUS_CONFIG[s]
                  const active = formData.status === s
                  return (
                    <button key={s} type="button" onClick={() => handleField("status", s)}
                      className={`flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-medium transition-all ${cfg.pill} ${active ? `ring-2 ring-offset-1 ring-offset-card ${cfg.ring}` : "opacity-40 hover:opacity-70"}`}>
                      {cfg.icon}{s}
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-x-5 gap-y-5 p-6 sm:grid-cols-2">
              <IconField id="name"        label="Full Name"     placeholder="Jane Smith"          icon={<UserIcon />}      value={formData.name}        onChange={handleChange} />
              <IconField id="company"     label="Company"       placeholder="Acme Corporation"    icon={<BuildingIcon />}  value={formData.company}     onChange={handleChange} />
              <IconField id="designation" label="Designation"   placeholder="Head of Procurement" icon={<BriefcaseIcon />} value={formData.designation} onChange={handleChange} />
              <IconField id="email"       label="Email"         placeholder="jane@acme.com"        icon={<MailIcon />}      value={formData.email}       onChange={handleChange} type="email" />
              <IconField id="phone"       label="Phone"         placeholder="+1 555 000 0000"      icon={<PhoneIcon />}     value={formData.phone}       onChange={handleChange} type="tel" />
              <IconField id="website"     label="Website"       placeholder="https://acme.com"     icon={<GlobeIcon />}     value={formData.website}     onChange={handleChange} />
            </div>

            {/* ── Address ─────────────────────────────────────────────────── */}
            <Separator />

            <div className="flex flex-col gap-4 p-6">
              <div className="flex items-center gap-2">
                <MapPinIcon className="size-4 text-muted-foreground" />
                <span className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
                  Address
                </span>
                <span className="text-xs text-muted-foreground/50 font-normal normal-case tracking-normal">
                  (optional · auto-filled by OCR)
                </span>
              </div>
              <div className="grid grid-cols-1 gap-x-5 gap-y-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <IconField id="addressLine1" label="Address Line 1" placeholder="123 Main Street"    icon={<MapPinIcon />} value={formData.addressLine1} onChange={handleChange} />
                </div>
                <div className="sm:col-span-2">
                  <IconField id="addressLine2" label="Address Line 2" placeholder="Suite 400, Floor 2" icon={<MapIcon />}    value={formData.addressLine2} onChange={handleChange} />
                </div>
                <IconField id="city"       label="City"            placeholder="Mumbai"       icon={<MapPinIcon />} value={formData.city}       onChange={handleChange} />
                <IconField id="state"      label="State / Region"  placeholder="Maharashtra"  icon={<MapIcon />}    value={formData.state}      onChange={handleChange} />
                <IconField id="postalCode" label="Postal Code"     placeholder="400001"       icon={<MapPinIcon />} value={formData.postalCode} onChange={handleChange} />
                <IconField id="country"    label="Country"         placeholder="India"        icon={<MapIcon />}    value={formData.country}    onChange={handleChange} />
              </div>
            </div>

            <Separator />

            <div className="flex flex-col gap-3 p-6">
              <div className="flex items-center justify-between">
                <Label className="text-sm font-medium">Product Interest</Label>
                <button type="button" onClick={() => setModalOpen(true)}
                  className="flex items-center gap-1 text-xs text-primary hover:text-primary/80 transition-colors font-medium">
                  <PlusCircleIcon className="size-3.5" />Add product
                </button>
              </div>
              <Select value={formData.productInterest} onValueChange={(v) => v && handleField("productInterest", v)}>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder={rawProducts === undefined ? "Loading products…" : "Select a product…"} />
                </SelectTrigger>
                <SelectContent>
                  {rawProducts === undefined ? (
                    <div className="flex items-center justify-center gap-2 py-3 text-sm text-muted-foreground">
                      <Loader2 className="size-4 animate-spin" />Loading…
                    </div>
                  ) : products.length === 0 ? (
                    <div className="py-3 px-2 text-sm text-muted-foreground text-center">
                      No products yet
                    </div>
                  ) : (
                    products.map((opt) => (
                      <SelectItem key={opt._id} value={opt.value}>
                        <div className="flex flex-col">
                          <span>{opt.label}</span>
                          {opt.description && <span className="text-xs text-muted-foreground">{opt.description}</span>}
                        </div>
                      </SelectItem>
                    ))
                  )}
                  <Separator className="my-1" />
                  <button type="button" onClick={() => setModalOpen(true)}
                    className="flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-sm text-primary hover:bg-accent transition-colors">
                    <PlusCircleIcon className="size-4" />Add new product…
                  </button>
                </SelectContent>
              </Select>
              {selectedProduct?.description && (
                <p className="text-xs text-muted-foreground flex items-center gap-1.5">
                  <PackageIcon className="size-3 shrink-0" />{selectedProduct.description}
                </p>
              )}
            </div>

            <Separator />

            <div className="flex flex-col gap-2 p-6">
              <Label htmlFor="notes" className="text-sm font-medium">
                Notes <span className="ml-1.5 font-normal text-muted-foreground">(optional)</span>
              </Label>
              <Textarea id="notes" name="notes" placeholder="Booth number, follow-up instructions…" value={formData.notes} onChange={handleChange} rows={3} className="resize-none" />
            </div>

            <Separator />

            <div className="flex items-center justify-between gap-3 px-6 py-4">
              <Button type="button" variant="ghost" size="sm" onClick={() => { setFormData(INITIAL_FORM); setScanDone(false) }} className="text-muted-foreground">
                Clear form
              </Button>
              <Button type="submit" className="gap-2 px-6 font-semibold" disabled={saving || isLoading || !isAuthenticated}>
                {saving ? <Loader2 className="size-4 animate-spin" /> : <CheckCircle2Icon className="size-4" />}
                {isLoading ? "Loading…" : "Save Lead Entry"}
              </Button>
            </div>
          </form>
        </div>
      </div>

    </>
  )
}

// ─── Icon field ───────────────────────────────────────────────────────────────
function IconField({ id, label, placeholder, type = "text", value, icon, onChange }: {
  id: string; label: string; placeholder?: string; type?: string
  value: string; icon: React.ReactNode
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void
}) {
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id} className="text-xs font-semibold text-muted-foreground uppercase tracking-widest">{label}</Label>
      <div className="relative">
        <span className="absolute left-3.5 top-1/2 -translate-y-1/2 flex size-5 items-center justify-center text-muted-foreground/60 pointer-events-none [&>svg]:size-5">{icon}</span>
        <Input id={id} name={id} type={type} placeholder={placeholder} value={value} onChange={onChange} autoComplete="off" className="h-11 pl-11 text-sm" />
      </div>
    </div>
  )
}
