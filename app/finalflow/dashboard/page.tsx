"use client"

import React from "react"
import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { SectionWorkspace } from "@/components/admin/section-workspace"
import {
  LayoutDashboard,
  Users,

  BarChart3,
  Database,
  MessageSquare,
  Activity,
  Shield,
  Bell,
  Search,

  RefreshCw,
  LogOut,

  Loader2,
  TrendingUp,
  Crown,
  Sparkles,
  Send,
  ArrowRight,
  Trash2,
  Wallet,
  ShieldCheck,
  UserCog,
  TicketPercent,
} from "lucide-react"
import { isAdminAuthenticated, getAdminData, clearAdminAuth, adminFetch } from "@/lib/auth"
import { useToast } from "@/hooks/use-toast"
import { ParticipantDatabaseView } from "@/components/admin/participant-database-view"
import { OverviewAnalytics } from "@/components/admin/overview-analytics"
import { ComprehensiveDatabaseView } from "@/components/admin/comprehensive-database-view"
import { SendNotificationPanel } from "@/components/admin/send-notification-panel"

import { PlatformRevenueTracker } from "@/components/admin/platform-revenue-tracker"
import { UserLedgerView } from "@/components/admin/user-ledger-view"
import { AllParticipantsLedger } from "@/components/admin/all-participants-ledger"
import { DeleteParticipantsPanel } from "@/components/admin/delete-participants-panel"

import { TopUpRequestsPanel } from "@/components/admin/topup-requests-panel"
import { PromoCodesPanel } from "@/components/admin/promo-codes-panel"
import { OtpApprovalsPanel } from "@/components/admin/otp-approvals-panel"
import { AdminTwoFactorSetup } from "@/components/admin/two-factor-setup"
  import { AllPayoutsPanel } from "@/components/admin/all-payouts-panel"
  import { SuspiciousActivityPanel } from "@/components/admin/suspicious-activity-panel"
  import { TraderBehaviourPanel } from "@/components/admin/trader-behaviour-panel"
  import { ParticipantManagementPanel } from "@/components/admin/participant-management-panel"
  import { SecurityOperationsPanel } from "@/components/admin/security-operations-panel"
import { ParticipantActivityMonitor } from "@/components/admin/participant-activity-monitor"
import { ActiveParticipantsSummary } from "@/components/admin/active-participants-summary"
  import Loading from "./loading"
  import { ErrorBoundary } from "@/components/error-boundary"
  import { CreateAdminDialog } from "@/components/create-admin-dialog"
  import { AdminControlRoom } from "@/components/admin/admin-control-room"
  import { SupportTicketsPanel } from "@/components/support-tickets-panel"
  import { Headset } from "lucide-react"

interface NavItem {
  id: string
  label: string
  icon: any
  section: string
}

export default function AdminDashboard() {
  const router = useRouter()
  const { toast } = useToast()
  const [activeView, setActiveView] = useState("overview")
  const [adminEmail, setAdminEmail] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [navigationSearch, setNavigationSearch] = useState("")
  const [isMobile, setIsMobile] = useState(false)
  const [pendingOtpCount, setPendingOtpCount] = useState(0)
  const [openTicketCount, setOpenTicketCount] = useState(0)

  useEffect(() => {
    const checkMobile = () => setIsMobile(window.innerWidth < 1024)
    checkMobile()
    window.addEventListener("resize", checkMobile)
    return () => window.removeEventListener("resize", checkMobile)
  }, [])

  useEffect(() => {
    const verifyAdminAccess = () => {
      try {
        if (!isAdminAuthenticated()) {
          router.push("/finalflow/login")
          return
        }

        const adminData = getAdminData()
        if (!adminData?.email) {
          router.push("/finalflow/login")
          return
        }

        setAdminEmail(adminData.email)
        setIsLoading(false)
      } catch {
        router.push("/finalflow/login")
      }
    }

    verifyAdminAccess()
  }, [router])

  useEffect(() => {
    const fetchOtpCount = async () => {
      try {
        const res = await adminFetch("/api/admin/pending-otp-approvals")
        if (!res.ok) return
        const data = await res.json()
        if (data.success) setPendingOtpCount(data.count || 0)
      } catch {}
    }
    fetchOtpCount()
    const interval = setInterval(fetchOtpCount, 20000)
    return () => clearInterval(interval)
  }, [])

  useEffect(() => {
    const fetchOpenTicketCount = async () => {
      try {
        const res = await adminFetch("/api/support/tickets")
        if (!res.ok) return
        const data = await res.json()
        if (data.success) {
          setOpenTicketCount(data.tickets.filter((t: { status: string }) => t.status === "open").length)
        }
      } catch {}
    }
    fetchOpenTicketCount()
    const interval = setInterval(fetchOpenTicketCount, 8000)
    return () => clearInterval(interval)
  }, [])

  const navItems: NavItem[] = [
    { id: "overview", label: "Overview", icon: LayoutDashboard, section: "MAIN MENU" },
    { id: "trading-terminal", label: "Trading Terminal Control", icon: Activity, section: "MAIN MENU" },
    { id: "participants", label: "Participants", icon: Users, section: "MAIN MENU" },
    { id: "participant-activity", label: "Participant Activity", icon: Activity, section: "MAIN MENU" },
    { id: "revenue-tracker", label: "Revenue Tracker", icon: TrendingUp, section: "MAIN MENU" },
    { id: "all-payouts", label: "All Payout Records", icon: Wallet, section: "MAIN MENU" },
    { id: "all-ledger", label: "All Participants Ledger", icon: Database, section: "MAIN MENU" },
    { id: "user-ledger", label: "Single User Ledger", icon: Database, section: "MAIN MENU" },
    { id: "support-tickets", label: "Support Tickets", icon: Headset, section: "MANAGEMENT" },
    { id: "otp-approvals", label: "OTP Approvals", icon: ShieldCheck, section: "MANAGEMENT" },
    { id: "suspicious-activity", label: "Suspicious Activity / Fraud", icon: Shield, section: "MANAGEMENT" },
    { id: "security-operations", label: "Security Operations", icon: ShieldCheck, section: "MANAGEMENT" },
    { id: "trader-behaviour", label: "Trader Behaviour Analytics", icon: Activity, section: "MANAGEMENT" },
    { id: "participant-management", label: "Participant Management", icon: UserCog, section: "MANAGEMENT" },
    { id: "database", label: "Database", icon: Database, section: "MANAGEMENT" },
    { id: "topup-requests", label: "TOP UP Requests", icon: Wallet, section: "MANAGEMENT" },
    { id: "promo-codes", label: "Promo Codes", icon: TicketPercent, section: "MANAGEMENT" },
    { id: "delete-participants", label: "Delete Participants", icon: Trash2, section: "MANAGEMENT" },
    { id: "two-factor-auth", label: "2FA Setup", icon: Shield, section: "SYSTEM" },
    { id: "send-notifications", label: "Send Notifications", icon: Bell, section: "SYSTEM" },
  ]

  const handleLogout = () => {
  if (!window.confirm("Are you ready to logout?")) return
  try {

      clearAdminAuth()
      router.push("/finalflow/login")
    } catch {
      toast({ title: "Error", description: "Failed to logout", variant: "destructive" })
    }
  }

  const renderView = () => {
    switch (activeView) {
      case "overview":
        return <OverviewAnalytics onNavigate={setActiveView} />
      case "trading-terminal":
        return <AdminControlRoom />
      case "support-tickets":
        return <SupportTicketsPanel />
      case "participants":
        return <ParticipantDatabaseView />
      case "participant-activity":
        return <ParticipantActivityMonitor />
      case "database":
        return <ComprehensiveDatabaseView />
      case "topup-requests":
        return <TopUpRequestsPanel />
      case "promo-codes":
        return <PromoCodesPanel />
      case "all-payouts":
        return <AllPayoutsPanel />
      case "revenue-tracker":
        return <PlatformRevenueTracker />
      case "all-ledger":
        return <AllParticipantsLedger />
      case "user-ledger":
        return <UserLedgerView />
      case "delete-participants":
        return <DeleteParticipantsPanel />
      case "two-factor-auth":
        return <AdminTwoFactorSetup />
      case "send-notifications":
        return <SendNotificationPanel />
      case "otp-approvals":
        return <OtpApprovalsPanel />
      case "suspicious-activity":
        return <SuspiciousActivityPanel />
      case "security-operations":
        return <SecurityOperationsPanel />
      case "trader-behaviour":
        return <TraderBehaviourPanel />
      case "participant-management":
        return <ParticipantManagementPanel />
      default:
        return <OverviewAnalytics onNavigate={setActiveView} />
    }
  }

  if (isLoading) {
    return <Loading />
  }

  const groupedNavItems = navItems.filter(item => `${item.label} ${item.section}`.toLowerCase().includes(navigationSearch.trim().toLowerCase())).reduce((acc, item) => {
    const existing = acc.find(g => g.section === item.section)
    if (existing) {
      existing.items.push(item)
    } else {
      acc.push({ section: item.section, items: [item] })
    }
    return acc
  }, [] as Array<{ section: string; items: NavItem[] }>)

  return (
    <div className="finalflow-workspace flex h-dvh overflow-hidden bg-background font-sans text-foreground">
      <a href="#admin-panel-content" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-lg focus:bg-primary focus:px-4 focus:py-3 focus:text-primary-foreground">Skip to section content</a>
      {/* Mobile sidebar overlay backdrop */}
      {sidebarOpen && (
        <button
          type="button"
          aria-label="Close navigation"
          className="fixed inset-0 bg-background/80 z-40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        } lg:translate-x-0 fixed lg:sticky lg:top-0 inset-y-0 left-0 w-80 max-w-[90vw] bg-card text-card-foreground border-r border-border overflow-y-auto transition-transform duration-300 z-50 flex-shrink-0`}
      >
        <div className="p-6">
          <div className="flex items-center gap-3 mb-8 pb-5 border-b border-slate-800">
            <div className="size-10 rounded-xl bg-primary text-primary-foreground flex items-center justify-center">
              <ShieldCheck className="h-5 w-5 text-slate-950" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-white leading-tight">Control Center</h1>
              <p className="text-[11px] text-cyan-400/80 font-medium tracking-wide uppercase">Admin Panel</p>
            </div>
          </div>

          <div className="mb-6 flex flex-col gap-2">
            <label htmlFor="admin-navigation-search" className="text-sm font-medium text-muted-foreground">Find a section</label>
            <Input id="admin-navigation-search" value={navigationSearch} onChange={event => setNavigationSearch(event.target.value)} placeholder="Search admin tools…" />
            {navigationSearch && <Button variant="ghost" size="sm" onClick={() => setNavigationSearch("")}>Clear search</Button>}
            {groupedNavItems.length === 0 && <p role="status" className="text-sm text-muted-foreground">No matching sections. Try a different search.</p>}
          </div>
          {groupedNavItems.map(group => (
            <div key={group.section} className="mb-7">
              <p className="text-[10px] font-semibold text-slate-500 mb-3 uppercase tracking-widest pl-1">
                {group.section}
              </p>
              <nav className="space-y-1">
                {group.items.map(item => {
                  const isActive = activeView === item.id
                  const badgeCount =
                    item.id === "otp-approvals"
                      ? pendingOtpCount
                      : item.id === "support-tickets"
                        ? openTicketCount
                        : 0
                  return (
                    <button
                      key={item.id}
                      aria-current={isActive ? "page" : undefined}
                      onClick={() => {
                        setActiveView(item.id)
                        if (isMobile) setSidebarOpen(false)
                      }}
                      className={`group w-full text-left px-3.5 py-2.5 rounded-xl flex items-center gap-3 transition-all duration-150 ${
                        isActive
                          ? "bg-gradient-to-r from-cyan-500 to-cyan-600 text-slate-950 shadow-[0_2px_12px_rgba(34,211,238,0.3)]"
                          : "text-slate-400 hover:bg-slate-800/70 hover:text-slate-100"
                      }`}
                    >
                      <item.icon className={`h-4 w-4 flex-shrink-0 ${isActive ? "text-slate-950" : "text-slate-500 group-hover:text-cyan-400"}`} />
                      <span className={`text-sm flex-1 whitespace-normal leading-6 ${isActive ? "font-semibold" : "font-medium"}`}>{item.label}</span>
                      {badgeCount > 0 && (
                        <span
                          className={`ml-auto flex-shrink-0 min-w-[20px] h-5 rounded-full text-[10px] font-bold flex items-center justify-center px-1.5 ${
                            isActive ? "bg-slate-950/20 text-slate-950" : "bg-amber-500 text-white"
                          }`}
                        >
                          {badgeCount}
                        </span>
                      )}
                    </button>
                  )
                })}
              </nav>
            </div>
          ))}
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col overflow-hidden min-w-0">
        {/* Header */}
        <header className="admin-workspace-header flex flex-wrap items-center justify-between gap-3 border-b border-border bg-card px-4 py-4 sm:px-6">
          <div className="flex items-center gap-2 sm:gap-4 min-w-0">
            <button
              aria-label={sidebarOpen ? "Close navigation" : "Open navigation"}
              aria-expanded={sidebarOpen}
              onClick={() => setSidebarOpen(!sidebarOpen)}
              className="lg:hidden p-2 hover:bg-slate-800 rounded-lg flex-shrink-0"
            >
              <MessageSquare className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <h2 className="text-base sm:text-xl font-bold text-white truncate">
                {navItems.find(item => item.id === activeView)?.label || "Dashboard"}
              </h2>
              <div className="hidden sm:flex items-center gap-1.5 mt-0.5">
                <span className="relative flex h-1.5 w-1.5">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                  <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-emerald-500" />
                </span>
                <span className="text-[11px] text-slate-500 font-medium">Live system data</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 flex-shrink-0">
            {openTicketCount > 0 && (
              <button
                onClick={() => setActiveView("support-tickets")}
                className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-400 text-xs font-semibold hover:bg-amber-500/20 transition-colors"
              >
                <Headset className="h-3.5 w-3.5" />
                {openTicketCount} open ticket{openTicketCount !== 1 ? "s" : ""}
              </button>
            )}
            <CreateAdminDialog triggerLabel="Create Customer Care" defaultRole="customer_care" />
            <span className="text-xs sm:text-sm text-slate-400 hidden sm:block truncate max-w-[120px] pl-1 border-l border-slate-800">{adminEmail}</span>
            <Button
              onClick={handleLogout}
              aria-label="Logout"
              variant="ghost"
              size="sm"
              className="text-slate-300 hover:text-red-400 hover:bg-red-500/10 px-2 sm:px-3"
            >
              <LogOut className="h-4 w-4 sm:mr-2" />
              <span className="hidden sm:inline">Logout</span>
            </Button>
          </div>
        </header>

        {/* Content Area */}
        <main id="admin-panel-content" tabIndex={-1} aria-label={navItems.find(item => item.id === activeView)?.label} className="flex-1 overflow-auto bg-background p-3 sm:p-6">
          <div className="mx-auto flex max-w-7xl flex-col gap-4">
            <ActiveParticipantsSummary onViewActivity={() => setActiveView("participant-activity")} />
            {activeView === "overview" && (
              <section aria-label="Quick actions" className="flex flex-wrap items-center gap-2">
                <span className="mr-2 text-sm font-medium text-muted-foreground">Quick actions</span>
                <Button size="sm" variant="secondary" onClick={() => setActiveView("participants")}>Find participant</Button>
                <Button size="sm" variant="secondary" onClick={() => setActiveView("topup-requests")}>Review top-ups</Button>
                <Button size="sm" variant="secondary" onClick={() => setActiveView("all-payouts")}>Review payouts</Button>
                <Button size="sm" variant="secondary" onClick={() => setActiveView("support-tickets")}>Support tickets{openTicketCount > 0 ? ` (${openTicketCount})` : ""}</Button>
              </section>
            )}
          </div>
          <ErrorBoundary key={activeView} fallback={
            <div className="flex flex-col items-center justify-center h-64 gap-4 text-center">
              <p className="text-slate-400 text-sm">This panel encountered an error. Please try refreshing.</p>
              <button
                onClick={() => window.location.reload()}
                className="px-4 py-2 bg-cyan-700 hover:bg-cyan-600 text-white text-sm rounded-lg transition-colors"
              >
                Reload Dashboard
              </button>
            </div>
          }>
            <SectionWorkspace section={activeView}>{renderView()}</SectionWorkspace>
          </ErrorBoundary>
        </main>
      </div>
    </div>
  )
}
