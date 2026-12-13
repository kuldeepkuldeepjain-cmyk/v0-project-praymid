"use client"

import { useState, type ReactNode } from "react"
import Link from "next/link"
import {
  Activity,
  ArrowDownToLine,
  ArrowUpRight,
  BadgeCheck,
  ChartCandlestick,
  CheckCircle2,
  CircleHelp,
  Compass,
  Eye,
  EyeOff,
  Gift,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  UserRound,
  Wallet,
} from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Progress } from "@/components/ui/progress"
import { Separator } from "@/components/ui/separator"
import { DashboardFundingPreview } from "@/components/dashboard-funding-preview"
import { ParticipantSessionAtlas } from "@/components/participant-session-atlas"
import { ParticipantMarketOverview } from "@/components/participant-trading-invitation"
import { ParticipantTradePlanningDesk } from "@/components/participant-trade-planning-desk"
import { ParticipantAndroidDownload } from "@/components/participant-android-download"
import { ParticipantLanguageSwitch } from "@/components/participant-language-switch"
import { dashboardText, useDashboardLanguage } from "@/lib/participant-dashboard-language"

interface ParticipantOnboardingDashboardProps {
  displayName: string
  email?: string
  isVerified: boolean
  verificationStatus: string
  accountBalance: number
  accountType: "Standard" | "Funded"
  accountStatus: "Active" | "Frozen" | "Breached"
  balanceResetReason?: string
  bonusBalance: number
  totalEarnings: number
  tradeCount: number
  referralCount: number
  referralEarnings: number
  accountNotice?: ReactNode
  accountOptions?: ReactNode
  onExploreTerminal: () => void
  onAddFunds: () => void
  onHelp: () => void
  onRefresh: () => void
  isRefreshing: boolean
}

function formatDashboardCurrency(value: number) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number.isFinite(value) ? value : 0)
}

function formatDashboardCount(value: number) {
  return Number.isFinite(Number(value)) ? Math.max(0, Math.floor(Number(value))).toLocaleString() : "0"
}

const shortcuts = [
  { href: "/participant/dashboard/activity", icon: Activity, label: "activity", detail: "activityDetail" },
  { href: "/participant/dashboard/payout", icon: ArrowDownToLine, label: "payouts", detail: "payoutsDetail" },
  { href: "/participant/dashboard/profile", icon: UserRound, label: "profile", detail: "profileDetail" },
  { href: "/participant/dashboard/refer", icon: Gift, label: "referrals", detail: "referralsDetail" },
  { href: "/participant/dashboard/predict", icon: Compass, label: "predictions", detail: "predictionsDetail" },
] as const

export function ParticipantOnboardingDashboard({
  displayName,
  email,
  isVerified,
  verificationStatus,
  accountBalance,
  accountType,
  accountStatus,
  balanceResetReason,
  bonusBalance,
  totalEarnings,
  tradeCount,
  referralCount,
  referralEarnings,
  accountNotice,
  accountOptions,
  onExploreTerminal,
  onAddFunds,
  onHelp,
  onRefresh,
  isRefreshing,
}: ParticipantOnboardingDashboardProps) {
  const language = useDashboardLanguage()
  const t = (key: Parameters<typeof dashboardText>[1], values?: Record<string, string>) => dashboardText(language, key, values)
  const [balancesVisible, setBalancesVisible] = useState(true)
  const money = (value: number) => balancesVisible ? formatDashboardCurrency(value) : "••••••"
  const hasFundedWallet = accountBalance > 0
  const readinessChecks = [isVerified, hasFundedWallet, accountStatus === "Active"]
  const readinessScore = Math.round((readinessChecks.filter(Boolean).length / readinessChecks.length) * 100)
  const metrics = [
    { label: t("totalEarnings"), value: money(totalEarnings), detail: t("earningsDetail"), icon: Sparkles, href: "/participant/dashboard/activity" },
    { label: t("executedTrades"), value: formatDashboardCount(tradeCount), detail: t("openTerminal"), icon: ChartCandlestick, href: "/participant/dashboard?view=terminal" },
    { label: t("referralNetwork"), value: formatDashboardCount(referralCount), detail: t("earned", { value: money(referralEarnings) }), icon: Gift, href: "/participant/dashboard/refer" },
    { label: t("bonusBalance"), value: money(bonusBalance), detail: t("promotionalFunds"), icon: Wallet, href: "/participant/dashboard/activity" },
  ]

  return (
    <div dir={language === "ar" ? "rtl" : "ltr"} lang={language} className="participant-home-workspace participant-command-workspace mx-auto flex w-full max-w-7xl flex-col gap-5 px-3 py-5 font-sans sm:px-5 md:gap-6 md:px-7 md:py-8">
      <header className="participant-command-intro">
        <div className="min-w-0">
          <p className="participant-command-label">ELITEFUND / {t("commandCenter")}</p>
          <h1 className="mt-2 text-balance text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">{t("welcome", { name: displayName })}</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">{t("intro")}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <ParticipantLanguageSwitch />
          <Badge variant={accountStatus !== "Active" ? "destructive" : "secondary"}>{t(accountStatus === "Active" ? "active" : accountStatus === "Frozen" ? "frozen" : "breached")}</Badge>
          {verificationStatus && (
            <Badge asChild variant="outline">
              <Link href="/participant/dashboard/profile?tab=verification">
                {isVerified ? <BadgeCheck data-icon="inline-start" aria-hidden="true" /> : <ShieldCheck data-icon="inline-start" aria-hidden="true" />}
                {verificationStatus}
              </Link>
            </Badge>
          )}
        </div>
      </header>

      <div className="participant-command-top-grid">
        <Card className="participant-command-wallet">
          <CardHeader>
            <div className="flex flex-col gap-1">
              <p className="participant-command-label">ACCOUNT OVERVIEW / USDT</p>
              <CardTitle className="flex items-center gap-2 text-lg font-semibold text-foreground">
                <Wallet className="size-5 text-primary" aria-hidden="true" /> {t("usdtWallet")}
              </CardTitle>
            </div>
            <CardAction>
              <Button type="button" variant="ghost" size="icon-sm" aria-label={t(balancesVisible ? "hideBalances" : "showBalances")} aria-pressed={!balancesVisible} onClick={() => setBalancesVisible(!balancesVisible)}>
                {balancesVisible ? <Eye /> : <EyeOff />}
              </Button>
            </CardAction>
          </CardHeader>
          <CardContent className="flex flex-1 flex-col justify-between gap-6">
            <div className="min-w-0">
              <p className="participant-command-balance font-mono" aria-label={balancesVisible ? t("accountBalance", { value: formatDashboardCurrency(accountBalance) }) : t("hiddenBalance")}>{money(accountBalance)}</p>
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <Badge variant="secondary">{t(accountType === "Funded" ? "fundedAccount" : "standardAccount")}</Badge>
              </div>
              {accountType === "Funded" && <p className="mt-3 text-sm leading-6 text-muted-foreground">{t("fundedCapitalNote")}</p>}
              {balanceResetReason && <p role="status" className="mt-4 text-pretty text-sm leading-6 text-muted-foreground">{balanceResetReason}</p>}
            </div>
            <div className="flex flex-wrap gap-2">
              <Button type="button" size="lg" onClick={onExploreTerminal}><ChartCandlestick data-icon="inline-start" aria-hidden="true" />{t("openTerminal")}</Button>
              <Button type="button" size="lg" variant="outline" onClick={onAddFunds}><Plus data-icon="inline-start" aria-hidden="true" />{t("addFunds")}</Button>
              <Button asChild variant="ghost" size="lg"><Link href="/participant/dashboard/payout">{t("withdraw")} <ArrowUpRight data-icon="inline-end" aria-hidden="true" /></Link></Button>
            </div>
          </CardContent>
          <CardFooter className="justify-between gap-3 border-t text-xs text-muted-foreground">
            <span>{t("bonusFunds")}</span>
            <span className="font-mono text-sm font-medium tabular-nums text-foreground">{money(bonusBalance)}</span>
          </CardFooter>
        </Card>
        <ParticipantMarketOverview onExploreTerminal={onExploreTerminal} />
      </div>

      {accountOptions}
      {accountNotice}

      {accountStatus === "Active" && <ParticipantTradePlanningDesk balance={accountBalance} visible={balancesVisible} onAddFunds={onAddFunds} onExploreTerminal={onExploreTerminal} />}

      <section aria-label={t("activityOverview")} className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-sm font-semibold text-foreground">{t("activityOverview")}</h2>
          <Button type="button" variant="ghost" size="sm" onClick={onRefresh} disabled={isRefreshing} aria-label={`${t("refresh")} ${t("activityOverview")}`}>
            <RefreshCw data-icon="inline-start" className={isRefreshing ? "animate-spin" : undefined} aria-hidden="true" />
            {t("refresh")}
          </Button>
        </div>
        <div className="participant-command-metrics" aria-live="polite">
          {metrics.map(({ label, value, detail, icon: Icon, href }) => (
            <Link key={label} href={href} className="group rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary" aria-label={`${label}: ${value}. ${detail}`}>
              <Card className="participant-command-metric h-full transition-colors group-hover:border-primary/50">
                <CardHeader>
                  <CardTitle className="text-sm font-medium text-muted-foreground">{label}</CardTitle>
                  <CardAction><span className="participant-command-icon"><Icon className="size-4" aria-hidden="true" /></span></CardAction>
                </CardHeader>
                <CardContent>
                  <p className="truncate font-mono text-xl font-semibold tracking-tight text-foreground sm:text-2xl" title={value}>{value}</p>
                  <p className="mt-1 text-xs text-muted-foreground">{detail}</p>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      </section>

      <div className="participant-command-grid">
        <Card className="participant-command-actions">
          <CardHeader>
            <CardTitle>{t("quickActions")}</CardTitle>
            <CardDescription>{t("quickDescription")}</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-2 sm:grid-cols-2">
            <button type="button" onClick={onExploreTerminal} className="participant-command-action group">
              <span className="participant-command-icon"><ChartCandlestick className="size-5" aria-hidden="true" /></span>
              <span className="min-w-0 flex-1"><strong>{t("terminal")}</strong><small>{t("chartsOrders")}</small></span>
              <ArrowUpRight className="size-4 text-muted-foreground transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" aria-hidden="true" />
            </button>
            <button type="button" onClick={onAddFunds} className="participant-command-action group">
              <span className="participant-command-icon"><Plus className="size-5" aria-hidden="true" /></span>
              <span className="min-w-0 flex-1"><strong>{t("addFunds")}</strong><small>{t("paymentRoute")}</small></span>
              <ArrowUpRight className="size-4 text-muted-foreground transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" aria-hidden="true" />
            </button>
            <Link href="/participant/dashboard/payout" className="participant-command-action group">
              <span className="participant-command-icon"><ArrowDownToLine className="size-5" aria-hidden="true" /></span>
              <span className="min-w-0 flex-1"><strong>{t("requestPayout")}</strong><small>{t("withdrawTrack")}</small></span>
              <ArrowUpRight className="size-4 text-muted-foreground transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" aria-hidden="true" />
            </Link>
            <Link href="/participant/dashboard/predict" className="participant-command-action group participant-command-action-featured">
              <span className="participant-command-icon"><Compass className="size-5" aria-hidden="true" /></span>
              <span className="min-w-0 flex-1"><strong>{t("marketPredictions")}</strong><small>{t("opportunities")}</small></span>
              <ArrowUpRight className="size-4 text-muted-foreground transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" aria-hidden="true" />
            </Link>
          </CardContent>
        </Card>

        <Card className="participant-command-readiness">
          <CardHeader>
            <CardTitle>{t("readiness")}</CardTitle>
            <CardDescription>{t("readinessDescription")}</CardDescription>
            <CardAction><Badge variant="secondary">{readinessScore}%</Badge></CardAction>
          </CardHeader>
          <CardContent className="flex flex-col gap-5">
            <Progress value={readinessScore} aria-label={`${t("readiness")} ${readinessScore}%`} />
            <div className="flex flex-col gap-1">
              <Link href="/participant/dashboard/profile" className="participant-command-check">
                {isVerified ? <CheckCircle2 className="size-4 text-primary" aria-hidden="true" /> : <ShieldCheck className="size-4 text-muted-foreground" aria-hidden="true" />}
                <span><strong>{t("identity")}</strong><small>{t(isVerified ? "completed" : "actionRequired")}</small></span>
                <ArrowUpRight className="size-4 text-muted-foreground" aria-hidden="true" />
              </Link>
              <Separator />
              <button type="button" onClick={onAddFunds} className="participant-command-check text-left">
                {hasFundedWallet ? <CheckCircle2 className="size-4 text-primary" aria-hidden="true" /> : <Wallet className="size-4 text-muted-foreground" aria-hidden="true" />}
                <span><strong>{t("availableBalance")}</strong><small>{t(hasFundedWallet ? "walletFunded" : "addWhenReady")}</small></span>
                <ArrowUpRight className="size-4 text-muted-foreground" aria-hidden="true" />
              </button>
              <Separator />
              <div className="participant-command-check">
                {accountStatus === "Active" ? <CheckCircle2 className="size-4 text-primary" aria-hidden="true" /> : <ShieldCheck className="size-4 text-muted-foreground" aria-hidden="true" />}
                <span><strong>{t("accountStatusLabel")}</strong><small>{t(accountStatus === "Active" ? "active" : accountStatus === "Frozen" ? "frozen" : "breached")}</small></span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <section aria-labelledby="dashboard-shortcuts-title" className="flex flex-col gap-3">
        <div className="flex items-end justify-between gap-3">
          <div><p className="participant-home-eyebrow">{t("workspace")}</p><h2 id="dashboard-shortcuts-title" className="mt-1 text-lg font-semibold tracking-tight text-foreground">{t("everything")}</h2></div>
          <span className="hidden text-xs text-muted-foreground sm:inline">{t("frequentPages")}</span>
        </div>
        <div className="participant-command-shortcuts">
          {shortcuts.map(({ href, icon: Icon, label, detail }) => (
            <Link key={href} href={href} className="participant-command-shortcut group">
              <span className="participant-command-icon"><Icon className="size-5" aria-hidden="true" /></span>
              <span className="min-w-0 flex-1"><strong>{t(label)}</strong><small>{t(detail)}</small></span>
              <span className="participant-command-shortcut-arrow" aria-hidden="true"><ArrowUpRight /></span>
            </Link>
          ))}
          <button type="button" onClick={onHelp} className="participant-command-shortcut group text-left">
            <span className="participant-command-icon"><CircleHelp className="size-5" aria-hidden="true" /></span>
            <span className="min-w-0 flex-1"><strong>{t("helpCenter")}</strong><small>{t("helpDetail")}</small></span>
            <span className="participant-command-shortcut-arrow" aria-hidden="true"><ArrowUpRight /></span>
          </button>
        </div>
      </section>

      <section aria-label="More from your workspace" className="flex flex-col gap-4 border-t border-border pt-6">
        <div>
          <p className="participant-command-label">BEYOND THE OVERVIEW</p>
          <h2 className="mt-2 text-xl font-semibold tracking-tight text-foreground">Explore your trading workspace</h2>
        </div>
        <ParticipantSessionAtlas />
        {accountType === "Standard" && accountStatus === "Active" && (
          <DashboardFundingPreview balance={accountBalance} visible={balancesVisible} />
        )}
        <ParticipantAndroidDownload />
      </section>

      <footer className="flex flex-col gap-2 border-t border-border pt-5 text-xs leading-5 text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
        <p>{t("riskNote")}</p>
        {email && <span className="max-w-full truncate" title={email}>{email}</span>}
      </footer>
    </div>
  )
}
