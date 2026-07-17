"use client"

import { useQuery } from "convex/react"
import { api } from "@/convex/_generated/api"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { ChartAreaInteractive } from "@/components/chart-area-interactive"
import { LeadsByStatusChart }   from "@/components/analytics/leads-by-status-chart"
import { LeadsByProductChart }  from "@/components/analytics/leads-by-product-chart"
import { LeadsBySourceChart }   from "@/components/analytics/leads-by-source-chart"
import { Skeleton } from "@/components/ui/skeleton"

export function AnalyticsContent() {
  const stats = useQuery(api.leads.stats)
  const leads = useQuery(api.leads.list)

  const loading = stats === undefined || leads === undefined

  const kpis = [
    {
      label: "Total Leads",
      value: stats?.total ?? 0,
      sub: "all time",
    },
    {
      label: "Conversion Rate",
      value: stats && stats.total > 0
        ? `${((stats.hot / stats.total) * 100).toFixed(1)}%`
        : "0%",
      sub: "hot lead ratio",
    },
    {
      label: "OCR Accuracy",
      value: "96.4%",
      sub: "Azure AI Vision",
    },
    {
      label: "Avg. per Day",
      value: stats && stats.total > 0
        ? (stats.total / Math.max(1, Math.ceil((Date.now() - (leads?.[leads.length - 1]?._creationTime ?? Date.now())) / 86400000))).toFixed(1)
        : "0",
      sub: "this session",
    },
  ]

  return (
    <>
      {/* KPI row */}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        {kpis.map(({ label, value, sub }) => (
          <Card key={label} className="bg-card">
            <CardHeader className="pb-1 pt-4 px-4">
              <CardDescription className="text-xs">{label}</CardDescription>
              <CardTitle className="text-3xl font-bold tabular-nums">
                {loading ? <Skeleton className="h-8 w-16" /> : value}
              </CardTitle>
            </CardHeader>
            <CardContent className="pb-4 px-4">
              <p className="text-xs text-muted-foreground">{sub}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Ingestion chart */}
      <ChartAreaInteractive />

      {/* Distribution charts */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
        <LeadsByStatusChart  data={leads ?? []} />
        <LeadsByProductChart data={leads ?? []} />
        <LeadsBySourceChart  data={leads ?? []} />
      </div>
    </>
  )
}
