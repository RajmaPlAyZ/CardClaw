import { AppSidebar } from "@/components/app-sidebar"
import { SiteHeader }  from "@/components/site-header"
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar"
import { LeadsContent } from "@/components/leads-content"

export default function LeadsPage() {
  return (
    <SidebarProvider style={{ "--sidebar-width": "calc(var(--spacing) * 80)", "--header-height": "calc(var(--spacing) * 12)" } as React.CSSProperties}>
      <AppSidebar variant="inset" />
      <SidebarInset>
        <SiteHeader title="All Leads" />
        <div className="flex flex-1 flex-col gap-6 py-4 md:py-6">
          <LeadsContent />
        </div>
      </SidebarInset>
    </SidebarProvider>
  )
}
