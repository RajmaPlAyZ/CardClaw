"use client"

import { useQuery } from "convex/react"
import { api }      from "@/convex/_generated/api"
import { ExportPanel } from "@/components/export-panel"
import { Skeleton }    from "@/components/ui/skeleton"

export function ExportContent() {
  const leads = useQuery(api.leads.list)
  if (leads === undefined) {
    return (
      <div className="flex flex-col gap-3">
        {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-14 w-full rounded-lg" />)}
      </div>
    )
  }
  return <ExportPanel data={leads} />
}
