"use client"

import { Globe2 } from "lucide-react"
import { dashboardLanguages, dashboardText, setDashboardLanguage, useDashboardLanguage, type DashboardLanguage } from "@/lib/participant-dashboard-language"

export function ParticipantLanguageSwitch() {
  const language = useDashboardLanguage()

  return (
    <label className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-xl border border-border bg-card px-2 text-sm text-foreground focus-within:ring-2 focus-within:ring-primary">
      <Globe2 className="size-4 shrink-0 text-primary" aria-hidden="true" />
      <span className="sr-only">{dashboardText(language, "language")}</span>
      <select
        value={language}
        onChange={(event) => setDashboardLanguage(event.target.value as DashboardLanguage)}
        aria-label={dashboardText(language, "language")}
        className="max-w-28 cursor-pointer bg-transparent py-2 text-sm font-medium text-foreground outline-none"
      >
        {dashboardLanguages.map(({ code, name }) => (
          <option key={code} value={code} className="bg-card text-foreground" lang={code}>{name}</option>
        ))}
      </select>
    </label>
  )
}
