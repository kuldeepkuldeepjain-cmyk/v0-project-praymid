"use client"

import { useEffect, useState } from "react"
import Image from "next/image"
import useSWR from "swr"
import { ArrowUpRight, ChartCandlestick } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { decimals } from "@/lib/forex-instruments"
import { fetchMarketRates } from "@/components/participant-market-ticker"

const WATCHLIST = [
  { symbol: "EUR/USD", label: "Forex" },
  { symbol: "XAU/USD", label: "Gold" },
  { symbol: "BTC/USD", label: "Crypto" },
] as const

const FOREX_WATCHLIST = [
  { symbol: "EUR/USD", label: "Euro / US dollar" },
  { symbol: "GBP/USD", label: "Pound / US dollar" },
  { symbol: "USD/JPY", label: "US dollar / Yen" },
  { symbol: "XAU/USD", label: "Gold / US dollar" },
] as const

function useMarketClock() {
  const [now, setNow] = useState(0)
  useEffect(() => {
    const tick = () => setNow(Date.now())
    const initialTick = window.setTimeout(tick, 0)
    const interval = window.setInterval(tick, 5_000)
    return () => {
      window.clearTimeout(initialTick)
      window.clearInterval(interval)
    }
  }, [])
  return now
}

export function ParticipantMarketOverview({ onExploreTerminal }: { onExploreTerminal: () => void }) {
  const { data, error, isLoading } = useSWR("/api/forex/rates", fetchMarketRates, {
    refreshInterval: 5_000,
    revalidateOnFocus: true,
  })
  const now = useMarketClock()
  const feedFresh = Boolean(now && data && !error && Number.isFinite(data.ts) && now - data.ts < 15_000)
  const liveSources = new Set(["tiingo", "twelve-data", "yahoo", "gold-api"])
  const hasLiveQuotes = feedFresh && FOREX_WATCHLIST.some(({ symbol }) => liveSources.has(data?.sources[symbol] ?? ""))
  const status = isLoading && !data ? "Connecting" : hasLiveQuotes ? "Live feed" : data ? "Last available" : "Unavailable"

  return (
    <section aria-labelledby="participant-market-title" className="participant-command-market flex min-w-0 flex-col rounded-2xl border border-border bg-card text-card-foreground">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border px-5 py-5 sm:px-6">
        <div className="flex flex-col gap-1">
          <p className="participant-command-label">MARKET INTELLIGENCE / FX &amp; MORE</p>
          <h2 id="participant-market-title" className="text-lg font-semibold tracking-tight text-foreground">Market watch</h2>
          <p className="text-sm text-muted-foreground">A pulse on the instruments you follow.</p>
        </div>
        <span role="status" className="flex items-center gap-2 rounded-full border border-border px-3 py-1.5 text-xs font-medium text-muted-foreground">
          <span className={hasLiveQuotes ? "size-1.5 rounded-full bg-[var(--terminal-graphite-positive)]" : "size-1.5 rounded-full bg-muted-foreground"} aria-hidden="true" />
          {status}
        </span>
      </div>
      <div className="flex flex-1 flex-col justify-center px-5 sm:px-6" aria-label="Latest market quotes">
        {FOREX_WATCHLIST.map(({ symbol, label }) => {
          const quote = data?.rates[symbol]
          const valid = quote && Number.isFinite(quote.mid) && quote.mid > 0 && Number.isFinite(quote.change)
          const current = feedFresh && liveSources.has(data?.sources[symbol] ?? "")
          return (
            <div key={symbol} className="flex min-w-0 items-center justify-between gap-3 border-b border-border py-4 last:border-b-0">
              <div className="flex min-w-0 items-center gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 font-mono text-xs font-bold text-primary" aria-hidden="true">{symbol.split("/")[0]}</span>
                <div className="min-w-0"><strong className="block font-mono text-sm font-semibold text-foreground">{symbol}</strong><span className="text-xs text-muted-foreground">{label}</span></div>
              </div>
              <div className="min-w-0 text-right">
                <strong className="block font-mono text-sm font-semibold tabular-nums text-foreground sm:text-base">{valid ? quote.mid.toLocaleString("en-US", { minimumFractionDigits: decimals(symbol), maximumFractionDigits: decimals(symbol) }) : "—"}</strong>
                <span className={`block font-mono text-xs tabular-nums ${valid && current ? quote.change >= 0 ? "text-[var(--terminal-graphite-positive)]" : "text-[var(--terminal-graphite-negative)]" : "text-muted-foreground"}`}>
                  {valid && current ? `${quote.change >= 0 ? "+" : ""}${quote.change.toFixed(2)}%` : valid ? "Last known" : "No quote"}
                </span>
              </div>
            </div>
          )
        })}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-5 py-4 sm:px-6">
        <p className="text-xs leading-5 text-muted-foreground">Provider quotes may be delayed. Not an execution price.</p>
        <Button type="button" variant="outline" size="sm" onClick={onExploreTerminal}>Open terminal <ArrowUpRight data-icon="inline-end" aria-hidden="true" /></Button>
      </div>
    </section>
  )
}

export function ParticipantTradingInvitation({ onExploreTerminal }: { onExploreTerminal: () => void }) {
  const { data, error, isLoading } = useSWR("/api/forex/rates", fetchMarketRates, {
    refreshInterval: 5_000,
    revalidateOnFocus: true,
  })
  const now = useMarketClock()
  const feedFresh = Boolean(now && data && !error && Number.isFinite(data.ts) && now - data.ts < 15_000)

  return (
    <section aria-labelledby="market-invitation-title" className="overflow-hidden rounded-3xl border border-[var(--terminal-graphite-border)] bg-[var(--terminal-graphite-surface)] text-[var(--terminal-graphite-text)] shadow-xl">
      <div className="flex flex-col lg:flex-row">
        <div className="relative min-h-40 overflow-hidden sm:min-h-52 lg:min-h-72 lg:w-[38%]">
          <Image
            src="/images/elitefund-workspace-detail.png"
            alt="Trader studying a price chart at a trading desk"
            fill
            sizes="(min-width: 1024px) 480px, 100vw"
            className="object-cover object-center"
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[var(--terminal-graphite-surface)] via-transparent to-transparent lg:bg-gradient-to-r lg:from-transparent lg:to-[var(--terminal-graphite-surface)]" aria-hidden="true" />
        </div>
        <div className="flex min-w-0 flex-1 flex-col justify-between gap-6 p-5 sm:p-7 lg:py-9 lg:pl-3 lg:pr-10">
          <div className="flex flex-col gap-3">
            <Badge variant="outline" className="w-fit border-[var(--terminal-graphite-border)] bg-[var(--terminal-graphite-surface-2)] text-[var(--brand-primary)]">
              <ChartCandlestick data-icon="inline-start" aria-hidden="true" /> Market watch
            </Badge>
            <h2 id="market-invitation-title" className="max-w-xl text-balance text-2xl font-semibold leading-tight tracking-tight sm:text-3xl">A closer look at the markets starts here.</h2>
            <p className="max-w-lg text-pretty text-sm leading-6 text-[var(--terminal-graphite-muted)]">Check the latest available quotes, then open the terminal to study charts and plan your next move.</p>
          </div>
          <div className="flex flex-col gap-2">
            <div className="grid gap-2 sm:grid-cols-3" aria-label="Latest market quotes">
              {WATCHLIST.map(({ symbol, label }) => {
                const quote = data?.rates[symbol]
                const valid = quote && Number.isFinite(quote.mid) && quote.mid > 0 && Number.isFinite(quote.change)
                const sourceFresh = feedFresh && data?.sources[symbol] !== "stale-cache" && Boolean(data?.sources[symbol])
                return (
                  <div key={symbol} className="flex min-w-0 items-center justify-between gap-3 rounded-xl border border-[var(--terminal-graphite-border)] bg-[var(--terminal-graphite-surface-2)] px-4 py-3 sm:flex-col sm:items-start sm:gap-2">
                    <div className="flex min-w-0 flex-col gap-0.5">
                      <span className="text-xs text-[var(--terminal-graphite-muted)]">{label} · {symbol}</span>
                      <strong className="font-mono text-base font-semibold tabular-nums sm:text-lg">{valid ? quote.mid.toLocaleString("en-US", { minimumFractionDigits: decimals(symbol), maximumFractionDigits: decimals(symbol) }) : "—"}</strong>
                    </div>
                    <span className={`shrink-0 font-mono text-xs tabular-nums ${valid && sourceFresh ? quote.change >= 0 ? "text-[var(--terminal-graphite-positive)]" : "text-[var(--terminal-graphite-negative)]" : "text-[var(--terminal-graphite-muted)]"}`}>
                      {valid && sourceFresh ? `${quote.change >= 0 ? "+" : ""}${quote.change.toFixed(2)}%` : valid ? "Last known" : "Unavailable"}
                    </span>
                  </div>
                )
              })}
            </div>
            <p role="status" className="text-xs text-[var(--terminal-graphite-muted)]">{isLoading && !data ? "Connecting to market feed…" : error || !data ? "Market quotes are temporarily unavailable." : feedFresh && WATCHLIST.some(({ symbol }) => data.sources[symbol] && data.sources[symbol] !== "stale-cache") ? "Provider quotes · May be delayed" : "Showing last available quotes · May be delayed"}</p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Button type="button" size="lg" onClick={onExploreTerminal} className="rounded-xl bg-[var(--brand-primary)] text-[var(--brand-primary-foreground)] hover:bg-[var(--brand-primary)]/90">
              Explore the terminal <ArrowUpRight data-icon="inline-end" aria-hidden="true" />
            </Button>
            <span className="text-xs text-[var(--terminal-graphite-muted)]">Trading carries risk. Explore before you decide.</span>
          </div>
        </div>
      </div>
    </section>
  )
}
