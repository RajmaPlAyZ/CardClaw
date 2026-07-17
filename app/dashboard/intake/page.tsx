import { AppSidebar } from "@/components/app-sidebar"
import { IntakeForm } from "@/components/intake-form"
import { SiteHeader } from "@/components/site-header"
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar"

export default function IntakePage() {
  return (
    <SidebarProvider
      style={
        {
          "--sidebar-width": "calc(var(--spacing) * 80)",
          "--header-height": "calc(var(--spacing) * 12)",
        } as React.CSSProperties
      }
    >
      <AppSidebar variant="inset" />
      <SidebarInset>
        <SiteHeader title="Intake Portal" />

        <div className="flex flex-1 flex-col p-4 md:p-6 lg:p-8">
          <div className="mb-6">
            <h2 className="text-xl font-semibold tracking-tight">New Lead Entry</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Snap a visiting card to auto-populate fields via Azure OCR, or enter details manually.
            </p>
          </div>
          <IntakeForm />
        </div>
      </SidebarInset>
    </SidebarProvider>
  )
}
