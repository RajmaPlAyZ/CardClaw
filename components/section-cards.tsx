"use client"

import { useQuery } from "convex/react"
import { api } from "@/convex/_generated/api"
import { Badge } from "@/components/ui/badge"
import {
  Card, CardAction, CardDescription, CardFooter, CardHeader, CardTitle,
} from "@/components/ui/card"
import { TrendingUpIcon, FlameIcon, ThermometerIcon, ScanLineIcon, Loader2Icon } from "lucide-react"

function StatCard({
  label, value, badge, badgeIcon, footer, footerSub, loading,
}: {
  label: string
  value: string | number
  badge: string
  badgeIcon: React.ReactNode
  footer: string
  footerSub: string
  loading: boolean
}) {
  return (
    <Card className="@container/card">
      <CardHeader>
        <CardDescription>{label}</CardDescription>
        <CardTitle className="text-2xl font-semibold tabular-nums @[250px]/card:text-3xl">
          {loading ? <Loader2Icon className="size-5 animate-spin text-muted-foreground" /> : value}
        </CardTitle>
        <CardAction>
          <Badge variant="outline">
            {badgeIcon}
            {badge}
          </Badge>
        </CardAction>
      </CardHeader>
      <CardFooter className="flex-col items-start gap-1.5 text-sm">
        <div className="line-clamp-1 flex gap-2 font-medium">{footer}</div>
        <div className="text-muted-foreground">{footerSub}</div>
      </CardFooter>
    </Card>
  )
}

export function SectionCards() {
  const stats = useQuery(api.leads.stats)
  const loading = stats === undefined

  const hotPct  = stats && stats.total > 0 ? ((stats.hot  / stats.total) * 100).toFixed(1) : "0"
  const warmPct = stats && stats.total > 0 ? ((stats.warm / stats.total) * 100).toFixed(1) : "0"
  const scanPct = stats && stats.total > 0 ? ((stats.scanned / stats.total) * 100).toFixed(1) : "0"

  return (
    <div className="grid grid-cols-1 gap-4 px-4 *:data-[slot=card]:bg-linear-to-t *:data-[slot=card]:from-primary/5 *:data-[slot=card]:to-card *:data-[slot=card]:shadow-xs lg:px-6 @xl/main:grid-cols-2 @5xl/main:grid-cols-4 dark:*:data-[slot=card]:bg-card">
      <StatCard
        label="Total Leads Captured"
        value={stats?.total ?? 0}
        badge="All time"
        badgeIcon={<TrendingUpIcon />}
        footer="Across all product interests"
        footerSub="Updated in real time"
        loading={loading}
      />
      <StatCard
        label="Hot Leads"
        value={stats?.hot ?? 0}
        badge={`${hotPct}%`}
        badgeIcon={<FlameIcon />}
        footer="High-intent visitors"
        footerSub="Ready for immediate follow-up"
        loading={loading}
      />
      <StatCard
        label="Warm Leads"
        value={stats?.warm ?? 0}
        badge={`${warmPct}%`}
        badgeIcon={<ThermometerIcon />}
        footer="Engaged, needs nurturing"
        footerSub="Schedule within 72 hrs"
        loading={loading}
      />
      <StatCard
        label="Cards Scanned via OCR"
        value={stats?.scanned ?? 0}
        badge={`${scanPct}%`}
        badgeIcon={<ScanLineIcon />}
        footer="Auto-populated entries"
        footerSub="via Azure AI camera scan"
        loading={loading}
      />
    </div>
  )
}
