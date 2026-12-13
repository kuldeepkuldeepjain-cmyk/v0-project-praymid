"use client"

import { useEffect, useState } from "react"
import { Bell, RefreshCw } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { CreateAdminDialog } from "@/components/create-admin-dialog"
import { getAdminData } from "@/lib/auth"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

type DashboardHeaderProps = {
  onRefresh: () => void
  isRefreshing: boolean
}

export function DashboardHeader({ onRefresh, isRefreshing }: DashboardHeaderProps) {
  const [adminData, setAdminData] = useState<{ email: string; role: string } | null>(null)

  useEffect(() => {
    setAdminData(getAdminData())
  }, [])

  return (
    <header className="sticky top-0 z-50 h-16 border-b border-border bg-background/95 text-foreground shadow-sm backdrop-blur">
      <div className="flex h-full items-center justify-between gap-3 px-4 sm:px-6">
        <p className="hidden text-sm font-semibold tracking-wide text-muted-foreground md:block">Operations workspace</p>

        <div className="ml-auto flex items-center gap-2">
          <CreateAdminDialog />

          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-10 rounded-xl text-muted-foreground hover:bg-primary/10 hover:text-primary"
            onClick={onRefresh}
            disabled={isRefreshing}
            aria-label={isRefreshing ? "Refreshing dashboard" : "Refresh dashboard"}
            title="Refresh dashboard"
          >
            <RefreshCw aria-hidden="true" className={isRefreshing ? "animate-spin" : ""} />
          </Button>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="size-10 rounded-xl text-muted-foreground hover:bg-primary/10 hover:text-primary"
                aria-label="Admin notifications"
              >
                <Bell aria-hidden="true" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-72 border-border bg-card text-card-foreground shadow-xl">
              <DropdownMenuLabel>Notifications</DropdownMenuLabel>
              <DropdownMenuSeparator />
              <p role="status" className="px-3 py-4 text-sm leading-relaxed text-muted-foreground">No admin notifications are available in this view.</p>
            </DropdownMenuContent>
          </DropdownMenu>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button type="button" variant="ghost" className="ml-1 h-10 gap-2 rounded-xl px-2 text-foreground hover:bg-muted">
                <span className="flex size-8 items-center justify-center rounded-lg border border-primary/25 bg-primary/10 text-sm font-bold text-primary">
                  {adminData?.email?.charAt(0).toUpperCase() || "A"}
                </span>
                <span className="hidden min-w-0 flex-col items-start sm:flex">
                  <span className="max-w-36 truncate text-sm font-semibold leading-none">{adminData?.email?.split("@")[0] || "Admin"}</span>
                  <span className="mt-1 text-xs capitalize text-muted-foreground">{adminData?.role || "Role unavailable"}</span>
                </span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-64 border-border bg-card text-card-foreground shadow-xl">
              <DropdownMenuLabel>
                <span className="flex flex-col gap-2">
                  <span className="break-all text-sm font-semibold">{adminData?.email || "Account details unavailable"}</span>
                  {adminData?.role ? <Badge variant="outline" className="w-fit capitalize">{adminData.role}</Badge> : null}
                </span>
              </DropdownMenuLabel>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </header>
  )
}
