"use client"

import Image from "next/image"
import Link from "next/link"
import { ArrowUpRight, ChartCandlestick, Radar, Sparkles } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { dashboardText, useDashboardLanguage } from "@/lib/participant-dashboard-language"

interface ParticipantDashboardHeroProps {
  displayName: string
  isChallenge?: boolean
  onExploreTerminal: () => void
}

export function ParticipantDashboardHero({ displayName, isChallenge = false, onExploreTerminal }: ParticipantDashboardHeroProps) {
  const language = useDashboardLanguage()
  const t = (key: Parameters<typeof dashboardText>[1], values?: Record<string, string>) => dashboardText(language, key, values)

  return (
    <section dir={language === "ar" ? "rtl" : "ltr"} lang={language} className="participant-command-hero relative" aria-labelledby="participant-welcome-title">
      <Image src="/images/dashboard-vault.png" alt="" fill priority sizes="(min-width: 1280px) 800px, (min-width: 900px) 65vw, 100vw" className="participant-command-hero-art" />
      <div className="participant-command-hero-copy">
        <Badge variant="secondary" className="participant-command-hero-badge">
          <Radar data-icon="inline-start" aria-hidden="true" />
          {t(isChallenge ? "evaluationWorkspace" : "marketsReady")}
        </Badge>
        <div className="flex max-w-xl flex-col gap-3">
          <p className="text-sm text-muted-foreground">{isChallenge ? t("challengeAccount") : t("tradingFor", { name: displayName })}</p>
          <h2 id="participant-welcome-title" className="text-balance text-3xl font-semibold leading-tight tracking-tight text-foreground sm:text-4xl lg:text-5xl">
            {t(isChallenge ? "challengeFirst" : "heroFirst")}<br />
            <span className="text-primary">{t(isChallenge ? "challengeSecond" : "heroSecond")}</span>
          </h2>
          <p className="max-w-md text-pretty text-sm leading-6 text-muted-foreground">
            {t(isChallenge ? "challengeDescription" : "heroDescription")}
          </p>
        </div>
        <div className="participant-command-hero-actions">
          <Button type="button" size="lg" onClick={onExploreTerminal} className="participant-vault-action participant-terminal-cta rounded-xl">
            <ChartCandlestick data-icon="inline-start" aria-hidden="true" />
            {t("openTerminal")}
            <ArrowUpRight data-icon="inline-end" />
          </Button>
          {!isChallenge && (
            <Button asChild size="lg" variant="outline" className="participant-vault-action participant-prediction-cta rounded-xl">
              <Link href="/participant/dashboard/predict">
                <Sparkles data-icon="inline-start" aria-hidden="true" />
                {t("predictions")}
                <ArrowUpRight data-icon="inline-end" />
              </Link>
            </Button>
          )}
        </div>
      </div>
    </section>
  )
}
