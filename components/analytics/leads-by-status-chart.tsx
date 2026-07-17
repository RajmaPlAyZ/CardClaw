"use client"

import { Cell, Pie, PieChart, Tooltip } from "recharts"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { ChartContainer, type ChartConfig } from "@/components/ui/chart"

interface Lead { status: string }

const COLORS: Record<string, string> = {
  Hot:  "oklch(0.65 0.22 25)",
  Warm: "oklch(0.75 0.18 60)",
  Cold: "oklch(0.55 0.12 240)",
}
const chartConfig = {
  Hot:  { label: "Hot",  color: COLORS.Hot  },
  Warm: { label: "Warm", color: COLORS.Warm },
  Cold: { label: "Cold", color: COLORS.Cold },
} satisfies ChartConfig

export function LeadsByStatusChart({ data }: { data: Lead[] }) {
  const counts = data.reduce<Record<string, number>>((acc, l) => {
    acc[l.status] = (acc[l.status] ?? 0) + 1
    return acc
  }, {})
  const chartData = Object.entries(counts).map(([name, value]) => ({ name, value }))

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Leads by Status</CardTitle>
        <CardDescription>Hot / Warm / Cold distribution</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col items-center gap-4 pb-4">
        <ChartContainer config={chartConfig} className="h-[200px] w-full">
          <PieChart>
            <Pie data={chartData} cx="50%" cy="50%" innerRadius={55} outerRadius={85} paddingAngle={3} dataKey="value">
              {chartData.map((entry) => <Cell key={entry.name} fill={COLORS[entry.name] ?? "var(--muted)"} />)}
            </Pie>
            <Tooltip contentStyle={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: 8 }} itemStyle={{ color: "var(--muted-foreground)" }} />
          </PieChart>
        </ChartContainer>
        <div className="flex gap-4 text-sm">
          {chartData.map((entry) => (
            <div key={entry.name} className="flex items-center gap-1.5">
              <span className="size-2.5 rounded-full shrink-0" style={{ background: COLORS[entry.name] }} />
              <span className="text-muted-foreground">{entry.name}</span>
              <span className="font-semibold">{entry.value}</span>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  )
}
