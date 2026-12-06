"use client"

import { useEffect, useState } from "react"
import useSWR from "swr"
import { ArrowUpRight, ChartCandlestick, ShieldCheck, Wallet } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { fetchMarketRates } from "@/components/participant-market-ticker"
import { decimals } from "@/lib/forex-instruments"

const markets = [
  { symbol: "EUR/USD", name: "Euro / Dollar", category: "FOREX" },
  { symbol: "XAU/USD", name: "Gold / Dollar", category: "METALS" },
  { symbol: "BTC/USD", name: "Bitcoin / Dollar", category: "CRYPTO" },
] as const

const currency = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" })
const liveSources = new Set(["tiingo", "twelve-data", "yahoo", "gold-api"])

type MarketSymbol = (typeof markets)[number]["symbol"]

export function ParticipantTradePlanningDesk({
  balance,
  visible,
  onAddFunds,
  onExploreTerminal,
}: {
  balance: number
  visible: boolean
  onAddFunds: () => void
  onExploreTerminal: () => void
}) {
  const [symbol, setSymbol] = useState<MarketSymbol>("EUR/USD")
  const [risk, setRisk] = useState("1")
  const [now, setNow] = useState(0)
  useEffect(() => {
    const tick = () => setNow(Date.now())
    const initialTick = window.setTimeout(tick, 0)
    const interval = window.setInterval(tick, 5_000)
    return () => { window.clearTimeout(initialTick); window.clearInterval(interval) }
  }, [])
  const { data, error, isLoading } = useSWR("/api/forex/rates", fetchMarketRates, {
    refreshInterval: 5_000,
    revalidateOnFocus: true,
  })
  const selected = markets.find((market) => market.symbol === symbol) ?? markets[0]
  const quote = data?.rates[symbol]
  const hasQuote = Boolean(quote && Number.isFinite(quote.mid) && quote.mid > 0)
  const isLive = Boolean(now && !error && data && Number.isFinite(data.ts) && now - data.ts >= 0 && now - data.ts < 15_000 && liveSources.has(data.sources[symbol]))
  const riskAmount = Math.max(0, balance) * Number(risk) / 100
  const price = hasQuote ? quote!.mid.toLocaleString("en-US", { minimumFractionDigits: decimals(symbol), maximumFractionDigits: decimals(symbol) }) : "—"

  return (
    <Card className="overflow-hidden border-primary/30 bg-card text-card-foreground" aria-labelledby="trade-desk-title">
      <CardHeader className="gap-3 border-b border-border pb-5 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex flex-col gap-2">
          <p className="font-mono text-sm font-semibold uppercase tracking-wider text-primary">ELITEFUND / TRADE PLANNER</p>
          <CardTitle id="trade-desk-title" className="text-balance text-2xl font-semibold tracking-tight sm:text-3xl">Find a market. Set your limit. Make your move.</CardTitle>
          <CardDescription className="max-w-2xl text-sm leading-6">Take a look at real market quotes and explore a risk budget before opening a position.</CardDescription>
        </div>
        <Badge variant="outline" className="w-fit shrink-0 border-primary/30 text-primary"><ChartCandlestick data-icon="inline-start" aria-hidden="true" /> Your trading workspace</Badge>
      </CardHeader>
      <CardContent className="grid gap-4 pt-5 lg:grid-cols-[1.1fr_0.9fr]">
        <div className="flex min-w-0 flex-col gap-4 rounded-xl border border-border bg-background p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-foreground">Pick a market to watch</h3>
            <span role="status" className="text-sm text-muted-foreground">{isLoading && !data ? "Connecting…" : isLive ? "Live provider quote" : hasQuote ? "Last available quote" : "Quote unavailable"}</span>
          </div>
          <ToggleGroup type="single" variant="outline" value={symbol} onValueChange={(value) => { if (value) setSymbol(value as MarketSymbol) }} aria-label="Choose market" className="w-full flex-wrap gap-2 sm:flex-nowrap">
            {markets.map((market) => <ToggleGroupItem key={market.symbol} value={market.symbol} aria-label={market.name} className="min-h-11 min-w-24 rounded-lg border border-border bg-card px-3 text-sm font-semibold text-foreground data-[state=on]:border-primary data-[state=on]:bg-primary/10 data-[state=on]:text-primary sm:min-w-0">{market.symbol}</ToggleGroupItem>)}
          </ToggleGroup>
          <div className="flex min-h-32 flex-col justify-between gap-4 rounded-xl border border-primary/20 bg-primary/5 p-4 sm:flex-row sm:items-end">
            <div className="min-w-0">
              <p className="font-mono text-sm tracking-wider text-primary">{selected.category} / {symbol}</p>
              <p className="mt-1 text-sm text-muted-foreground">{selected.name}</p>
              <p className="mt-3 break-all font-mono text-3xl font-semibold tabular-nums tracking-tight text-foreground" aria-label={`${symbol} quote ${price}`}>{price}</p>
            </div>
            {hasQuote && isLive && Number.isFinite(quote?.change) && <span className="font-mono text-sm tabular-nums text-muted-foreground">{quote!.change >= 0 ? "+" : ""}{quote!.change.toFixed(2)}% change</span>}
          </div>
          <p className="text-sm leading-5 text-muted-foreground">Provider quotes may be delayed and are not execution prices. No trade is placed here.</p>
        </div>
        <div className="flex min-w-0 flex-col gap-4 rounded-xl border border-border bg-background p-4 sm:p-5">
          <div className="flex items-start gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"><ShieldCheck className="size-5" aria-hidden="true" /></span>
            <div><h3 className="text-base font-semibold text-foreground">Know your risk first</h3><p className="text-sm leading-6 text-muted-foreground">Choose a percentage of your available balance as an illustrative loss budget.</p></div>
          </div>
          <ToggleGroup type="single" variant="outline" value={risk} onValueChange={(value) => { if (value) setRisk(value) }} aria-label="Illustrative risk percentage" className="w-full gap-2">
            {["0.5", "1", "2"].map((value) => <ToggleGroupItem key={value} value={value} aria-label={`${value} percent of balance`} className="min-h-11 rounded-lg border border-border bg-card text-sm font-semibold text-foreground data-[state=on]:border-primary data-[state=on]:bg-primary/10 data-[state=on]:text-primary">{value}%</ToggleGroupItem>)}
          </ToggleGroup>
          <div className="flex flex-1 flex-col justify-center rounded-xl border border-primary/20 bg-primary/5 p-4">
            <p className="text-sm text-muted-foreground">Illustrative risk budget</p>
            <output className="mt-1 font-mono text-3xl font-semibold tabular-nums text-foreground" aria-live="polite">{visible ? currency.format(riskAmount) : "Balance hidden"}</output>
            <p className="mt-2 text-sm leading-5 text-muted-foreground">{balance > 0 ? `Based on ${risk}% of your current balance. This is not a stop-loss or guaranteed maximum loss.` : "Add funds to see a budget based on your balance. You can explore the terminal now."}</p>
          </div>
        </div>
      </CardContent>
      <CardFooter className="flex flex-col items-start justify-between gap-4 border-t border-border bg-primary/5 px-4 py-5 sm:flex-row sm:items-center sm:px-6">
        <div className="flex items-start gap-3"><Wallet className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" /><p className="max-w-md text-sm leading-6 text-muted-foreground">{balance > 0 ? "See the chart and define your entry, exit and position size in the terminal." : "Ready when you are: add funds, then trade after your deposit is approved."}</p></div>
        <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
          <Button type="button" variant={balance > 0 ? "outline" : "default"} onClick={onAddFunds}><Wallet data-icon="inline-start" aria-hidden="true" /> Add funds</Button>
          <Button type="button" variant={balance > 0 ? "default" : "outline"} onClick={onExploreTerminal}>Explore terminal <ArrowUpRight data-icon="inline-end" aria-hidden="true" /></Button>
        </div>
      </CardFooter>
    </Card>
  )
}
