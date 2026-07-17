import { AppSidebar }      from "@/components/app-sidebar"
import { SiteHeader }      from "@/components/site-header"
import { ProductsPanel }   from "@/components/products-panel"
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar"

export default function ProductsPage() {
  return (
    <SidebarProvider
      style={{ "--sidebar-width": "calc(var(--spacing) * 80)", "--header-height": "calc(var(--spacing) * 12)" } as React.CSSProperties}
    >
      <AppSidebar variant="inset" />
      <SidebarInset>
        <SiteHeader title="Products" />
        <div className="flex flex-1 flex-col gap-6 p-4 md:p-6 lg:p-8 max-w-4xl">
          <div>
            <h2 className="text-xl font-semibold tracking-tight">Product Catalogue</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Manage the products shown in the Intake Portal interest dropdown. Import or export as CSV/JSON.
            </p>
          </div>
          <ProductsPanel />
        </div>
      </SidebarInset>
    </SidebarProvider>
  )
}
