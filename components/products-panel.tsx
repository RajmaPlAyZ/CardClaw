"use client"

import * as React from "react"
import { useQuery, useMutation } from "convex/react"
import { useConvexAuth } from "convex/react"
import { api } from "@/convex/_generated/api"
import { type Id } from "@/convex/_generated/dataModel"
import { toast } from "sonner"
import {
  PlusIcon, PencilIcon, Trash2Icon, DownloadIcon,
  UploadIcon, PackageIcon, CheckIcon, XIcon,
  Loader2Icon, RefreshCwIcon, FileTextIcon, BracketsIcon,
} from "lucide-react"

import { Button }    from "@/components/ui/button"
import { Input }     from "@/components/ui/input"
import { Label }     from "@/components/ui/label"
import { Textarea }  from "@/components/ui/textarea"
import { Separator } from "@/components/ui/separator"
import { Badge }     from "@/components/ui/badge"
import { Skeleton }  from "@/components/ui/skeleton"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog"

// ── Types ─────────────────────────────────────────────────────────────────────
interface Product {
  _id:          Id<"products">
  value:        string
  label:        string
  description?: string
}

// ── Helpers ───────────────────────────────────────────────────────────────────
function slugify(s: string) {
  return s.toLowerCase().replace(/\s+/g, "-").replace(/[^a-z0-9-]/g, "")
}

function toCSV(products: Product[]): string {
  const header = "value,label,description"
  const rows   = products.map((p) =>
    [p.value, p.label, p.description ?? ""]
      .map((v) => (/[,"\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v))
      .join(",")
  )
  return [header, ...rows].join("\n")
}

function toJSON(products: Product[]): string {
  return JSON.stringify(
    products.map(({ value, label, description }) => ({ value, label, description: description ?? "" })),
    null, 2
  )
}

function download(content: string, filename: string, mime: string) {
  const url = URL.createObjectURL(new Blob([content], { type: mime }))
  const a   = Object.assign(document.createElement("a"), { href: url, download: filename })
  document.body.appendChild(a); a.click()
  document.body.removeChild(a); URL.revokeObjectURL(url)
}

function parseImport(text: string): { value: string; label: string; description?: string }[] | null {
  text = text.trim()
  // Try JSON first
  if (text.startsWith("[")) {
    try {
      const arr = JSON.parse(text)
      if (!Array.isArray(arr)) return null
      return arr
        .filter((r) => typeof r.label === "string" && r.label.trim())
        .map((r) => ({
          value:       r.value?.trim() || slugify(r.label),
          label:       r.label.trim(),
          description: r.description?.trim() || undefined,
        }))
    } catch { return null }
  }
  // Try CSV
  const lines = text.split(/\r?\n/).filter(Boolean)
  if (lines.length < 2) return null
  // Detect header row
  const startIdx = lines[0].toLowerCase().includes("label") ? 1 : 0
  return lines.slice(startIdx).map((line) => {
    const [value = "", label = "", description = ""] = line.split(",").map((c) => c.replace(/^"|"$/g, "").trim())
    return {
      value:       value || slugify(label),
      label:       label || value,
      description: description || undefined,
    }
  }).filter((r) => r.label)
}

// ── Add / Edit modal ──────────────────────────────────────────────────────────
function ProductModal({
  open, product, onClose, onSave,
}: {
  open:     boolean
  product?: Product  // undefined = create mode
  onClose:  () => void
  onSave:   (label: string, description?: string, value?: string) => Promise<void>
}) {
  const [label,       setLabel]       = React.useState(product?.label       ?? "")
  const [description, setDescription] = React.useState(product?.description ?? "")
  const [saving,      setSaving]      = React.useState(false)
  const [error,       setError]       = React.useState("")

  // Sync when product changes (switching between edit targets)
  React.useEffect(() => {
    setLabel(product?.label ?? "")
    setDescription(product?.description ?? "")
    setError("")
  }, [product, open])

  async function handleSave() {
    const l = label.trim()
    if (!l)        { setError("Product name is required."); return }
    if (l.length < 2) { setError("Name must be at least 2 characters."); return }
    setSaving(true)
    try {
      await onSave(l, description.trim() || undefined, product ? undefined : slugify(l))
      onClose()
    } catch {
      toast.error("Failed to save product")
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <div className="flex items-center gap-3">
            <div className="flex size-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <PackageIcon className="size-5" />
            </div>
            <div>
              <DialogTitle>{product ? "Edit Product" : "Add New Product"}</DialogTitle>
              <DialogDescription className="text-xs mt-0.5">
                {product ? "Update name or description." : "This product appears in the Intake Portal dropdown immediately."}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="flex flex-col gap-4 py-1">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="prod-label">Product Name <span className="text-destructive">*</span></Label>
            <Input
              id="prod-label"
              placeholder="e.g. Pro Bundle 2025"
              value={label}
              onChange={(e) => { setLabel(e.target.value); setError("") }}
              onKeyDown={(e) => e.key === "Enter" && handleSave()}
              autoFocus
              disabled={saving}
              className={error ? "border-destructive" : ""}
            />
            {error && <p className="text-xs text-destructive">{error}</p>}
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="prod-desc">
              Description <span className="text-muted-foreground font-normal">(optional)</span>
            </Label>
            <Textarea
              id="prod-desc"
              placeholder="Brief one-line description shown in the dropdown…"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={2}
              className="resize-none"
              disabled={saving}
            />
          </div>
          {/* Slug preview */}
          {label.trim() && (
            <div className="rounded-lg border border-dashed bg-muted/20 px-3 py-2 text-xs text-muted-foreground">
              Slug: <code className="font-mono text-foreground">{slugify(label.trim())}</code>
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="ghost" onClick={onClose} disabled={saving}>Cancel</Button>
          <Button onClick={handleSave} disabled={saving} className="gap-2">
            {saving ? <Loader2Icon className="size-4 animate-spin" /> : <CheckIcon className="size-4" />}
            {product ? "Save Changes" : "Add Product"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// ── Import modal ──────────────────────────────────────────────────────────────
function ImportModal({ open, onClose, onImport }: {
  open:     boolean
  onClose:  () => void
  onImport: (products: { value: string; label: string; description?: string }[], replace: boolean) => Promise<void>
}) {
  const [text,    setText]    = React.useState("")
  const [replace, setReplace] = React.useState(false)
  const [saving,  setSaving]  = React.useState(false)
  const [error,   setError]   = React.useState("")

  const parsed = React.useMemo(() => parseImport(text), [text])

  function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = (ev) => setText(ev.target?.result as string ?? "")
    reader.readAsText(file)
    e.target.value = ""
  }

  async function handleImport() {
    if (!parsed || parsed.length === 0) { setError("No valid products found in input."); return }
    setSaving(true)
    try {
      await onImport(parsed, replace)
      onClose()
      setText("")
      setError("")
    } catch {
      toast.error("Import failed")
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Import Products</DialogTitle>
          <DialogDescription>
            Paste CSV or JSON, or upload a file. CSV columns: <code className="text-xs">value, label, description</code>
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-4">
          {/* File upload */}
          <div className="flex items-center gap-3">
            <Label
              htmlFor="import-file"
              className="flex cursor-pointer items-center gap-2 rounded-md border border-dashed px-4 py-2 text-sm text-muted-foreground hover:border-primary hover:text-primary transition-colors"
            >
              <UploadIcon className="size-4" />Upload CSV or JSON
            </Label>
            <input id="import-file" type="file" accept=".csv,.json,.txt" className="hidden" onChange={handleFileUpload} />
            {text && (
              <Button variant="ghost" size="sm" onClick={() => setText("")} className="gap-1 text-muted-foreground">
                <XIcon className="size-3.5" />Clear
              </Button>
            )}
          </div>

          {/* Text area */}
          <Textarea
            placeholder={`Paste CSV:\nvalue,label,description\nmy-product,My Product,Great product\n\nor paste JSON array:\n[{"value":"my-product","label":"My Product"}]`}
            value={text}
            onChange={(e) => { setText(e.target.value); setError("") }}
            rows={8}
            className="resize-none font-mono text-xs"
          />

          {/* Preview */}
          {text && (
            parsed && parsed.length > 0 ? (
              <div className="rounded-lg bg-muted/30 px-3 py-2 text-xs text-muted-foreground">
                ✓ <strong className="text-foreground">{parsed.length}</strong> product{parsed.length !== 1 ? "s" : ""} detected
              </div>
            ) : (
              <div className="rounded-lg bg-destructive/10 px-3 py-2 text-xs text-destructive">
                Could not parse input — check format
              </div>
            )
          )}

          {error && <p className="text-xs text-destructive">{error}</p>}

          {/* Replace toggle */}
          <div className="flex items-center gap-3">
            <button
              type="button"
              role="switch"
              aria-checked={replace}
              onClick={() => setReplace((p) => !p)}
              className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full transition-colors ${replace ? "bg-destructive" : "bg-muted"}`}
            >
              <span className={`block size-4 rounded-full bg-white shadow transition-transform ${replace ? "translate-x-4" : "translate-x-0"}`} />
            </button>
            <Label className="cursor-pointer text-sm" onClick={() => setReplace((p) => !p)}>
              Replace existing products
              {replace && <span className="ml-1.5 text-destructive text-xs">(all current products will be deleted)</span>}
            </Label>
          </div>
        </div>

        <DialogFooter>
          <Button variant="ghost" onClick={onClose} disabled={saving}>Cancel</Button>
          <Button onClick={handleImport} disabled={saving || !parsed || parsed.length === 0} className="gap-2">
            {saving ? <Loader2Icon className="size-4 animate-spin" /> : <UploadIcon className="size-4" />}
            Import {parsed && parsed.length > 0 ? `${parsed.length} product${parsed.length !== 1 ? "s" : ""}` : ""}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// ── Main panel ────────────────────────────────────────────────────────────────
export function ProductsPanel() {
  const { isAuthenticated } = useConvexAuth()
  const products     = useQuery(api.products.list)
  const createFn     = useMutation(api.products.create)
  const updateFn     = useMutation(api.products.update)
  const removeFn     = useMutation(api.products.remove)
  const importFn     = useMutation(api.products.importMany)
  const seedFn       = useMutation(api.products.seedDefaults)

  const [addOpen,     setAddOpen]     = React.useState(false)
  const [editTarget,  setEditTarget]  = React.useState<Product | null>(null)
  const [importOpen,  setImportOpen]  = React.useState(false)
  const [searchQuery, setSearchQuery] = React.useState("")

  const loading = products === undefined

  const filtered = React.useMemo(() => {
    if (!products) return []
    if (!searchQuery.trim()) return products
    const q = searchQuery.toLowerCase()
    return products.filter(
      (p) => p.label.toLowerCase().includes(q) || p.value.includes(q) || (p.description ?? "").toLowerCase().includes(q)
    )
  }, [products, searchQuery])

  // ── Actions ────────────────────────────────────────────────────────────────
  async function handleAdd(label: string, description?: string, value?: string) {
    if (!isAuthenticated) { toast.error("Not signed in"); return }
    await createFn({ value: value ?? slugify(label), label, description })
    toast.success(`"${label}" added`)
  }

  async function handleEdit(label: string, description?: string) {
    if (!editTarget) return
    await updateFn({ id: editTarget._id, label, description })
    toast.success(`"${label}" updated`)
    setEditTarget(null)
  }

  async function handleDelete(product: Product) {
    await removeFn({ id: product._id })
    toast.success(`"${product.label}" deleted`)
  }

  async function handleImport(
    items: { value: string; label: string; description?: string }[],
    replace: boolean
  ) {
    const count = await importFn({ products: items, replace })
    toast.success(`${count} product${count !== 1 ? "s" : ""} imported${replace ? " (existing replaced)" : ""}`)
  }

  async function handleSeedDefaults() {
    const result = await seedFn()
    if (Array.isArray(result) && result.length > 0) {
      toast.success(`${result.length} default products added`)
    } else {
      toast.info("Default products already exist")
    }
  }

  // ── Export ─────────────────────────────────────────────────────────────────
  function exportCSV() {
    if (!products?.length) { toast.error("No products to export"); return }
    download(toCSV(products as Product[]), `cardclaw-products-${Date.now()}.csv`, "text/csv")
    toast.success(`Exported ${products.length} products as CSV`)
  }

  function exportJSON() {
    if (!products?.length) { toast.error("No products to export"); return }
    download(toJSON(products as Product[]), `cardclaw-products-${Date.now()}.json`, "application/json")
    toast.success(`Exported ${products.length} products as JSON`)
  }

  return (
    <>
      <ProductModal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        onSave={handleAdd}
      />
      <ProductModal
        open={!!editTarget}
        product={editTarget ?? undefined}
        onClose={() => setEditTarget(null)}
        onSave={handleEdit}
      />
      <ImportModal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        onImport={handleImport}
      />

      <div className="flex flex-col gap-5">

        {/* ── Toolbar ─────────────────────────────────────────────────────── */}
        <Card>
          <CardContent className="flex flex-wrap items-center justify-between gap-3 pt-5 pb-5">
            <div className="flex items-center gap-2 flex-wrap">
              <Button onClick={() => setAddOpen(true)} className="gap-2">
                <PlusIcon className="size-4" />Add Product
              </Button>
              <Button variant="outline" onClick={() => setImportOpen(true)} className="gap-2">
                <UploadIcon className="size-4" />Import
              </Button>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <Input
                placeholder="Search products…"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="h-8 w-48"
              />
              <Button variant="outline" size="sm" className="gap-1.5 h-8" onClick={exportCSV}>
                <FileTextIcon className="size-3.5" />CSV
              </Button>
              <Button variant="outline" size="sm" className="gap-1.5 h-8" onClick={exportJSON}>
                <BracketsIcon className="size-3.5" />JSON
              </Button>
              <Button
                variant="ghost"
                size="sm"
                className="gap-1.5 h-8 text-muted-foreground"
                onClick={handleSeedDefaults}
                title="Restore default products"
              >
                <RefreshCwIcon className="size-3.5" />Defaults
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* ── Stats bar ───────────────────────────────────────────────────── */}
        {!loading && (
          <div className="flex items-center gap-4 text-sm text-muted-foreground px-1">
            <span><strong className="text-foreground">{products?.length ?? 0}</strong> total</span>
            {searchQuery && (
              <span><strong className="text-primary">{filtered.length}</strong> matching</span>
            )}
          </div>
        )}

        {/* ── Product list ─────────────────────────────────────────────────── */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-semibold">Product Catalogue</CardTitle>
            <CardDescription className="text-xs">
              These products appear in the "Product Interest" dropdown in the Intake Portal.
            </CardDescription>
          </CardHeader>
          <CardContent className="pb-4">
            {loading ? (
              <div className="flex flex-col gap-3">
                {Array.from({ length: 4 }).map((_, i) => (
                  <Skeleton key={i} className="h-14 w-full rounded-lg" />
                ))}
              </div>
            ) : filtered.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-3 py-12 text-center">
                <div className="flex size-12 items-center justify-center rounded-full bg-muted/50">
                  <PackageIcon className="size-5 text-muted-foreground" strokeWidth={1.5} />
                </div>
                <div>
                  <p className="text-sm font-medium">
                    {searchQuery ? "No products match your search" : "No products yet"}
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">
                    {searchQuery ? "Try a different search term" : "Add a product or restore defaults to get started"}
                  </p>
                </div>
                {!searchQuery && (
                  <Button variant="outline" size="sm" onClick={handleSeedDefaults} className="gap-2 mt-1">
                    <RefreshCwIcon className="size-3.5" />Restore Defaults
                  </Button>
                )}
              </div>
            ) : (
              <div className="flex flex-col divide-y divide-border">
                {filtered.map((product) => (
                  <div key={product._id} className="flex items-center gap-4 py-3 group">
                    {/* Icon */}
                    <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted/50 text-muted-foreground">
                      <PackageIcon className="size-4" />
                    </div>

                    {/* Info */}
                    <div className="flex flex-col gap-0.5 flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium truncate">{product.label}</span>
                        <Badge variant="outline" className="text-[10px] font-mono text-muted-foreground px-1.5 py-0 hidden sm:inline-flex">
                          {product.value}
                        </Badge>
                      </div>
                      {product.description && (
                        <span className="text-xs text-muted-foreground truncate">{product.description}</span>
                      )}
                    </div>

                    {/* Actions */}
                    <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="size-8"
                        onClick={() => setEditTarget(product as Product)}
                        title="Edit"
                      >
                        <PencilIcon className="size-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="size-8 text-destructive hover:text-destructive hover:bg-destructive/10"
                        onClick={() => handleDelete(product as Product)}
                        title="Delete"
                      >
                        <Trash2Icon className="size-3.5" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* ── Import / Export guide ─────────────────────────────────────────── */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-semibold">Import / Export Format</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-4 pb-5">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="rounded-lg bg-muted/30 p-4">
                <p className="text-xs font-semibold mb-2">CSV format</p>
                <pre className="text-[11px] text-muted-foreground font-mono whitespace-pre-wrap">{`value,label,description
cardclaw-pro,CardClaw Pro,Full OCR + CRM pipeline
enterprise-suite,Enterprise Suite,Multi-user white-label`}</pre>
              </div>
              <div className="rounded-lg bg-muted/30 p-4">
                <p className="text-xs font-semibold mb-2">JSON format</p>
                <pre className="text-[11px] text-muted-foreground font-mono whitespace-pre-wrap">{`[
  {
    "value": "cardclaw-pro",
    "label": "CardClaw Pro",
    "description": "Full OCR + CRM"
  }
]`}</pre>
              </div>
            </div>
            <p className="text-xs text-muted-foreground">
              The <code className="font-mono">value</code> field is the internal slug (auto-generated from label if omitted).
              The <code className="font-mono">description</code> field is optional.
            </p>
          </CardContent>
        </Card>

      </div>
    </>
  )
}
