"use client"

import { useQuery } from "convex/react"
import { api } from "@/convex/_generated/api"
import { SectionCards } from "@/components/section-cards"
import { ChartAreaInteractive } from "@/components/chart-area-interactive"
import { DataTable } from "@/components/data-table"

export function DashboardContent() {
  const leads = useQuery(api.leads.list)

  return (
    <>
      <SectionCards />
      <div className="px-4 lg:px-6">
        <ChartAreaInteractive />
      </div>
      <DataTable data={leads ?? []} loading={leads === undefined} />
    </>
  )
}
