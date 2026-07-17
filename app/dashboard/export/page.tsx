import { AppSidebar } from "@/components/app-sidebar"
import { SiteHeader }  from "@/components/site-header"
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar"
import { ExportContent } from "@/components/export-content"

export default function ExportPage() {
  return (
    <SidebarProvider style={{ "--sidebar-width": "calc(var(--spacing) * 80)", "--header-height": "calc(var(--spacing) * 12)" } as React.CSSProperties}>
      <AppSidebar variant="inset" />
      <SidebarInset>
        <SiteHeader title="Export" />
        <div className="flex flex-1 flex-col gap-6 p-4 md:p-6 lg:p-8 max-w-5xl">
          <div>
            <h2 className="text-xl font-semibold tracking-tight">Export Leads</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Download your live lead dataset as CSV or JSON.
            </p>
          </div>
          <ExportContent />
        </div>
      </SidebarInset>
    </SidebarProvider>
  )
}
