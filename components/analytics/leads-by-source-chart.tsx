"use client"

import { Cell, Pie, PieChart, Tooltip } from "recharts"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { ChartContainer, type ChartConfig } from "@/components/ui/chart"
import { ScanLineIcon, PenLineIcon } from "lucide-react"

interface Lead { scanned: boolean }

const chartConfig = {
  OCR:    { label: "OCR Scan", color: "var(--primary)"  },
  Manual: { label: "Manual",   color: "oklch(0.4 0 0)"  },
} satisfies ChartConfig

export function LeadsBySourceChart({ data }: { data: Lead[] }) {
  const scanned = data.filter((l) => l.scanned).length
  const manual  = data.length - scanned
  const total   = data.length || 1

  const chartData = [
    { name: "OCR",    value: scanned },
    { name: "Manual", value: manual  },
  ]
  const colors = [chartConfig.OCR.color, chartConfig.Manual.color]

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Leads by Source</CardTitle>
        <CardDescription>OCR scan vs manual entry</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col items-center gap-4 pb-4">
        <ChartContainer config={chartConfig} className="h-[200px] w-full">
          <PieChart>
            <Pie data={chartData} cx="50%" cy="50%" innerRadius={55} outerRadius={85} paddingAngle={4} dataKey="value" startAngle={90} endAngle={-270}>
              {chartData.map((entry, i) => <Cell key={entry.name} fill={colors[i]} />)}
            </Pie>
            <Tooltip contentStyle={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: 8 }} itemStyle={{ color: "var(--muted-foreground)" }} />
          </PieChart>
        </ChartContainer>
        <div className="flex gap-6 text-sm">
          <div className="flex items-center gap-2">
            <ScanLineIcon className="size-4 text-primary" />
            <span className="text-muted-foreground">OCR</span>
            <span className="font-semibold">{scanned}</span>
            <span className="text-muted-foreground text-xs">({Math.round(scanned / total * 100)}%)</span>
          </div>
          <div className="flex items-center gap-2">
            <PenLineIcon className="size-4 text-muted-foreground" />
            <span className="text-muted-foreground">Manual</span>
            <span className="font-semibold">{manual}</span>
            <span className="text-muted-foreground text-xs">({Math.round(manual / total * 100)}%)</span>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
