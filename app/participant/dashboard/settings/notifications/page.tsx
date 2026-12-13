"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { ArrowLeft, Bell, CheckCircle2, DollarSign, Loader2, Megaphone, TrendingUp, Users } from "lucide-react"
import { useToast } from "@/hooks/use-toast"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Switch } from "@/components/ui/switch"
import { isParticipantAuthenticated } from "@/lib/auth"

interface NotificationSettings {
  contributions: boolean
  payouts: boolean
  referrals: boolean
  predictions: boolean
  announcements: boolean
}

const DEFAULT_SETTINGS: NotificationSettings = {
  contributions: true,
  payouts: true,
  referrals: true,
  predictions: false,
  announcements: true,
}

const notificationOptions = [
  { key: "contributions", icon: DollarSign, label: "Contribution confirmations", description: "Updates about submitted contributions." },
  { key: "payouts", icon: DollarSign, label: "Payout alerts", description: "Updates about payout requests and reviews." },
  { key: "referrals", icon: Users, label: "Referral notifications", description: "Updates about activity linked to your referral code." },
  { key: "predictions", icon: TrendingUp, label: "Prediction results", description: "Updates about completed prediction markets." },
  { key: "announcements", icon: Megaphone, label: "Platform announcements", description: "Product and account notices from EliteFund." },
] as const

export default function NotificationsPage() {
  const router = useRouter()
  const { toast } = useToast()
  const [mounted, setMounted] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [settings, setSettings] = useState<NotificationSettings>(DEFAULT_SETTINGS)
  const isAuthenticated = isParticipantAuthenticated()
  const enabledCount = Object.values(settings).filter(Boolean).length

  useEffect(() => {
    setMounted(true)
    if (!isAuthenticated) {
      router.replace("/participant/login")
      return
    }

    try {
      const savedSettings = localStorage.getItem("notificationSettings")
      if (!savedSettings) return
      const parsed: unknown = JSON.parse(savedSettings)
      if (typeof parsed !== "object" || parsed === null) throw new Error("Invalid saved preferences")
      const values = parsed as Record<string, unknown>
      setSettings({
        contributions: typeof values.contributions === "boolean" ? values.contributions : DEFAULT_SETTINGS.contributions,
        payouts: typeof values.payouts === "boolean" ? values.payouts : DEFAULT_SETTINGS.payouts,
        referrals: typeof values.referrals === "boolean" ? values.referrals : DEFAULT_SETTINGS.referrals,
        predictions: typeof values.predictions === "boolean" ? values.predictions : DEFAULT_SETTINGS.predictions,
        announcements: typeof values.announcements === "boolean" ? values.announcements : DEFAULT_SETTINGS.announcements,
      })
    } catch {
      setSettings(DEFAULT_SETTINGS)
    }
  }, [router, isAuthenticated])

  const saveSettings = async (nextSettings: NotificationSettings, description: string) => {
    setIsLoading(true)
    try {
      localStorage.setItem("notificationSettings", JSON.stringify(nextSettings))
      setSettings(nextSettings)
      toast({ title: "Saved on this device", description })
    } catch {
      toast({ title: "Could not save preferences", description: "Check browser storage settings and try again.", variant: "destructive" })
    } finally {
      setIsLoading(false)
    }
  }

  const handleToggle = (key: keyof NotificationSettings, value: boolean) => {
    void saveSettings({ ...settings, [key]: value }, "Your on-device preferences were updated.")
  }

  const handleSetAll = (value: boolean) => {
    const nextSettings: NotificationSettings = {
      contributions: value,
      payouts: value,
      referrals: value,
      predictions: value,
      announcements: value,
    }
    void saveSettings(nextSettings, value ? "All on-device preferences are enabled." : "All on-device preferences are disabled.")
  }

  if (!mounted) {
    return (
      <div className="participant-home-workspace flex min-h-dvh items-center justify-center bg-background text-foreground" role="status">
        <Loader2 aria-hidden="true" className="size-5 animate-spin text-primary" />
        <span className="sr-only">Loading notification preferences</span>
      </div>
    )
  }

  return (
    <div className="participant-home-workspace min-h-dvh bg-background pb-24 font-sans text-foreground">
      <header className="sticky top-0 z-40 border-b border-border bg-background/95 backdrop-blur">
        <div className="mx-auto flex max-w-3xl items-center gap-3 px-4 py-3 sm:px-8">
          <Button asChild variant="ghost" size="icon" className="size-11 shrink-0">
            <Link href="/participant/dashboard/profile" aria-label="Back to profile"><ArrowLeft aria-hidden="true" /></Link>
          </Button>
          <div>
            <p className="text-xs font-medium uppercase tracking-[0.16em] text-primary">Account settings</p>
            <h1 className="text-lg font-semibold">Notifications</h1>
          </div>
        </div>
      </header>

      <main className="mx-auto flex max-w-3xl flex-col gap-6 px-4 py-6 sm:px-8">
        <Card className="border-primary/25 bg-card shadow-none">
          <CardContent className="flex flex-col gap-4 p-5">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-medium text-muted-foreground">On-device preferences</p>
                <p className="mt-1 text-2xl font-semibold tabular-nums">{enabledCount} of {notificationOptions.length} enabled</p>
              </div>
              <div className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <Bell aria-hidden="true" className="size-5" />
              </div>
            </div>
            <div className="flex gap-1" aria-hidden="true">
              {Object.values(settings).map((enabled, index) => (
                <span key={index} className={`h-1.5 flex-1 rounded-full ${enabled ? "bg-primary" : "bg-muted"}`} />
              ))}
            </div>
          </CardContent>
        </Card>

        <Card className="border-border bg-card shadow-none">
          <CardContent className="flex flex-col gap-4 p-5">
            <div>
              <h2 className="font-semibold">Notification preferences</h2>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">Choose which notification categories you want to keep enabled on this device.</p>
            </div>

            <div className="flex flex-col gap-3">
              {notificationOptions.map((option) => {
                const Icon = option.icon
                return (
                  <div key={option.key} className={`flex items-center justify-between gap-4 rounded-xl border p-4 transition-colors ${settings[option.key] ? "border-primary/30 bg-primary/5" : "border-border bg-background"}`}>
                    <div className="flex min-w-0 items-start gap-3">
                      <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                        <Icon aria-hidden="true" className="size-5" />
                      </span>
                      <span className="flex min-w-0 flex-col gap-1">
                        <span className="text-sm font-medium">{option.label}</span>
                        <span className="text-sm leading-relaxed text-muted-foreground">{option.description}</span>
                      </span>
                    </div>
                    <Switch
                      checked={settings[option.key]}
                      onCheckedChange={(value) => handleToggle(option.key, value)}
                      disabled={isLoading}
                      aria-label={option.label}
                    />
                  </div>
                )
              })}
            </div>

            <p className="text-sm leading-relaxed text-muted-foreground" role="note">These preferences are saved in this browser only. They do not change server-side notification delivery or sync to other devices.</p>
            {isLoading ? <p className="flex items-center gap-2 text-sm text-primary" role="status"><Loader2 aria-hidden="true" className="size-4 animate-spin" />Saving on this device…</p> : null}
          </CardContent>
        </Card>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Button type="button" variant="outline" className="min-h-11 border-primary/30 text-primary hover:bg-primary/10" onClick={() => handleSetAll(true)} disabled={isLoading}>
            <CheckCircle2 data-icon="inline-start" />Enable all
          </Button>
          <Button type="button" variant="outline" className="min-h-11 border-destructive/30 text-destructive hover:bg-destructive/10" onClick={() => handleSetAll(false)} disabled={isLoading}>
            <Bell data-icon="inline-start" />Disable all
          </Button>
        </div>
      </main>
    </div>
  )
}
