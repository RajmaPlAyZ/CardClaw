"use client"

import * as React from "react"
import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from "recharts"
import { useQuery } from "convex/react"
import { api } from "@/convex/_generated/api"

import { useIsMobile } from "@/hooks/use-mobile"
import {
  Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle,
} from "@/components/ui/card"
import {
  ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig,
} from "@/components/ui/chart"
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { Skeleton } from "@/components/ui/skeleton"
import { TrendingUpIcon } from "lucide-react"

const chartConfig = {
  hot:  { label: "Hot",  color: "oklch(0.65 0.22 25)"  },
  warm: { label: "Warm", color: "oklch(0.75 0.18 60)"  },
  cold: { label: "Cold", color: "oklch(0.55 0.12 240)" },
} satisfies ChartConfig

export function ChartAreaInteractive() {
  const isMobile = useIsMobile()
  const [timeRange, setTimeRange] = React.useState("90d")
  const rawData = useQuery(api.leads.dailyCounts)

  React.useEffect(() => {
    if (isMobile) setTimeRange("7d")
  }, [isMobile])

  const days = timeRange === "30d" ? 30 : timeRange === "7d" ? 7 : 90

  // Pad the selected window with zero-entries for every missing date.
  // Always span at least 7 days wide so a single day of data still draws visible areas.
  const chartData = React.useMemo(() => {
    if (!rawData || rawData.length === 0) return []

    const lookup = new Map(rawData.map((d) => [d.date, d]))

    // Build the date range using UTC dates to match the server's bucketing
    const nowMs   = Date.now()
    const todayKey = (() => {
      const d = new Date(nowMs)
      return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`
    })()

    const result: { date: string; hot: number; warm: number; cold: number }[] = []
    const windowDays = Math.max(days - 1, 6)

    for (let i = windowDays; i >= 0; i--) {
      const d = new Date(nowMs - i * 86400000)
      const key = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`
      result.push(lookup.get(key) ?? { date: key, hot: 0, warm: 0, cold: 0 })
    }

    return result
  }, [rawData, days])

  const totalLeads = React.useMemo(
    () => (rawData ?? []).reduce((s, d) => s + d.hot + d.warm + d.cold, 0),
    [rawData]
  )
  const isLoading = rawData === undefined
  const isEmpty   = !isLoading && (rawData?.length ?? 0) === 0

  return (
    <Card className="@container/card">
      <CardHeader>
        <CardTitle>Lead Ingestion Flow</CardTitle>
        <CardDescription>
          <span className="hidden @[540px]/card:block">
            {isEmpty
              ? "Hot / Warm / Cold breakdown — add leads to see data"
              : `Hot / Warm / Cold breakdown · ${totalLeads} lead${totalLeads !== 1 ? "s" : ""} in period`}
          </span>
          <span className="@[540px]/card:hidden">Lead flow</span>
        </CardDescription>
        <CardAction>
          <ToggleGroup
            multiple={false}
            value={timeRange ? [timeRange] : []}
            onValueChange={(v) => setTimeRange(v[0] ?? "90d")}
            variant="outline"
            className="hidden *:data-[slot=toggle-group-item]:px-4! @[767px]/card:flex"
          >
            <ToggleGroupItem value="90d">Last 3 months</ToggleGroupItem>
            <ToggleGroupItem value="30d">Last 30 days</ToggleGroupItem>
            <ToggleGroupItem value="7d">Last 7 days</ToggleGroupItem>
          </ToggleGroup>
          <Select value={timeRange} onValueChange={(v) => { if (v) setTimeRange(v) }}>
            <SelectTrigger
              className="flex w-40 **:data-[slot=select-value]:block **:data-[slot=select-value]:truncate @[767px]/card:hidden"
              size="sm"
            >
              <SelectValue placeholder="Last 3 months" />
            </SelectTrigger>
            <SelectContent className="rounded-xl">
              <SelectItem value="90d" className="rounded-lg">Last 3 months</SelectItem>
              <SelectItem value="30d" className="rounded-lg">Last 30 days</SelectItem>
              <SelectItem value="7d"  className="rounded-lg">Last 7 days</SelectItem>
            </SelectContent>
          </Select>
        </CardAction>
      </CardHeader>

      <CardContent className="px-2 pt-4 sm:px-6 sm:pt-6">
        {isLoading ? (
          <Skeleton className="h-[250px] w-full rounded-lg" />
        ) : isEmpty ? (
          <div className="flex h-[250px] flex-col items-center justify-center gap-3 rounded-lg border border-dashed">
            <div className="flex size-12 items-center justify-center rounded-full bg-muted/50">
              <TrendingUpIcon className="size-5 text-muted-foreground" strokeWidth={1.5} />
            </div>
            <div className="text-center">
              <p className="text-sm font-medium">No leads yet</p>
              <p className="text-xs text-muted-foreground mt-1">
                Capture leads via the Intake Portal — they'll appear here in real time.
              </p>
            </div>
          </div>
        ) : (
          <ChartContainer config={chartConfig} className="aspect-auto h-[250px] w-full">
            <AreaChart
              data={chartData}
              margin={{ left: 0, right: 4, top: 4, bottom: 0 }}
            >
              <defs>
                <linearGradient id="fillHot" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%"  stopColor="var(--color-hot)"  stopOpacity={0.8} />
                  <stop offset="95%" stopColor="var(--color-hot)"  stopOpacity={0.0} />
                </linearGradient>
                <linearGradient id="fillWarm" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%"  stopColor="var(--color-warm)" stopOpacity={0.7} />
                  <stop offset="95%" stopColor="var(--color-warm)" stopOpacity={0.0} />
                </linearGradient>
                <linearGradient id="fillCold" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%"  stopColor="var(--color-cold)" stopOpacity={0.6} />
                  <stop offset="95%" stopColor="var(--color-cold)" stopOpacity={0.0} />
                </linearGradient>
              </defs>
              <CartesianGrid
                vertical={false}
                stroke="var(--border)"
                strokeOpacity={0.4}
              />
              <XAxis
                dataKey="date"
                tickLine={false}
                axisLine={false}
                tickMargin={8}
                minTickGap={28}
                tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                tickFormatter={(v) =>
                  new Date(v).toLocaleDateString("en-US", {
                    month: "short",
                    day: "numeric",
                  })
                }
              />
              <YAxis
                tickLine={false}
                axisLine={false}
                tickMargin={4}
                width={24}
                allowDecimals={false}
                tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
              />
              <ChartTooltip
                cursor={{ stroke: "var(--border)", strokeWidth: 1 }}
                content={
                  <ChartTooltipContent
                    labelFormatter={(v) =>
                      new Date(v).toLocaleDateString("en-US", {
                        weekday: "short",
                        month: "short",
                        day: "numeric",
                      })
                    }
                    indicator="dot"
                  />
                }
              />
              <Area
                dataKey="cold"
                type="monotone"
                fill="url(#fillCold)"
                stroke="var(--color-cold)"
                strokeWidth={2}
                stackId="a"
                dot={false}
                activeDot={{ r: 4, strokeWidth: 0 }}
              />
              <Area
                dataKey="warm"
                type="monotone"
                fill="url(#fillWarm)"
                stroke="var(--color-warm)"
                strokeWidth={2}
                stackId="a"
                dot={false}
                activeDot={{ r: 4, strokeWidth: 0 }}
              />
              <Area
                dataKey="hot"
                type="monotone"
                fill="url(#fillHot)"
                stroke="var(--color-hot)"
                strokeWidth={2}
                stackId="a"
                dot={false}
                activeDot={{ r: 4, strokeWidth: 0 }}
              />
            </AreaChart>
          </ChartContainer>
        )}
      </CardContent>
    </Card>
  )
}
