import Link from "next/link"
import { ArrowLeft, Archive } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { createSiteMetadata } from "@/lib/site-seo"

export const metadata = createSiteMetadata({
  title: "Archived Trading Demo",
  description: "This legacy trading demo has been retired. Its figures and controls were illustrative placeholders, not current product information.",
  noIndex: true,
})

export default function ArchivedTradingDemoPage() {
  return (
    <main className="flex min-h-dvh flex-col bg-background px-4 py-6 font-sans text-foreground sm:px-8 sm:py-8">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4">
        <Link href="/" aria-label="EliteFund home" className="flex min-h-11 items-center gap-2 font-semibold tracking-tight focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <span className="flex size-9 items-center justify-center rounded-lg border border-primary/25 bg-primary/10 text-sm font-bold text-primary">EF</span>
          EliteFund
        </Link>
        <Badge variant="outline" className="gap-1.5 border-border px-3 py-1.5 text-muted-foreground">
          <Archive aria-hidden="true" className="size-3.5" /> Archived page
        </Badge>
      </header>

      <section className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center gap-6 py-14" aria-labelledby="archive-heading">
        <p className="text-sm font-semibold uppercase tracking-[0.16em] text-primary">Retired demonstration</p>
        <h1 id="archive-heading" className="max-w-2xl text-balance text-4xl font-semibold tracking-tight sm:text-5xl">This trading demo is no longer active.</h1>
        <p className="max-w-2xl text-pretty text-base leading-relaxed text-muted-foreground sm:text-lg">
          The former FlowTrade page included illustrative charts, prices, performance figures, and controls. They were placeholders—not live quotes, verified platform statistics, or a trading offer.
        </p>
        <p className="max-w-2xl text-pretty text-sm leading-relaxed text-muted-foreground">
          EliteFund&apos;s current account information and program terms are available on the official site. Review the applicable rules and risks before making a decision.
        </p>
        <div className="flex flex-col gap-3 pt-2 sm:flex-row">
          <Button asChild className="min-h-11">
            <Link href="/funded-trading-accounts">Review account options</Link>
          </Button>
          <Button asChild variant="outline" className="min-h-11">
            <Link href="/" aria-label="Return to EliteFund home"><ArrowLeft data-icon="inline-start" />Back to home</Link>
          </Button>
        </div>
      </section>

      <footer className="mx-auto w-full max-w-6xl border-t border-border pt-4 text-sm text-muted-foreground">
        This archived route is not part of the active EliteFund product.
      </footer>
    </main>
  )
}
