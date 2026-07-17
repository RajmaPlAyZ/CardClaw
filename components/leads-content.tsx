"use client"

import * as React from "react"
import { useQuery } from "convex/react"
import { api } from "@/convex/_generated/api"
import { DataTable } from "@/components/data-table"
import { Badge }  from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select"
import {
  FlameIcon, ThermometerIcon, SnowflakeIcon,
  ScanLineIcon, PenLineIcon, PackageIcon,
  CalendarIcon, XIcon, FilterIcon,
} from "lucide-react"

// ── Types ─────────────────────────────────────────────────────────────────────
type StatusFilter = "All" | "Hot" | "Warm" | "Cold"
type SourceFilter = "All" | "OCR" | "Manual"

const STATUS_CONFIG = {
  Hot:  { icon: <FlameIcon       className="size-3.5" />, cls: "border-red-500/40   bg-red-500/10   text-red-400"   },
  Warm: { icon: <ThermometerIcon className="size-3.5" />, cls: "border-amber-500/40 bg-amber-500/10 text-amber-400" },
  Cold: { icon: <SnowflakeIcon   className="size-3.5" />, cls: "border-blue-500/40  bg-blue-500/10  text-blue-400"  },
} as const

// ── Filter pill ───────────────────────────────────────────────────────────────
function FilterPill({
  active, onClick, children, activeClass = "bg-primary/10 text-primary border-primary/30 ring-1 ring-primary/20",
}: {
  active: boolean
  onClick: () => void
  children: React.ReactNode
  activeClass?: string
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-all ${
        active
          ? activeClass
          : "border-border text-muted-foreground hover:border-muted-foreground/50 hover:text-foreground"
      }`}
    >
      {children}
    </button>
  )
}

// ── Date range helpers ────────────────────────────────────────────────────────
type DateRange = "all" | "today" | "week" | "month" | "quarter"

const DATE_LABELS: Record<DateRange, string> = {
  all:     "All time",
  today:   "Today",
  week:    "Last 7 days",
  month:   "Last 30 days",
  quarter: "Last 90 days",
}

function getDateCutoff(range: DateRange): number {
  const now = Date.now()
  if (range === "today")   return new Date(new Date().setHours(0, 0, 0, 0)).getTime()
  if (range === "week")    return now - 7  * 86400000
  if (range === "month")   return now - 30 * 86400000
  if (range === "quarter") return now - 90 * 86400000
  return 0 // "all"
}

// ── Component ─────────────────────────────────────────────────────────────────
export function LeadsContent() {
  const leads   = useQuery(api.leads.list)
  const loading = leads === undefined

  // ── Filter state ────────────────────────────────────────────────────────────
  const [statusFilter,  setStatusFilter]  = React.useState<StatusFilter>("All")
  const [sourceFilter,  setSourceFilter]  = React.useState<SourceFilter>("All")
  const [productFilter, setProductFilter] = React.useState<string>("all")
  const [dateRange,     setDateRange]     = React.useState<DateRange>("all")

  // Derive unique product list from data
  const productOptions = React.useMemo(() => {
    if (!leads) return []
    const seen = new Set<string>()
    const opts: string[] = []
    for (const l of leads) {
      if (l.productInterest && !seen.has(l.productInterest)) {
        seen.add(l.productInterest)
        opts.push(l.productInterest)
      }
    }
    return opts.sort()
  }, [leads])

  // ── Apply filters ───────────────────────────────────────────────────────────
  const filtered = React.useMemo(() => {
    if (!leads) return []
    const cutoff = getDateCutoff(dateRange)
    return leads.filter((l) => {
      if (statusFilter !== "All" && l.status !== statusFilter) return false
      if (sourceFilter === "OCR"    && !l.scanned) return false
      if (sourceFilter === "Manual" &&  l.scanned) return false
      if (productFilter !== "all" && l.productInterest !== productFilter) return false
      if (cutoff > 0 && l._creationTime < cutoff) return false
      return true
    })
  }, [leads, statusFilter, sourceFilter, productFilter, dateRange])

  const isFiltered =
    statusFilter !== "All" || sourceFilter !== "All" ||
    productFilter !== "all" || dateRange !== "all"

  function clearAll() {
    setStatusFilter("All")
    setSourceFilter("All")
    setProductFilter("all")
    setDateRange("all")
  }

  // ── Stat counters (always from full list, not filtered) ─────────────────────
  const total   = leads?.length ?? 0
  const hot     = leads?.filter((l) => l.status === "Hot").length  ?? 0
  const warm    = leads?.filter((l) => l.status === "Warm").length ?? 0
  const cold    = leads?.filter((l) => l.status === "Cold").length ?? 0
  const scanned = leads?.filter((l) => l.scanned).length           ?? 0

  return (
    <div className="flex flex-col gap-4">

      {/* ── KPI strip ────────────────────────────────────────────────────── */}
      {!loading && (
        <div className="flex flex-wrap gap-5 px-4 lg:px-6 text-sm text-muted-foreground">
          <span><strong className="text-foreground text-base">{total}</strong> total</span>
          <span><strong className="text-red-400   text-base">{hot}</strong>  hot</span>
          <span><strong className="text-amber-400 text-base">{warm}</strong> warm</span>
          <span><strong className="text-blue-400  text-base">{cold}</strong> cold</span>
          <span><strong className="text-foreground text-base">{scanned}</strong> OCR scanned</span>
          {isFiltered && (
            <>
              <Separator orientation="vertical" className="h-5" />
              <span className="text-primary font-medium">{filtered.length} shown</span>
            </>
          )}
        </div>
      )}

      {/* ── Filter bar ───────────────────────────────────────────────────── */}
      <div className="flex flex-col gap-3 px-4 lg:px-6">
        <div className="flex items-center gap-2 flex-wrap">
          <FilterIcon className="size-3.5 text-muted-foreground shrink-0" />
          <span className="text-xs font-medium text-muted-foreground mr-1">Filters</span>

          {/* ── Status ─────────────────────────────────────────────────────── */}
          <div className="flex items-center gap-1.5">
            <FilterPill
              active={statusFilter === "All"}
              onClick={() => setStatusFilter("All")}
            >
              All status
            </FilterPill>
            {(["Hot", "Warm", "Cold"] as const).map((s) => (
              <FilterPill
                key={s}
                active={statusFilter === s}
                onClick={() => setStatusFilter(statusFilter === s ? "All" : s)}
                activeClass={`${STATUS_CONFIG[s].cls} ring-1`}
              >
                {STATUS_CONFIG[s].icon}{s}
                {leads && (
                  <span className="opacity-60">
                    {leads.filter((l) => l.status === s).length}
                  </span>
                )}
              </FilterPill>
            ))}
          </div>

          <Separator orientation="vertical" className="h-5 mx-1" />

          {/* ── Source ─────────────────────────────────────────────────────── */}
          <div className="flex items-center gap-1.5">
            <FilterPill
              active={sourceFilter === "All"}
              onClick={() => setSourceFilter("All")}
            >
              All sources
            </FilterPill>
            <FilterPill
              active={sourceFilter === "OCR"}
              onClick={() => setSourceFilter(sourceFilter === "OCR" ? "All" : "OCR")}
            >
              <ScanLineIcon className="size-3.5" />OCR
              {leads && <span className="opacity-60">{leads.filter((l) => l.scanned).length}</span>}
            </FilterPill>
            <FilterPill
              active={sourceFilter === "Manual"}
              onClick={() => setSourceFilter(sourceFilter === "Manual" ? "All" : "Manual")}
            >
              <PenLineIcon className="size-3.5" />Manual
              {leads && <span className="opacity-60">{leads.filter((l) => !l.scanned).length}</span>}
            </FilterPill>
          </div>

          <Separator orientation="vertical" className="h-5 mx-1" />

          {/* ── Product ────────────────────────────────────────────────────── */}
          <Select value={productFilter} onValueChange={(v) => v && setProductFilter(v)}>
            <SelectTrigger className="h-8 w-44 text-xs border-border data-[state=open]:border-primary">
              <PackageIcon className="size-3.5 text-muted-foreground mr-1" />
              <SelectValue placeholder="All products" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All products</SelectItem>
              {productOptions.map((p) => (
                <SelectItem key={p} value={p}>{p}</SelectItem>
              ))}
            </SelectContent>
          </Select>

          {/* ── Date range ─────────────────────────────────────────────────── */}
          <Select value={dateRange} onValueChange={(v) => v && setDateRange(v as DateRange)}>
            <SelectTrigger className="h-8 w-36 text-xs border-border data-[state=open]:border-primary">
              <CalendarIcon className="size-3.5 text-muted-foreground mr-1" />
              <SelectValue placeholder="All time" />
            </SelectTrigger>
            <SelectContent>
              {(Object.entries(DATE_LABELS) as [DateRange, string][]).map(([val, label]) => (
                <SelectItem key={val} value={val}>{label}</SelectItem>
              ))}
            </SelectContent>
          </Select>

          {/* ── Clear all ──────────────────────────────────────────────────── */}
          {isFiltered && (
            <Button
              variant="ghost"
              size="sm"
              onClick={clearAll}
              className="h-8 gap-1.5 text-xs text-muted-foreground hover:text-foreground"
            >
              <XIcon className="size-3.5" />Clear filters
            </Button>
          )}
        </div>

        {/* Active filter badges */}
        {isFiltered && (
          <div className="flex flex-wrap gap-1.5">
            {statusFilter !== "All" && (
              <Badge variant="secondary" className="gap-1.5 text-xs font-normal pr-1.5">
                {STATUS_CONFIG[statusFilter].icon}{statusFilter}
                <button onClick={() => setStatusFilter("All")} className="ml-0.5 rounded hover:text-foreground">
                  <XIcon className="size-3" />
                </button>
              </Badge>
            )}
            {sourceFilter !== "All" && (
              <Badge variant="secondary" className="gap-1.5 text-xs font-normal pr-1.5">
                {sourceFilter === "OCR" ? <ScanLineIcon className="size-3" /> : <PenLineIcon className="size-3" />}
                {sourceFilter}
                <button onClick={() => setSourceFilter("All")} className="ml-0.5 rounded hover:text-foreground">
                  <XIcon className="size-3" />
                </button>
              </Badge>
            )}
            {productFilter !== "all" && (
              <Badge variant="secondary" className="gap-1.5 text-xs font-normal pr-1.5">
                <PackageIcon className="size-3" />{productFilter}
                <button onClick={() => setProductFilter("all")} className="ml-0.5 rounded hover:text-foreground">
                  <XIcon className="size-3" />
                </button>
              </Badge>
            )}
            {dateRange !== "all" && (
              <Badge variant="secondary" className="gap-1.5 text-xs font-normal pr-1.5">
                <CalendarIcon className="size-3" />{DATE_LABELS[dateRange]}
                <button onClick={() => setDateRange("all")} className="ml-0.5 rounded hover:text-foreground">
                  <XIcon className="size-3" />
                </button>
              </Badge>
            )}
          </div>
        )}
      </div>

      {/* ── Table ────────────────────────────────────────────────────────── */}
      <DataTable data={filtered} loading={loading} />
    </div>
  )
}
