"use client"

import Image from "next/image"
import { ArrowUpRight, Download, Smartphone } from "lucide-react"
import { Button } from "@/components/ui/button"

export function ParticipantAndroidDownload() {
  return (
    <section aria-labelledby="participant-app-heading" className="relative isolate flex flex-col overflow-hidden rounded-3xl border border-primary/30 bg-card text-card-foreground shadow-xl shadow-primary/5 md:flex-row md:items-center md:justify-between">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-primary/60" aria-hidden="true" />
      <div className="flex min-w-0 flex-1 items-start gap-4 p-5 sm:gap-5 sm:p-7">
        <div className="relative flex size-16 shrink-0 items-center justify-center rounded-2xl border border-primary/25 bg-background p-2 shadow-lg shadow-primary/10 sm:size-20">
          <Image src="/icons/icon-192x192.png" alt="" width={64} height={64} className="size-full rounded-xl object-cover" />
        </div>
        <div className="flex min-w-0 flex-col gap-2">
          <p className="flex items-center gap-2 font-mono text-xs font-semibold uppercase tracking-widest text-primary"><Smartphone className="size-4" aria-hidden="true" /> EliteFund on your device</p>
          <h2 id="participant-app-heading" className="text-balance text-xl font-semibold tracking-tight text-foreground sm:text-2xl">Your trading desk. One tap away.</h2>
          <p className="max-w-xl text-pretty text-sm leading-6 text-muted-foreground">Add EliteFund to your home screen for quick access to your dashboard, charts, and account. No app store needed.</p>
        </div>
      </div>
      <div className="flex shrink-0 flex-col gap-2 border-t border-border bg-primary/5 p-5 sm:p-7 md:items-center md:border-t-0 md:border-l">
        <Button type="button" size="lg" className="min-h-12 rounded-xl px-6 font-semibold shadow-md shadow-primary/15" onClick={() => window.dispatchEvent(new Event("elitefund:open-install"))}>
          <Download data-icon="inline-start" aria-hidden="true" /> Get the app <ArrowUpRight data-icon="inline-end" aria-hidden="true" />
        </Button>
        <p className="text-center text-xs text-muted-foreground">Android · iPhone · Desktop</p>
      </div>
    </section>
  )
}
