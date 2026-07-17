"use client"

import * as React from "react"
import { toast } from "sonner"
import {
  DownloadIcon, FileTextIcon, BracketsIcon,
  FlameIcon, ThermometerIcon, SnowflakeIcon,
  ScanLineIcon, PenLineIcon, CheckIcon,
} from "lucide-react"

import { Button }   from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Label }    from "@/components/ui/label"
import { Separator }from "@/components/ui/separator"
import { Badge }    from "@/components/ui/badge"
import { type ConvexLead } from "@/components/data-table"

// ── Exportable fields (keys of ConvexLead that make sense for export) ─────────
type ExportKey = "name" | "company" | "designation" | "email" | "phone" | "website" | "productInterest" | "status" | "scanned"

const ALL_FIELDS: { key: ExportKey; label: string }[] = [
  { key: "name",            label: "Full Name"          },
  { key: "company",         label: "Company"            },
  { key: "designation",     label: "Designation"        },
  { key: "email",           label: "Email Address"      },
  { key: "phone",           label: "Phone Number"       },
  { key: "website",         label: "Website"            },
  { key: "productInterest", label: "Product Interest"   },
  { key: "status",          label: "Lead Status"        },
  { key: "scanned",         label: "Source (OCR/Manual)"},
]

// ── Builders ──────────────────────────────────────────────────────────────────
function toCSV(leads: ConvexLead[], fields: ExportKey[]): string {
  const header = fields.join(",")
  const rows   = leads.map((l) =>
    fields.map((f) => {
      const raw = f === "scanned" ? (l[f] ? "OCR" : "Manual") : String(l[f] ?? "")
      return raw.includes(",") || raw.includes('"') ? `"${raw.replace(/"/g, '""')}"` : raw
    }).join(",")
  )
  return [header, ...rows].join("\n")
}

function toJSON(leads: ConvexLead[], fields: ExportKey[]): string {
  return JSON.stringify(
    leads.map((l) =>
      Object.fromEntries(fields.map((f) => [f, f === "scanned" ? (l[f] ? "OCR" : "Manual") : l[f]]))
    ),
    null, 2
  )
}

function download(content: string, filename: string, mime: string) {
  const url = URL.createObjectURL(new Blob([content], { type: mime }))
  Object.assign(document.createElement("a"), { href: url, download: filename }).click()
  URL.revokeObjectURL(url)
}

// ── Component ─────────────────────────────────────────────────────────────────
export function ExportPanel({ data }: { data: ConvexLead[] }) {
  const [selectedFields, setSelectedFields] = React.useState<Set<ExportKey>>(
    new Set(ALL_FIELDS.map((f) => f.key))
  )
  const [statusFilter, setStatusFilter] = React.useState<Set<string>>(new Set(["Hot", "Warm", "Cold"]))
  const [sourceFilter, setSourceFilter] = React.useState<"all" | "scanned" | "manual">("all")

  function toggleField(key: ExportKey) {
    setSelectedFields((prev) => { const n = new Set(prev); n.has(key) ? n.delete(key) : n.add(key); return n })
  }
  function toggleStatus(s: string) {
    setStatusFilter((prev) => { const n = new Set(prev); n.has(s) ? n.delete(s) : n.add(s); return n })
  }

  const filtered = data.filter((l) => {
    if (!statusFilter.has(l.status))               return false
    if (sourceFilter === "scanned" && !l.scanned)  return false
    if (sourceFilter === "manual"  &&  l.scanned)  return false
    return true
  })
  const fields = ALL_FIELDS.map((f) => f.key).filter((k) => selectedFields.has(k))

  function handleCSV() {
    if (!fields.length) { toast.error("Select at least one field."); return }
    download(toCSV(filtered, fields), `cardclaw-leads-${Date.now()}.csv`, "text/csv")
    toast.success(`Exported ${filtered.length} leads as CSV`)
  }
  function handleJSON() {
    if (!fields.length) { toast.error("Select at least one field."); return }
    download(toJSON(filtered, fields), `cardclaw-leads-${Date.now()}.json`, "application/json")
    toast.success(`Exported ${filtered.length} leads as JSON`)
  }

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">

      {/* ── Filters ──────────────────────────────────────────────────────── */}
      <div className="flex flex-col gap-6 lg:col-span-1">
        {/* Status */}
        <Card>
          <CardHeader className="pb-3"><CardTitle className="text-sm font-semibold">Filter by Status</CardTitle></CardHeader>
          <CardContent className="flex flex-col gap-3">
            {[
              { value: "Hot",  icon: <FlameIcon       className="size-3.5 text-red-400"   />, cls: "text-red-400"   },
              { value: "Warm", icon: <ThermometerIcon className="size-3.5 text-amber-400" />, cls: "text-amber-400" },
              { value: "Cold", icon: <SnowflakeIcon   className="size-3.5 text-blue-400"  />, cls: "text-blue-400"  },
            ].map(({ value, icon, cls }) => (
              <div key={value} className="flex items-center gap-2">
                <Checkbox id={`st-${value}`} checked={statusFilter.has(value)} onCheckedChange={() => toggleStatus(value)} />
                <Label htmlFor={`st-${value}`} className={`flex items-center gap-1.5 cursor-pointer ${cls}`}>{icon}{value}</Label>
              </div>
            ))}
          </CardContent>
        </Card>

        {/* Source */}
        <Card>
          <CardHeader className="pb-3"><CardTitle className="text-sm font-semibold">Filter by Source</CardTitle></CardHeader>
          <CardContent className="flex flex-col gap-3">
            {[
              { value: "all",     label: "All sources",   icon: null },
              { value: "scanned", label: "OCR Scan only", icon: <ScanLineIcon className="size-3.5" /> },
              { value: "manual",  label: "Manual entry",  icon: <PenLineIcon  className="size-3.5" /> },
            ].map(({ value, label, icon }) => (
              <button key={value} onClick={() => setSourceFilter(value as typeof sourceFilter)}
                className={`flex items-center gap-2 rounded-md px-3 py-2 text-sm transition-colors text-left ${sourceFilter === value ? "bg-primary/10 text-primary ring-1 ring-primary/30" : "text-muted-foreground hover:bg-muted"}`}>
                {icon}{label}
                {sourceFilter === value && <CheckIcon className="ml-auto size-3.5" />}
              </button>
            ))}
          </CardContent>
        </Card>
      </div>

      {/* ── Field picker + export ─────────────────────────────────────────── */}
      <div className="flex flex-col gap-6 lg:col-span-2">
        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-sm font-semibold">Select Fields</CardTitle>
                <CardDescription className="text-xs mt-0.5">{selectedFields.size} of {ALL_FIELDS.length} selected</CardDescription>
              </div>
              <div className="flex gap-2">
                <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={() => setSelectedFields(new Set(ALL_FIELDS.map(f => f.key)))}>All</Button>
                <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={() => setSelectedFields(new Set())}>None</Button>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {ALL_FIELDS.map(({ key, label }) => (
                <div key={key} className="flex items-center gap-2">
                  <Checkbox id={`f-${key}`} checked={selectedFields.has(key)} onCheckedChange={() => toggleField(key)} />
                  <Label htmlFor={`f-${key}`} className="cursor-pointer text-sm">{label}</Label>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3"><CardTitle className="text-sm font-semibold">Export Summary</CardTitle></CardHeader>
          <CardContent className="flex flex-col gap-4">
            <div className="flex flex-wrap gap-3 text-sm">
              <div className="flex items-center gap-2 rounded-lg bg-muted/50 px-3 py-2">
                <span className="text-muted-foreground">Records</span>
                <span className="text-xl font-bold tabular-nums">{filtered.length}</span>
              </div>
              <div className="flex items-center gap-2 rounded-lg bg-muted/50 px-3 py-2">
                <span className="text-muted-foreground">Fields</span>
                <span className="text-xl font-bold tabular-nums">{fields.length}</span>
              </div>
              <div className="flex flex-wrap gap-1.5 items-center">
                {[...statusFilter].map((s) => <Badge key={s} variant="outline" className="text-xs">{s}</Badge>)}
                <Badge variant="outline" className="text-xs capitalize">{sourceFilter}</Badge>
              </div>
            </div>

            <Separator />

            <div className="flex flex-col gap-3 sm:flex-row">
              <Button onClick={handleCSV} className="flex-1 gap-2" disabled={!filtered.length || !fields.length}>
                <FileTextIcon className="size-4" />Download CSV
              </Button>
              <Button onClick={handleJSON} variant="outline" className="flex-1 gap-2" disabled={!filtered.length || !fields.length}>
                <BracketsIcon className="size-4" />Download JSON
              </Button>
            </div>

            {!filtered.length && (
              <p className="text-sm text-muted-foreground text-center py-2">No leads match your filters.</p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
