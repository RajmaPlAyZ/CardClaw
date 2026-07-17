import { AppSidebar } from "@/components/app-sidebar"
import { SiteHeader } from "@/components/site-header"
import { ProfilePanel } from "@/components/profile-panel"
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar"

export default function ProfilePage() {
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
        <SiteHeader title="Profile" />
        <div className="flex flex-1 flex-col gap-6 p-4 md:p-6 lg:p-8 max-w-3xl">
          <div>
            <h2 className="text-xl font-semibold tracking-tight">Your Profile</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Manage your personal information and account details.
            </p>
          </div>
          <ProfilePanel />
        </div>
      </SidebarInset>
    </SidebarProvider>
  )
}
