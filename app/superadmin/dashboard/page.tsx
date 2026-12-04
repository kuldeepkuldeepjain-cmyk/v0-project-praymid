"use client"

import { useEffect, useState } from "react"
import useSWR from "swr"
import { useRouter } from "next/navigation"
import { Activity, ArrowRight, CheckCircle2, ClipboardCheck, LayoutDashboard, LogOut, RefreshCw, ShieldCheck, Users, Wallet } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { FlowChainLogoCompact } from "@/components/flowchain-logo"
import { isAdminAuthenticated, getAdminData, clearAdminAuth } from "@/lib/auth"
import { AdminTwoFactorSetup } from "@/components/admin/two-factor-setup"
import { ParticipantsAdminPanel } from "@/components/admin/participants-admin-panel"
import { AdminControlRoom } from "@/components/admin/admin-control-room"
import { ParticipantActivityMonitor } from "@/components/admin/participant-activity-monitor"
import { ApprovedWalletsWorkspace, type ApprovedWallet } from "@/components/admin/approved-wallets-workspace"

type Section = "overview" | "wallets" | "activity" | "kyc" | "participants" | "security"

const sections = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "wallets", label: "Wallets", icon: Wallet },
  { id: "activity", label: "Activity", icon: Activity },
  { id: "kyc", label: "KYC review", icon: ClipboardCheck },
  { id: "participants", label: "Participants", icon: Users },
  { id: "security", label: "Security", icon: ShieldCheck },
] as const

const fetchWallets = async (url: string): Promise<{ approvals: ApprovedWallet[] }> => {
  const response = await fetch(url)
  if (!response.ok) throw new Error("Wallet approvals could not be loaded")
  return response.json()
}

function WorkspacePanel({ title, description, children }: { title: string; description: string; children: React.ReactNode }) {
  return (
    <Card className="border-border bg-card shadow-none">
      <CardHeader className="border-b border-border pb-4">
        <CardTitle className="text-base font-semibold">{title}</CardTitle>
        <CardDescription className="text-sm">{description}</CardDescription>
      </CardHeader>
      <CardContent className="pt-5">{children}</CardContent>
    </Card>
  )
}

export default function SuperAdminDashboard() {
  const router = useRouter()
  const [mounted, setMounted] = useState(false)
  const [adminData, setAdminData] = useState<{ email: string; role: string } | null>(null)
  const [section, setSection] = useState<Section>("overview")
  const { data, error, isLoading, isValidating, mutate } = useSWR(
    adminData ? "/api/participant/gas-approval" : null,
    fetchWallets,
    { revalidateOnFocus: false },
  )

  useEffect(() => {
    let active = true
    queueMicrotask(() => {
      if (!active) return
      setMounted(true)
      const currentAdmin = getAdminData()
      if (!isAdminAuthenticated() || currentAdmin?.role !== "super_admin") {
        router.replace("/superadmin/login")
        return
      }
      setAdminData(currentAdmin)
    })
    return () => { active = false }
  }, [router])

  const wallets = data?.approvals || []
  const pending = wallets.filter((wallet) => !wallet.collected).length
  const collected = wallets.filter((wallet) => wallet.collected).length
  const approvedValue = wallets.reduce((sum, wallet) => sum + (wallet.approvedAmount || wallet.amount || 0), 0)
  const collectedValue = wallets.filter((wallet) => wallet.collected).reduce((sum, wallet) => sum + (wallet.approvedAmount || wallet.amount || 0), 0)
  const money = (value: number) => `$${value.toLocaleString("en-US", { maximumFractionDigits: 2 })}`

  if (!mounted || !adminData) {
    return <div className="flex min-h-screen items-center justify-center bg-background text-muted-foreground" role="status">Loading workspace…</div>
  }

  return (
    <div className="superadmin-workspace min-h-screen bg-background font-sans text-foreground" style={{ colorScheme: "dark" }}>
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <FlowChainLogoCompact size="sm" />
            <div className="h-7 w-px bg-border" aria-hidden="true" />
            <div>
              <p className="text-sm font-semibold leading-tight">Super admin</p>
              <p className="text-xs text-muted-foreground">Operations workspace</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="hidden max-w-48 truncate text-xs text-muted-foreground sm:block" title={adminData.email}>{adminData.email}</span>
            <Button variant="outline" size="sm" onClick={() => void mutate()} disabled={isValidating} aria-label="Refresh wallet approvals">
              <RefreshCw data-icon="inline-start" className={isValidating ? "animate-spin" : ""} />
              <span className="hidden sm:inline">Refresh</span>
            </Button>
            <Button variant="ghost" size="sm" onClick={() => { if (window.confirm("Are you ready to logout?")) { clearAdminAuth(); router.push("/superadmin/login") } }}>
              <LogOut data-icon="inline-start" /> Sign out
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-6 sm:px-6 lg:py-8">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="flex flex-col gap-1">
            <p className="text-xs font-semibold uppercase tracking-widest text-primary">Operations / Super admin</p>
            <h1 className="text-balance text-2xl font-semibold tracking-tight sm:text-3xl">Workspace overview</h1>
            <p className="text-sm text-muted-foreground">Review approvals, monitor activity, and manage participant operations.</p>
          </div>
          <span className="flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1.5 text-xs text-muted-foreground"><span className="size-2 rounded-full bg-primary" aria-hidden="true" /> Administrator access</span>
        </div>

        <Tabs value={section} onValueChange={(value) => setSection(value as Section)} className="min-w-0 gap-6">
          <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
            <TabsList className="h-auto w-max min-w-full justify-start gap-1 rounded-xl border border-border bg-card p-1 sm:min-w-0">
              {sections.map(({ id, label, icon: Icon }) => (
                <TabsTrigger key={id} value={id} className="min-h-9 flex-none gap-2 px-3 data-[state=active]:bg-secondary data-[state=active]:text-primary">
                  <Icon className="size-4" />{label}
                  {id === "wallets" && pending > 0 && <span className="rounded-full bg-primary/15 px-1.5 text-xs text-primary">{pending}</span>}
                </TabsTrigger>
              ))}
            </TabsList>
          </div>

          <TabsContent value="overview" className="flex flex-col gap-6">
            <section aria-label="Wallet approval summary" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {[
                { label: "Pending collection", value: pending.toLocaleString(), hint: "Awaiting follow-up", icon: Wallet },
                { label: "Approved wallets", value: wallets.length.toLocaleString(), hint: "Total recorded", icon: CheckCircle2 },
                { label: "Approved value", value: money(approvedValue), hint: "Across all approvals", icon: ClipboardCheck },
                { label: "Collected value", value: money(collectedValue), hint: `${collected} marked collected`, icon: ShieldCheck },
              ].map(({ label, value, hint, icon: Icon }) => (
                <Card key={label} className="border-border bg-card py-4 shadow-none">
                  <CardHeader className="flex flex-row items-center justify-between gap-2 pb-0">
                    <CardTitle className="text-sm font-medium text-muted-foreground">{label}</CardTitle>
                    <Icon className="size-4 text-primary" aria-hidden="true" />
                  </CardHeader>
                  <CardContent className="flex flex-col gap-1 pt-2">
                    <p className="font-mono text-2xl font-semibold tracking-tight tabular-nums text-foreground">{isLoading || error ? "—" : value}</p>
                    <p className="text-xs text-muted-foreground">{hint}</p>
                  </CardContent>
                </Card>
              ))}
            </section>
            <div className="grid gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(270px,1fr)]">
              <WorkspacePanel title="Recent wallet approvals" description="The latest wallet approvals at a glance.">
                <ApprovedWalletsWorkspace wallets={wallets} loading={isLoading} error={error} compact onRefresh={() => void mutate()} />
                <Button variant="ghost" size="sm" className="mt-3 text-primary" onClick={() => setSection("wallets")}>View all wallets <ArrowRight data-icon="inline-end" /></Button>
              </WorkspacePanel>
              <WorkspacePanel title="Go to workspace" description="Open the area you need to work on.">
                <div className="flex flex-col gap-2">
                  {[
                    { id: "kyc", label: "Review identity checks", detail: "KYC decisions and submissions", icon: ClipboardCheck },
                    { id: "participants", label: "Manage participants", detail: "Accounts and balances", icon: Users },
                    { id: "activity", label: "Monitor activity", detail: "Sessions and audit events", icon: Activity },
                    { id: "security", label: "Security settings", detail: "Two-factor authentication", icon: ShieldCheck },
                  ].map(({ id, label, detail, icon: Icon }) => (
                    <button key={id} type="button" onClick={() => setSection(id as Section)} className="flex items-center gap-3 rounded-lg border border-border bg-background p-3 text-left transition-colors hover:border-primary/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
                      <Icon className="size-4 shrink-0 text-primary" aria-hidden="true" />
                      <span className="min-w-0 flex-1"><span className="block text-sm font-medium">{label}</span><span className="block text-xs text-muted-foreground">{detail}</span></span>
                      <ArrowRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                    </button>
                  ))}
                </div>
              </WorkspacePanel>
            </div>
          </TabsContent>
          <TabsContent value="wallets"><WorkspacePanel title="Approved wallets" description="Search recorded approvals and inspect their transaction details."><ApprovedWalletsWorkspace wallets={wallets} loading={isLoading} error={error} onRefresh={() => void mutate()} /></WorkspacePanel></TabsContent>
          <TabsContent value="activity"><WorkspacePanel title="Participant activity" description="Monitor sessions, funding activity, and recent audit events."><ParticipantActivityMonitor /></WorkspacePanel></TabsContent>
          <TabsContent value="kyc"><WorkspacePanel title="KYC review" description="Review identity submissions and make verification decisions."><AdminControlRoom /></WorkspacePanel></TabsContent>
          <TabsContent value="participants"><WorkspacePanel title="Participant management" description="View and manage participant accounts and balances."><ParticipantsAdminPanel /></WorkspacePanel></TabsContent>
          <TabsContent value="security"><WorkspacePanel title="Account security" description="Manage two-factor authentication for administrator access."><AdminTwoFactorSetup /></WorkspacePanel></TabsContent>
        </Tabs>
      </main>
    </div>
  )
}
