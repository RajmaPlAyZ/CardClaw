"use client"

import * as React from "react"
import {
  flexRender, getCoreRowModel, getFacetedRowModel, getFacetedUniqueValues,
  getFilteredRowModel, getPaginationRowModel, getSortedRowModel, useReactTable,
  type ColumnDef, type ColumnFiltersState, type SortingState, type VisibilityState,
} from "@tanstack/react-table"
import { useMutation } from "convex/react"
import { api } from "@/convex/_generated/api"
import { type Id } from "@/convex/_generated/dataModel"
import { toast } from "sonner"

import { Badge }    from "@/components/ui/badge"
import { Button }   from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input }    from "@/components/ui/input"
import { Label }    from "@/components/ui/label"
import { Skeleton } from "@/components/ui/skeleton"
import {
  DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent,
  DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select"
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table"
import {
  Columns3Icon, ChevronDownIcon, ChevronsLeftIcon, ChevronLeftIcon,
  ChevronRightIcon, ChevronsRightIcon, DownloadIcon, EllipsisVerticalIcon,
  FlameIcon, ThermometerIcon, SnowflakeIcon, ScanLineIcon,
  ArrowUpIcon, ArrowDownIcon, ArrowUpDownIcon, Trash2Icon, PencilIcon,
  CopyIcon, PhoneIcon, MailIcon,
} from "lucide-react"
import { LeadEditSheet } from "@/components/lead-edit-sheet"

// ── Types ─────────────────────────────────────────────────────────────────────
export interface ConvexLead {
  _id:             Id<"leads">
  _creationTime:   number
  userId:          string
  name:            string
  company:         string
  designation:     string
  email:           string
  phone:           string
  website:         string
  addressLine1?:   string
  addressLine2?:   string
  city?:           string
  state?:          string
  postalCode?:     string
  country?:        string
  productInterest: string
  status:          "Hot" | "Warm" | "Cold"
  notes?:          string
  scanned:         boolean
}

// ── Helpers ───────────────────────────────────────────────────────────────────
function StatusBadge({ status }: { status: ConvexLead["status"] }) {
  if (status === "Hot")
    return <Badge variant="outline" className="gap-1 border-red-500/40 text-red-400"><FlameIcon className="size-3" />Hot</Badge>
  if (status === "Warm")
    return <Badge variant="outline" className="gap-1 border-amber-500/40 text-amber-400"><ThermometerIcon className="size-3" />Warm</Badge>
  return <Badge variant="outline" className="gap-1 border-blue-500/40 text-blue-400"><SnowflakeIcon className="size-3" />Cold</Badge>
}

function SortBtn({ label, column }: { label: string; column: { getIsSorted: () => false | "asc" | "desc"; toggleSorting: (d: boolean) => void } }) {
  const dir = column.getIsSorted()
  return (
    <button
      className="flex items-center gap-1 font-medium hover:text-foreground transition-colors"
      onClick={() => column.toggleSorting(dir === "asc")}
    >
      {label}
      {dir === "asc"  ? <ArrowUpIcon   className="size-3" /> :
       dir === "desc" ? <ArrowDownIcon  className="size-3" /> :
                        <ArrowUpDownIcon className="size-3 opacity-30" />}
    </button>
  )
}

function buildCSV(leads: ConvexLead[]): string {
  const cols = ["Name","Company","Designation","Email","Phone","Website","Product","Status","Source","Date"]
  const rows = leads.map((l) => [
    l.name, l.company, l.designation, l.email, l.phone, l.website,
    l.productInterest, l.status, l.scanned ? "OCR Scan" : "Manual",
    new Date(l._creationTime).toLocaleDateString("en-GB"),
  ].map((v) => {
    const s = String(v ?? "")
    return /[,"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }).join(","))
  return [cols.join(","), ...rows].join("\n")
}

function triggerDownload(content: string, filename: string) {
  const url = URL.createObjectURL(new Blob([content], { type: "text/csv;charset=utf-8;" }))
  const a   = Object.assign(document.createElement("a"), { href: url, download: filename })
  document.body.appendChild(a); a.click()
  document.body.removeChild(a); URL.revokeObjectURL(url)
}

async function copyText(text: string, label: string) {
  try {
    await navigator.clipboard.writeText(text)
    toast.success(`${label} copied`, { description: text })
  } catch {
    toast.error(`Failed to copy ${label}`)
  }
}

// ── Component ─────────────────────────────────────────────────────────────────
export function DataTable({ data, loading = false }: { data: ConvexLead[]; loading?: boolean }) {
  const deleteLead = useMutation(api.leads.remove)

  const [rowSelection,     setRowSelection]     = React.useState({})
  const [columnVisibility, setColumnVisibility] = React.useState<VisibilityState>({})
  const [columnFilters,    setColumnFilters]    = React.useState<ColumnFiltersState>([])
  const [sorting,          setSorting]          = React.useState<SortingState>([])
  const [globalFilter,     setGlobalFilter]     = React.useState("")
  const [pagination,       setPagination]       = React.useState({ pageIndex: 0, pageSize: 10 })
  const [editLead,         setEditLead]         = React.useState<ConvexLead | null>(null)
  const [editOpen,         setEditOpen]         = React.useState(false)

  function openEdit(lead: ConvexLead) { setEditLead(lead); setEditOpen(true) }
  function closeEdit() { setEditOpen(false); setTimeout(() => setEditLead(null), 300) }

  async function handleDelete(lead: ConvexLead) {
    try {
      await deleteLead({ id: lead._id })
      toast.success(`${lead.name} deleted`, { description: lead.company })
    } catch {
      toast.error("Failed to delete lead")
    }
  }

  async function handleBulkDelete(rows: ConvexLead[]) {
    try {
      await Promise.all(rows.map((r) => deleteLead({ id: r._id })))
      toast.success(`${rows.length} lead${rows.length > 1 ? "s" : ""} deleted`)
      setRowSelection({})
    } catch {
      toast.error("Failed to delete selected leads")
    }
  }

  const columns: ColumnDef<ConvexLead>[] = [
    {
      id: "select",
      header: ({ table }) => (
        <div className="flex items-center justify-center">
          <Checkbox
            checked={table.getIsAllPageRowsSelected()}
            indeterminate={table.getIsSomePageRowsSelected() && !table.getIsAllPageRowsSelected()}
            onCheckedChange={(v) => table.toggleAllPageRowsSelected(!!v)}
            aria-label="Select all"
          />
        </div>
      ),
      cell: ({ row }) => (
        <div className="flex items-center justify-center">
          <Checkbox checked={row.getIsSelected()} onCheckedChange={(v) => row.toggleSelected(!!v)} aria-label="Select row" />
        </div>
      ),
      enableSorting: false,
      enableHiding: false,
    },
    {
      accessorKey: "name",
      header: ({ column }) => <SortBtn label="Name" column={column} />,
      cell: ({ row }) => (
        <button
          className="font-medium text-left hover:text-primary transition-colors"
          onClick={() => openEdit(row.original)}
        >
          {row.original.name}
        </button>
      ),
      enableHiding: false,
    },
    {
      accessorKey: "company",
      header: ({ column }) => <SortBtn label="Company" column={column} />,
      cell: ({ row }) => <span className="text-muted-foreground">{row.original.company}</span>,
    },
    {
      accessorKey: "designation",
      header: "Designation",
      cell: ({ row }) => <span className="text-muted-foreground">{row.original.designation}</span>,
    },
    {
      accessorKey: "email",
      header: "Email",
      cell: ({ row }) => (
        <a href={`mailto:${row.original.email}`} className="text-primary hover:underline" onClick={(e) => e.stopPropagation()}>
          {row.original.email}
        </a>
      ),
    },
    {
      accessorKey: "phone",
      header: "Phone",
      cell: ({ row }) => (
        <a href={`tel:${row.original.phone}`} className="text-muted-foreground tabular-nums hover:text-foreground transition-colors" onClick={(e) => e.stopPropagation()}>
          {row.original.phone}
        </a>
      ),
    },
    {
      accessorKey: "productInterest",
      header: ({ column }) => <SortBtn label="Product" column={column} />,
      cell: ({ row }) => <Badge variant="secondary" className="font-normal">{row.original.productInterest || "—"}</Badge>,
    },
    {
      accessorKey: "status",
      header: ({ column }) => <SortBtn label="Status" column={column} />,
      cell: ({ row }) => <StatusBadge status={row.original.status} />,
    },
    {
      accessorKey: "scanned",
      header: "Source",
      cell: ({ row }) => row.original.scanned
        ? <Badge variant="outline" className="gap-1 text-xs text-muted-foreground"><ScanLineIcon className="size-3" />OCR</Badge>
        : <Badge variant="outline" className="text-xs text-muted-foreground">Manual</Badge>,
    },
    {
      id: "date",
      accessorFn: (row) => row._creationTime,
      header: ({ column }) => <SortBtn label="Date" column={column} />,
      cell: ({ row }) => (
        <span className="text-xs text-muted-foreground tabular-nums">
          {new Date(row.original._creationTime).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })}
        </span>
      ),
    },
    {
      id: "actions",
      enableHiding: false,
      cell: ({ row }) => {
        const lead = row.original
        return (
          <DropdownMenu>
            <DropdownMenuTrigger render={<Button variant="ghost" className="flex size-8 text-muted-foreground data-open:bg-muted" size="icon" />}>
              <EllipsisVerticalIcon />
              <span className="sr-only">Row actions</span>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48">
              {/* Edit */}
              <DropdownMenuItem onClick={() => openEdit(lead)} className="gap-2">
                <PencilIcon className="size-4" />Edit Lead
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              {/* Copy email */}
              <DropdownMenuItem onClick={() => copyText(lead.email, "Email")} className="gap-2">
                <MailIcon className="size-4" />Copy Email
              </DropdownMenuItem>
              {/* Copy phone */}
              <DropdownMenuItem onClick={() => copyText(lead.phone, "Phone")} className="gap-2">
                <PhoneIcon className="size-4" />Copy Phone
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              {/* Export row */}
              <DropdownMenuItem
                onClick={() => {
                  triggerDownload(buildCSV([lead]), `lead-${lead.name.replace(/\s+/g, "-")}.csv`)
                  toast.success("Row exported", { description: `${lead.name} · ${lead.company}` })
                }}
                className="gap-2"
              >
                <DownloadIcon className="size-4" />Export Row
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              {/* Delete */}
              <DropdownMenuItem variant="destructive" onClick={() => handleDelete(lead)} className="gap-2">
                <Trash2Icon className="size-4" />Delete
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )
      },
    },
  ]

  const table = useReactTable({
    data,
    columns,
    state: { sorting, columnVisibility, rowSelection, columnFilters, pagination, globalFilter },
    getRowId: (row) => row._id,
    enableRowSelection: true,
    onRowSelectionChange:     setRowSelection,
    onSortingChange:          setSorting,
    onColumnFiltersChange:    setColumnFilters,
    onColumnVisibilityChange: setColumnVisibility,
    onPaginationChange:       setPagination,
    onGlobalFilterChange:     setGlobalFilter,
    globalFilterFn: "includesString",
    getCoreRowModel:        getCoreRowModel(),
    getFilteredRowModel:    getFilteredRowModel(),
    getPaginationRowModel:  getPaginationRowModel(),
    getSortedRowModel:      getSortedRowModel(),
    getFacetedRowModel:     getFacetedRowModel(),
    getFacetedUniqueValues: getFacetedUniqueValues(),
  })

  const selectedRows  = table.getFilteredSelectedRowModel().rows.map((r) => r.original)
  const filteredRows  = table.getFilteredRowModel().rows.map((r) => r.original)
  const selectedCount = selectedRows.length

  // Keyboard pagination
  React.useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.target as HTMLElement).tagName.match(/INPUT|TEXTAREA|SELECT/)) return
      if (e.key === "ArrowRight" && table.getCanNextPage())     { e.preventDefault(); table.nextPage() }
      if (e.key === "ArrowLeft"  && table.getCanPreviousPage()) { e.preventDefault(); table.previousPage() }
      if (e.key === "Home")  { e.preventDefault(); table.setPageIndex(0) }
      if (e.key === "End")   { e.preventDefault(); table.setPageIndex(table.getPageCount() - 1) }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [table])

  if (loading) {
    return (
      <div className="flex flex-col gap-3 px-4 lg:px-6">
        {Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-10 w-full rounded-lg" />)}
      </div>
    )
  }

  return (
    <>
      <LeadEditSheet lead={editLead} open={editOpen} onClose={closeEdit} />

      <div className="flex w-full flex-col gap-4 px-4 lg:px-6">

        {/* ── Toolbar ──────────────────────────────────────────────────────── */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2 flex-wrap">
            <Input
              placeholder="Search leads…"
              value={globalFilter}
              onChange={(e) => { setGlobalFilter(e.target.value); table.setPageIndex(0) }}
              className="h-8 w-52"
            />
            {selectedCount > 0 && (
              <>
                <span className="text-sm text-muted-foreground">{selectedCount} selected</span>
                <Button variant="destructive" size="sm" className="h-8 gap-1.5"
                  onClick={() => handleBulkDelete(selectedRows)}>
                  <Trash2Icon className="size-3.5" />Delete {selectedCount}
                </Button>
                <Button variant="outline" size="sm" className="h-8 gap-1.5"
                  onClick={() => {
                    triggerDownload(buildCSV(selectedRows), `cardclaw-selected-${Date.now()}.csv`)
                    toast.success(`Exported ${selectedCount} lead${selectedCount > 1 ? "s" : ""}`)
                  }}>
                  <DownloadIcon className="size-3.5" />Export {selectedCount}
                </Button>
              </>
            )}
          </div>

          <div className="flex items-center gap-2">
            {/* Columns */}
            <DropdownMenu>
              <DropdownMenuTrigger render={<Button variant="outline" size="sm" />}>
                <Columns3Icon data-icon="inline-start" />Columns<ChevronDownIcon data-icon="inline-end" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-44">
                {table.getAllColumns().filter((c) => c.getCanHide()).map((c) => (
                  <DropdownMenuCheckboxItem key={c.id} className="capitalize"
                    checked={c.getIsVisible()} onCheckedChange={(v) => c.toggleVisibility(!!v)}>
                    {c.id === "productInterest" ? "Product" : c.id === "scanned" ? "Source" : c.id}
                  </DropdownMenuCheckboxItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>

            {/* Export */}
            <DropdownMenu>
              <DropdownMenuTrigger render={<Button variant="outline" size="sm" />}>
                <DownloadIcon data-icon="inline-start" />Export CSV<ChevronDownIcon data-icon="inline-end" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-52">
                <DropdownMenuItem onClick={() => {
                  triggerDownload(buildCSV(filteredRows), `cardclaw-filtered-${Date.now()}.csv`)
                  toast.success(`Exported ${filteredRows.length} lead${filteredRows.length !== 1 ? "s" : ""}`)
                }}>
                  Export filtered ({filteredRows.length})
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => {
                  triggerDownload(buildCSV(data), `cardclaw-all-${Date.now()}.csv`)
                  toast.success(`Exported all ${data.length} leads`)
                }}>
                  Export all ({data.length})
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>

        {/* ── Table ────────────────────────────────────────────────────────── */}
        <div className="overflow-hidden rounded-lg border">
          <Table>
            <TableHeader className="sticky top-0 z-10 bg-muted">
              {table.getHeaderGroups().map((hg) => (
                <TableRow key={hg.id}>
                  {hg.headers.map((h) => (
                    <TableHead key={h.id} colSpan={h.colSpan}>
                      {h.isPlaceholder ? null : flexRender(h.column.columnDef.header, h.getContext())}
                    </TableHead>
                  ))}
                </TableRow>
              ))}
            </TableHeader>
            <TableBody>
              {table.getRowModel().rows.length ? (
                table.getRowModel().rows.map((row) => (
                  <TableRow
                    key={row.id}
                    data-state={row.getIsSelected() ? "selected" : undefined}
                    className="cursor-default"
                  >
                    {row.getVisibleCells().map((cell) => (
                      <TableCell key={cell.id}>
                        {flexRender(cell.column.columnDef.cell, cell.getContext())}
                      </TableCell>
                    ))}
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell colSpan={columns.length} className="h-24 text-center text-muted-foreground">
                    {globalFilter ? `No leads matching "${globalFilter}"` : "No leads yet — use the Intake Portal to capture your first lead."}
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>

        {/* ── Pagination ───────────────────────────────────────────────────── */}
        <div className="flex items-center justify-between gap-4">
          <div className="hidden text-sm text-muted-foreground lg:block">
            {selectedCount > 0
              ? `${selectedCount} of ${filteredRows.length} selected`
              : `${filteredRows.length} lead${filteredRows.length !== 1 ? "s" : ""}`}
          </div>

          <div className="flex flex-1 items-center justify-end gap-4 lg:flex-none">
            {/* Rows per page */}
            <div className="flex items-center gap-2">
              <Label htmlFor="rows-per-page" className="text-sm font-medium whitespace-nowrap hidden sm:block">
                Rows per page
              </Label>
              <Select
                value={`${table.getState().pagination.pageSize}`}
                onValueChange={(v) => { if (v) { table.setPageSize(Number(v)); table.setPageIndex(0) } }}
                items={[10, 20, 50, 100].map((n) => ({ label: `${n}`, value: `${n}` }))}
              >
                <SelectTrigger size="sm" className="w-20" id="rows-per-page">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent side="top">
                  <SelectGroup>
                    {[10, 20, 50, 100].map((n) => <SelectItem key={n} value={`${n}`}>{n}</SelectItem>)}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </div>

            {/* Page indicator */}
            <span className="text-sm font-medium tabular-nums whitespace-nowrap">
              Page {table.getState().pagination.pageIndex + 1} / {Math.max(table.getPageCount(), 1)}
            </span>

            {/* Navigation */}
            <div className="flex items-center gap-1">
              <Button variant="outline" size="icon" className="hidden size-8 lg:flex"
                onClick={() => table.setPageIndex(0)} disabled={!table.getCanPreviousPage()} title="First page (Home)">
                <ChevronsLeftIcon className="size-4" /><span className="sr-only">First</span>
              </Button>
              <Button variant="outline" size="icon" className="size-8"
                onClick={() => table.previousPage()} disabled={!table.getCanPreviousPage()} title="Previous (←)">
                <ChevronLeftIcon className="size-4" /><span className="sr-only">Prev</span>
              </Button>
              <Button variant="outline" size="icon" className="size-8"
                onClick={() => table.nextPage()} disabled={!table.getCanNextPage()} title="Next (→)">
                <ChevronRightIcon className="size-4" /><span className="sr-only">Next</span>
              </Button>
              <Button variant="outline" size="icon" className="hidden size-8 lg:flex"
                onClick={() => table.setPageIndex(table.getPageCount() - 1)} disabled={!table.getCanNextPage()} title="Last page (End)">
                <ChevronsRightIcon className="size-4" /><span className="sr-only">Last</span>
              </Button>
            </div>
          </div>
        </div>
      </div>
    </>
  )
}
