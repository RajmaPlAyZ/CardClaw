"use client"

import { Toaster as Sonner, type ToasterProps } from "sonner"
import { CircleCheckIcon, InfoIcon, TriangleAlertIcon, OctagonXIcon, Loader2Icon } from "lucide-react"

const Toaster = ({ ...props }: ToasterProps) => {
  return (
    <Sonner
      theme="dark"
      position="bottom-right"
      expand={false}
      closeButton
      duration={4000}
      className="toaster group"
      icons={{
        success: <CircleCheckIcon className="size-4 text-green-400 shrink-0" />,
        info:    <InfoIcon        className="size-4 text-blue-400  shrink-0" />,
        warning: <TriangleAlertIcon className="size-4 text-amber-400 shrink-0" />,
        error:   <OctagonXIcon    className="size-4 text-red-400   shrink-0" />,
        loading: <Loader2Icon     className="size-4 animate-spin text-muted-foreground shrink-0" />,
      }}
      toastOptions={{
        style: {
          background:   "var(--card)",
          color:        "var(--card-foreground)",
          border:       "1px solid var(--border)",
          borderRadius: "var(--radius-lg)",
          fontSize:     "0.875rem",
        },
      }}
      {...props}
    />
  )
}

export { Toaster }
