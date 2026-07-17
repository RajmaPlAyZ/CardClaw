"use client"

import { Bar, BarChart, CartesianGrid, XAxis, YAxis, Tooltip } from "recharts"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { ChartContainer, type ChartConfig } from "@/components/ui/chart"

interface Lead { productInterest: string }

const chartConfig = {
  count: { label: "Leads", color: "var(--primary)" },
} satisfies ChartConfig

export function LeadsByProductChart({ data }: { data: Lead[] }) {
  const counts = data.reduce<Record<string, number>>((acc, l) => {
    const key = l.productInterest || "Unknown"
    acc[key] = (acc[key] ?? 0) + 1
    return acc
  }, {})

  const chartData = Object.entries(counts)
    .sort((a, b) => b[1] - a[1])
    .map(([name, count]) => ({
      name: name.length > 14 ? name.slice(0, 13) + "…" : name,
      count,
    }))

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Leads by Product</CardTitle>
        <CardDescription>Interest per product line</CardDescription>
      </CardHeader>
      <CardContent className="pb-4">
        <ChartContainer config={chartConfig} className="h-[240px] w-full">
          <BarChart data={chartData} layout="vertical" margin={{ left: 4, right: 16 }}>
            <CartesianGrid horizontal={false} strokeDasharray="3 3" stroke="var(--border)" />
            <XAxis type="number" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} />
            <YAxis type="category" dataKey="name" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} width={90} />
            <Tooltip contentStyle={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: 8 }} cursor={{ fill: "var(--muted)/30" }} />
            <Bar dataKey="count" fill="var(--color-count)" radius={[0, 4, 4, 0]} />
          </BarChart>
        </ChartContainer>
      </CardContent>
    </Card>
  )
}
