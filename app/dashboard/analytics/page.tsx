import { AppSidebar }    from "@/components/app-sidebar"
import { SiteHeader }    from "@/components/site-header"
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar"
import { AnalyticsContent } from "@/components/analytics-content"

export default function AnalyticsPage() {
  return (
    <SidebarProvider style={{ "--sidebar-width": "calc(var(--spacing) * 80)", "--header-height": "calc(var(--spacing) * 12)" } as React.CSSProperties}>
      <AppSidebar variant="inset" />
      <SidebarInset>
        <SiteHeader title="Analytics" />
        <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
          <AnalyticsContent />
        </div>
      </SidebarInset>
    </SidebarProvider>
  )
}
