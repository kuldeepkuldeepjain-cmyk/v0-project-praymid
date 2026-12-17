"use client"

import { useEffect, useState, useSyncExternalStore } from "react"
import { usePathname, useSearchParams } from "next/navigation"
import Link from "next/link"
import { ArrowDown, ArrowUp, Bell, ChevronDown, CircleHelp, Clock3, Gift, Home, LayoutGrid, PlusCircle, Settings2, Sparkles, TrendingUp, User, Wallet, X } from "lucide-react"
import { cn } from "@/lib/utils"
import { dashboardText, useDashboardLanguage } from "@/lib/participant-dashboard-language"

const profileHref = "/participant/dashboard/profile"

const navItems = [
  { href: "/participant/dashboard", icon: Home, label: "overview", shortLabel: "home", group: "Workspace" },
  { href: "/participant/dashboard?view=terminal", icon: TrendingUp, label: "terminal", shortLabel: "terminalShort", group: "Workspace" },
  { href: "/participant/dashboard/plans", icon: LayoutGrid, label: "plans", shortLabel: "plans", group: "Workspace" },
  { href: "/participant/dashboard/predict", icon: Sparkles, label: "prediction", shortLabel: "predict", group: "Workspace" },
  { href: profileHref, icon: User, label: "profile", shortLabel: "profile", group: "Account" },
  { href: "/participant/dashboard/contribute", icon: PlusCircle, label: "addFunds", shortLabel: "fund", group: "Account" },
  { href: "/participant/dashboard/payout", icon: Wallet, label: "payouts", shortLabel: "payout", group: "Account" },
  { href: "/participant/dashboard/refer", icon: Gift, label: "referrals", shortLabel: "refer", group: "Account" },
] as const

const navigationGroups = ["Workspace", "Account"] as const

const dockItems = [
  { id: "trade", href: "/participant/dashboard?view=terminal", label: "Trade", icon: TrendingUp },
  { id: "markets", href: "/participant/dashboard/predict", label: "Markets", icon: Sparkles },
  { id: "wallet", href: "/participant/dashboard/add-funds", label: "Wallet", icon: Wallet },
  { id: "history", href: "/participant/dashboard/activity", label: "History", icon: Clock3 },
  { id: "profile", href: profileHref, label: "Profile", icon: User },
] as const

const quickActions = [
  { label: "Add funds", href: "/participant/dashboard/add-funds", icon: PlusCircle },
  { label: "Withdraw", href: "/participant/dashboard/payout", icon: Wallet },
  { label: "Watchlist", href: "/participant/dashboard?view=terminal#watchlist", icon: Sparkles },
  { label: "Open positions", href: "/participant/dashboard?view=terminal", icon: TrendingUp },
  { label: "Notifications", href: "/participant/dashboard/settings/notifications", icon: Bell },
  { label: "Support", href: "/participant/dashboard/settings/help", icon: CircleHelp },
] as const

const DOCK_ORDER_KEY = "elitefund-shortcut-dock-order"
const DOCK_ORDER_EVENT = "elitefund:dock-order-change"
const NOTIFICATION_COUNT_EVENT = "elitefund:unread-notification-count"
const DEFAULT_DOCK_ORDER = dockItems.map((item) => item.id)
const DEFAULT_DOCK_ORDER_SNAPSHOT = JSON.stringify(DEFAULT_DOCK_ORDER)

const getDockOrderSnapshot = () => {
  try {
    const stored = window.localStorage.getItem(DOCK_ORDER_KEY)
    if (!stored) return DEFAULT_DOCK_ORDER_SNAPSHOT
    const parsed: unknown = JSON.parse(stored)
    if (!Array.isArray(parsed)) return DEFAULT_DOCK_ORDER_SNAPSHOT
    const knownIds = new Set<string>(DEFAULT_DOCK_ORDER)
    const validIds = parsed.filter((id): id is string => typeof id === "string" && knownIds.has(id))
    return JSON.stringify([...new Set(validIds), ...DEFAULT_DOCK_ORDER.filter((id) => !validIds.includes(id))])
  } catch {
    return DEFAULT_DOCK_ORDER_SNAPSHOT
  }
}

const subscribeToDockOrder = (callback: () => void) => {
  window.addEventListener(DOCK_ORDER_EVENT, callback)
  window.addEventListener("storage", callback)
  return () => {
    window.removeEventListener(DOCK_ORDER_EVENT, callback)
    window.removeEventListener("storage", callback)
  }
}

const getServerDockOrderSnapshot = () => DEFAULT_DOCK_ORDER_SNAPSHOT

const subscribeToHydration = () => () => undefined
const getHydrationSnapshot = () => true
const getServerHydrationSnapshot = () => false

export function DashboardHeartbeat() {
  useEffect(() => {
    let cancelled = false
    const sendHeartbeat = () => {
      if (cancelled || document.visibilityState !== "visible") return
      void fetch("/api/participant/update-last-seen", {
        method: "POST",
        cache: "no-store",
        credentials: "include",
      }).catch(() => {})
    }

    sendHeartbeat()
    const interval = window.setInterval(sendHeartbeat, 30_000)

    return () => {
      cancelled = true
      window.clearInterval(interval)
    }
  }, [])

  return null
}

export function DesktopDashboardNavigation() {
  const language = useDashboardLanguage()
  const t = (key: Parameters<typeof dashboardText>[1]) => dashboardText(language, key)
  const pathname = usePathname() ?? ""
  const searchParams = useSearchParams()
  const [isMobileNavigationVisible, setIsMobileNavigationVisible] = useState(true)
  const isHydrated = useSyncExternalStore(
    subscribeToHydration,
    getHydrationSnapshot,
    getServerHydrationSnapshot,
  )
  const dockOrder = JSON.parse(useSyncExternalStore(subscribeToDockOrder, getDockOrderSnapshot, getServerDockOrderSnapshot)) as string[]
  const [isQuickActionsOpen, setIsQuickActionsOpen] = useState(false)
  const [isCustomizingDock, setIsCustomizingDock] = useState(false)
  const [unreadNotificationCount, setUnreadNotificationCount] = useState(0)

  useEffect(() => {
    const updateUnreadCount = (event: Event) => {
      const count = (event as CustomEvent<number>).detail
      if (Number.isFinite(count)) setUnreadNotificationCount(Math.max(0, count))
    }
    window.addEventListener(NOTIFICATION_COUNT_EVENT, updateUnreadCount)
    return () => window.removeEventListener(NOTIFICATION_COUNT_EVENT, updateUnreadCount)
  }, [])

  const terminalActive = pathname === "/participant/dashboard" && searchParams.get("view") === "terminal"

  const isActive = (href: string) => {
    if (!isHydrated) return false
    if (href === "/participant/dashboard?view=terminal") {
      return pathname === "/participant/dashboard" && searchParams.get("view") === "terminal"
    }
    if (href === "/participant/dashboard") {
      return pathname === href && searchParams.get("view") !== "terminal"
    }
    return pathname === href || pathname.startsWith(`${href}/`)
  }

  const moveDockItem = (id: string, direction: -1 | 1) => {
    const from = dockOrder.indexOf(id)
    const to = from + direction
    if (from < 0 || to < 0 || to >= dockOrder.length) return
    const next = [...dockOrder]
    ;[next[from], next[to]] = [next[to], next[from]]
    try {
      window.localStorage.setItem(DOCK_ORDER_KEY, JSON.stringify(next))
      window.dispatchEvent(new Event(DOCK_ORDER_EVENT))
    } catch {
      // Keep the current ordering unchanged when browser storage is unavailable.
    }
  }

  const triggerHaptic = () => {
    if (typeof navigator !== "undefined" && "vibrate" in navigator) navigator.vibrate?.(8)
  }

  return (
    <>
      <div
        id="participant-mobile-navigation"
        data-participant-mobile-navigation
        className={cn("fixed inset-x-0 bottom-0 z-50 mx-auto w-full max-w-2xl px-3 pb-[max(0.65rem,env(safe-area-inset-bottom))] lg:hidden", (!isMobileNavigationVisible || terminalActive) && "hidden")}
      >
        {isQuickActionsOpen ? (
          <section
            id="participant-quick-actions"
            aria-label="Quick actions"
            className="mb-3 overflow-hidden rounded-2xl border p-3 shadow-[0_20px_55px_rgba(0,0,0,0.55)] backdrop-blur-2xl"
            style={{ background: "color-mix(in srgb, #07111f 94%, transparent)", borderColor: "rgba(198,168,107,0.28)" }}
          >
            <div className="mb-2 flex items-center justify-between gap-2 px-1">
              <h2 className="text-xs font-bold uppercase tracking-[0.14em] text-[color:var(--terminal-graphite-muted)]">Quick actions</h2>
              <button type="button" onClick={() => setIsCustomizingDock((value) => !value)} className="inline-flex min-h-10 items-center gap-2 rounded-lg px-2 text-xs font-semibold text-[#d4bf8a] transition hover:bg-white/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c6a86b]" aria-expanded={isCustomizingDock}>
                <Settings2 className="size-4" aria-hidden="true" />{isCustomizingDock ? "Done" : "Reorder dock"}
              </button>
            </div>
            {isCustomizingDock ? (
              <ul className="flex flex-col gap-1" aria-label="Reorder main shortcuts">
                {dockOrder.map((id, index) => {
                  const item = dockItems.find((entry) => entry.id === id)
                  if (!item) return null
                  return (
                    <li key={id} className="flex min-h-11 items-center gap-2 rounded-lg px-2 text-sm text-[color:var(--terminal-graphite-text)]">
                      <item.icon className="size-4 text-[#d4bf8a]" aria-hidden="true" />
                      <span className="min-w-0 flex-1">{item.label}</span>
                      <button type="button" onClick={() => moveDockItem(id, -1)} disabled={index === 0} aria-label={`Move ${item.label} earlier`} className="inline-flex size-10 items-center justify-center rounded-lg text-[color:var(--terminal-graphite-muted)] hover:bg-white/5 hover:text-[#d4bf8a] disabled:opacity-35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c6a86b]"><ArrowUp className="size-4" aria-hidden="true" /></button>
                      <button type="button" onClick={() => moveDockItem(id, 1)} disabled={index === dockOrder.length - 1} aria-label={`Move ${item.label} later`} className="inline-flex size-10 items-center justify-center rounded-lg text-[color:var(--terminal-graphite-muted)] hover:bg-white/5 hover:text-[#d4bf8a] disabled:opacity-35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c6a86b]"><ArrowDown className="size-4" aria-hidden="true" /></button>
                    </li>
                  )
                })}
              </ul>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                {quickActions.map(({ label, href, icon: Icon }) => (
                  <Link key={label} href={href} onClick={() => { setIsQuickActionsOpen(false); triggerHaptic() }} className="flex min-h-12 items-center gap-2 rounded-xl border border-white/5 bg-white/[0.035] px-3 text-sm font-medium text-[color:var(--terminal-graphite-text)] transition hover:border-[#c6a86b]/35 hover:bg-white/[0.07] hover:text-[#e0c98d] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c6a86b]">
                    <Icon className="size-4 shrink-0 text-[#d4bf8a]" aria-hidden="true" />{label}
                    {label === "Notifications" && unreadNotificationCount > 0 ? <span className="ml-auto min-w-5 rounded-full bg-[#c6a86b] px-1.5 text-center text-[10px] font-bold leading-5 text-[#09111d]">{unreadNotificationCount > 99 ? "99+" : unreadNotificationCount}</span> : null}
                  </Link>
                ))}
              </div>
            )}
            {!isCustomizingDock ? (
              <button type="button" onClick={() => { setIsMobileNavigationVisible(false); setIsQuickActionsOpen(false) }} className="mt-2 flex min-h-10 w-full items-center justify-center gap-2 rounded-lg text-xs font-medium text-[color:var(--terminal-graphite-muted)] transition hover:bg-white/5 hover:text-[#e0c98d] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c6a86b]">
                <ChevronDown className="size-4" aria-hidden="true" />Hide dock
              </button>
            ) : null}
          </section>
        ) : null}

        <nav
          aria-label={t("mobileNav")}
          className="flex min-h-[4.35rem] items-center gap-1 rounded-2xl border p-1.5 shadow-[0_14px_40px_rgba(0,0,0,0.46)] backdrop-blur-2xl"
          style={{ background: "color-mix(in srgb, #07111f 94%, transparent)", borderColor: "rgba(198,168,107,0.25)", boxShadow: "0 14px 40px rgba(0,0,0,.46), inset 0 1px rgba(255,255,255,.04)" }}
        >
          {dockOrder.map((id) => {
            const item = dockItems.find((entry) => entry.id === id)
            if (!item) return null
            const active = isActive(item.href)
            const Icon = item.icon
            return (
              <Link
                key={id}
                href={item.href}
                aria-current={active ? "page" : undefined}
                onClick={triggerHaptic}
                className="group relative flex min-h-12 min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-xl px-1 text-center transition duration-200 hover:bg-white/[0.04] active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c6a86b]"
                style={{ color: active ? "#e0c98d" : "var(--terminal-graphite-muted)" }}
              >
                <Icon className={cn("size-5 transition-transform duration-200 group-hover:-translate-y-0.5", active && "drop-shadow-[0_0_9px_rgba(224,201,141,.46)]")} aria-hidden="true" />
                <span className="w-full truncate text-[10px] font-semibold tracking-wide">{item.label}</span>
                {active ? <span aria-hidden="true" className="absolute inset-x-3 bottom-0 h-0.5 rounded-full bg-[#c6a86b] shadow-[0_0_10px_rgba(198,168,107,.6)]" /> : null}
              </Link>
            )
          })}
          <button type="button" onClick={() => { setIsQuickActionsOpen((value) => !value); setIsCustomizingDock(false); triggerHaptic() }} aria-label={isQuickActionsOpen ? "Close quick actions" : "Open quick actions"} aria-expanded={isQuickActionsOpen} aria-controls="participant-quick-actions" className="relative flex min-h-12 min-w-12 flex-col items-center justify-center gap-1 rounded-xl px-1 text-[color:var(--terminal-graphite-muted)] transition hover:bg-white/[0.04] hover:text-[#e0c98d] active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c6a86b]">
            {isQuickActionsOpen ? <X className="size-5" aria-hidden="true" /> : <LayoutGrid className="size-5" aria-hidden="true" />}
            <span className="text-[10px] font-semibold">More</span>
            {unreadNotificationCount > 0 && !isQuickActionsOpen ? <span aria-label={`${unreadNotificationCount} unread notifications`} className="absolute right-1 top-1 size-2 rounded-full bg-[#e0c98d] shadow-[0_0_8px_rgba(224,201,141,.8)]" /> : null}
          </button>
        </nav>
        <div className="sr-only" aria-live="polite">{unreadNotificationCount > 0 ? `${unreadNotificationCount} unread notifications` : ""}</div>
      </div>
      {!isMobileNavigationVisible && !terminalActive ? (
        <button
          type="button"
          onClick={() => setIsMobileNavigationVisible(true)}
          aria-label={t("showShortcuts")}
          aria-controls="participant-mobile-navigation"
          aria-expanded={isMobileNavigationVisible}
          data-participant-mobile-shortcuts
          className="fixed bottom-[max(0.75rem,env(safe-area-inset-bottom))] right-3 z-50 inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-sm font-semibold text-[color:var(--terminal-graphite-text)] shadow-[0_12px_32px_rgba(0,0,0,0.32)] backdrop-blur-xl transition hover:border-[#c6a86b] hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c6a86b] lg:hidden"
          style={{ background: "color-mix(in srgb, #07111f 94%, transparent)", borderColor: "rgba(198,168,107,0.3)" }}
        >
          <LayoutGrid className="size-4" aria-hidden="true" />{t("shortcuts")}
        </button>
      ) : null}

      <aside
        dir={language === "ar" ? "rtl" : "ltr"}
        lang={language}
        aria-label={t("sideRail")}
        className="hidden h-full w-60 shrink-0 flex-col border-r xl:w-64 lg:flex"
        style={{ background: "var(--terminal-graphite-surface)", borderColor: "var(--terminal-graphite-border)" }}
      >
        <div className="px-4 py-5">
          <Link href="/participant/dashboard" aria-label="EliteFund dashboard home" className="flex items-center gap-3 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--brand-primary)]">
            <span
              className="flex size-10 shrink-0 items-center justify-center rounded-xl border text-sm font-black tracking-tight"
              style={{
                color: "var(--brand-primary)",
                background: "color-mix(in srgb, var(--brand-primary) 12%, var(--terminal-graphite-surface-2))",
                borderColor: "color-mix(in srgb, var(--brand-primary) 28%, var(--terminal-graphite-border))",
              }}
            >
              EF
            </span>
            <span className="min-w-0">
              <span className="block truncate text-sm font-bold tracking-wide text-[color:var(--terminal-graphite-text)]">EliteFund</span>
              <span className="mt-0.5 block truncate text-sm text-[color:var(--terminal-graphite-muted)]">{t("memberWorkspace")}</span>
            </span>
          </Link>
        </div>

        <nav aria-label={t("dashboardNav")} className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto px-3 py-4">
          {navigationGroups.map((group) => (
            <div key={group} className="flex flex-col gap-2">
              <p className="px-3 text-sm font-bold uppercase tracking-[0.16em] text-[color:var(--terminal-graphite-muted)]">{t(group === "Workspace" ? "workspace" : "account")}</p>
              <div className="flex flex-col gap-1">
                {navItems.filter((item) => item.group === group && item.href !== profileHref).map((item) => {
                  const active = isActive(item.href)
                  const featured = item.href === "/participant/dashboard/contribute"
                  const Icon = item.icon

                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      className="group flex min-h-11 items-center gap-3 rounded-xl border px-3 py-2 text-sm font-semibold transition hover:brightness-125 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--brand-primary)]"
                      style={active ? {
                        background: "color-mix(in srgb, var(--brand-primary) 12%, var(--terminal-graphite-surface))",
                        borderColor: "color-mix(in srgb, var(--brand-primary) 34%, var(--terminal-graphite-border))",
                        color: "var(--brand-primary)",
                      } : featured ? {
                        background: "color-mix(in srgb, var(--brand-primary) 6%, var(--terminal-graphite-surface-2))",
                        borderColor: "color-mix(in srgb, var(--brand-primary) 22%, var(--terminal-graphite-border))",
                        color: "var(--brand-primary)",
                      } : {
                        background: "transparent",
                        borderColor: "transparent",
                        color: "var(--terminal-graphite-muted)",
                      }}
                    >
                      <Icon className="size-5 shrink-0" aria-hidden="true" />
                      <span className="min-w-0 flex-1 truncate">{t(item.label)}</span>
                    </Link>
                  )
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="border-t p-3" style={{ borderColor: "var(--terminal-graphite-border)" }}>
          <Link
            href={profileHref}
            aria-current={isActive(profileHref) ? "page" : undefined}
            className="flex min-h-14 items-center gap-3 rounded-xl border p-3 transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--brand-primary)]"
            style={isActive(profileHref) ? {
              background: "color-mix(in srgb, var(--brand-primary) 12%, var(--terminal-graphite-surface))",
              borderColor: "color-mix(in srgb, var(--brand-primary) 34%, var(--terminal-graphite-border))",
              color: "var(--brand-primary)",
            } : {
              background: "var(--terminal-graphite-surface-2)",
              borderColor: "var(--terminal-graphite-border)",
              color: "var(--terminal-graphite-text)",
            }}
          >
            <User className="size-5 shrink-0" aria-hidden="true" />
            <span className="min-w-0">
              <span className="block truncate text-sm font-semibold">{t("profileSettings")}</span>
              <span className="mt-0.5 block truncate text-sm text-[color:var(--terminal-graphite-muted)]">{t("personalSecurity")}</span>
            </span>
          </Link>
        </div>
      </aside>
    </>
  )
}
