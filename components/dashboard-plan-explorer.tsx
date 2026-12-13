"use client"

import { useState } from "react"
import Link from "next/link"
import { ArrowRight, Check, ShieldCheck, Target, Wallet, TrendingUp, CalendarDays, Activity } from "lucide-react"
import { Button } from "@/components/ui/button"
import { PlansCampaignHero } from "@/components/plans-campaign-hero"
import { DEFAULT_CHALLENGE_PLANS, formatChallengeFee } from "@/lib/challenge-account"
import { FUNDED_PLANS } from "@/lib/funded-account"

const currency = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 })
type PlanCategory = "funded" | "challenge" | "normal"

const categories = [
  { id: "funded", title: "Funded", eyebrow: "First deposit", description: "Choose an eligible account capacity and see its first-deposit requirement upfront.", price: `$${FUNDED_PLANS[0].topUpAmount}`, priceLabel: "for $5,000 capacity", Icon: ShieldCheck },
  { id: "challenge", title: "Challenge", eyebrow: "Evaluation", description: "Put your trading to the test in a simulated account with clear targets and limits.", price: formatChallengeFee(DEFAULT_CHALLENGE_PLANS[0].fee), priceLabel: "for a $5,000 evaluation", Icon: Target },
  { id: "normal", title: "Normal", eyebrow: "Flexible funding", description: "Start with the amount that works for you and add more when you are ready.", price: "$5", priceLabel: "minimum deposit", Icon: Wallet },
] as const

export function DashboardPlanExplorer({
  accountType,
  initialCategory,
  onFund,
}: {
  accountType: PlanCategory
  initialCategory?: PlanCategory
  onFund: (mode: "funded" | "normal", amount: number) => void
}) {
  const [category, setCategory] = useState<PlanCategory>(initialCategory ?? accountType)
  const [fundedIndex, setFundedIndex] = useState(2)
  const [challengeIndex, setChallengeIndex] = useState(0)
  const [normalAmount, setNormalAmount] = useState(100)
  const funded = FUNDED_PLANS[fundedIndex]
  const challenge = DEFAULT_CHALLENGE_PLANS[challengeIndex]

  const registerUrl = category === "challenge"
    ? `/participant/register?account=challenge&plan=${challenge.key}`
    : `/participant/register?account=${category}`
  const canSwitchOnDashboard = accountType === "normal" && (category === "challenge" || category === "funded")
  const needsNewAccount = !canSwitchOnDashboard && (accountType === "challenge" ? category !== "challenge" : category === "challenge" || (category === "funded" && accountType !== "funded"))

  return (
    <div className="mx-3 flex flex-col gap-5 sm:mx-4">
      <PlansCampaignHero onExplore={() => {
        setCategory("challenge")
        setChallengeIndex(0)
        document.getElementById("plan-detail")?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" })
      }} />
      <section className="overflow-hidden rounded-2xl border" aria-labelledby="dashboard-plans-title" style={{ background: "var(--terminal-graphite-surface)", borderColor: "var(--terminal-graphite-border)" }}>
      <div className="flex flex-col gap-3 border-b p-5 sm:p-7" style={{ borderColor: "var(--terminal-graphite-border)" }}>
        <p className="text-xs font-bold uppercase tracking-widest" style={{ color: "var(--brand-primary)" }}>Find your fit</p>
        <h2 id="dashboard-plans-title" className="text-balance text-2xl font-semibold tracking-tight text-[color:var(--terminal-graphite-text)] sm:text-3xl">Three ways to make your next move.</h2>
        <p className="max-w-2xl text-sm leading-6 text-[color:var(--terminal-graphite-muted)]">Compare account types at a glance, choose a size, and review every fee and rule before you continue.</p>
      </div>

      <div className="grid gap-3 p-4 sm:p-6 md:grid-cols-3" role="group" aria-label="Choose a plan category">
        {categories.map(({ id, title, eyebrow, description, price, priceLabel, Icon }) => (
          <button
            key={id}
            type="button"
            aria-pressed={category === id}
            onClick={() => setCategory(id)}
            className="group flex min-h-64 flex-col items-start gap-4 rounded-xl border p-5 text-left transition-[border-color,background-color,transform] duration-200 hover:-translate-y-0.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--brand-primary)]"
            style={{ background: category === id ? "color-mix(in srgb, var(--brand-primary) 9%, var(--terminal-graphite-surface-2))" : "var(--terminal-graphite-surface-2)", borderColor: category === id ? "var(--brand-primary)" : "var(--terminal-graphite-border)" }}
          >
            <span className="flex w-full items-start justify-between gap-3">
              <span className="flex size-10 items-center justify-center rounded-lg border" style={{ color: "var(--brand-primary)", borderColor: "var(--terminal-graphite-border)" }}><Icon className="size-5" aria-hidden="true" /></span>
              <span className="text-xs font-semibold uppercase tracking-wide text-[color:var(--terminal-graphite-muted)]">{eyebrow}</span>
            </span>
            <span className="flex flex-col gap-1"><strong className="text-xl font-semibold text-[color:var(--terminal-graphite-text)]">{title}</strong><span className="text-sm leading-6 text-[color:var(--terminal-graphite-muted)]">{description}</span></span>
            <span className="mt-auto flex w-full items-end justify-between gap-2 border-t border-[color:var(--terminal-graphite-border)] pt-4">
              <span className="flex flex-col gap-1"><strong className="font-mono text-2xl font-semibold text-[color:var(--terminal-graphite-text)]">{price}</strong><span className="text-xs text-[color:var(--terminal-graphite-muted)]">{priceLabel}</span></span>
              <ArrowRight className="size-5 text-[color:var(--brand-primary)] transition-transform group-hover:translate-x-1" aria-hidden="true" />
            </span>
          </button>
        ))}
      </div>

      <div id="plan-detail" className="scroll-mt-6 border-t p-5 sm:p-7" style={{ background: "var(--terminal-graphite-surface-2)", borderColor: "var(--terminal-graphite-border)" }}>
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="min-w-0 flex-1">
            <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-[color:var(--brand-primary)]">Your selected path · {category}</p>
            <h3 className="text-xl font-semibold text-[color:var(--terminal-graphite-text)]">{category === "funded" ? "Choose your funded capacity" : category === "challenge" ? "Choose your evaluation" : "Start with an amount that suits you"}</h3>
            <p className="mt-1 text-sm leading-6 text-[color:var(--terminal-graphite-muted)]">{category === "funded" ? "Available to eligible funded accounts on their first funded-tier deposit. Eligibility is confirmed in checkout." : category === "challenge" ? "A simulated evaluation. Review its rules and fee before submitting payment for approval." : "These are quick-start amounts, not fixed plans. You can enter another amount in checkout."}</p>
            <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label={category === "funded" ? "Funded capacities" : category === "challenge" ? "Challenge sizes" : "Suggested deposit amounts"}>
              {category === "funded" && FUNDED_PLANS.map((plan, index) => <Choice key={plan.baseAmount} selected={fundedIndex === index} onClick={() => setFundedIndex(index)} label={currency.format(plan.baseAmount)} />)}
              {category === "challenge" && DEFAULT_CHALLENGE_PLANS.map((plan, index) => <Choice key={plan.key} selected={challengeIndex === index} onClick={() => setChallengeIndex(index)} label={`${currency.format(plan.startingBalance)} · ${formatChallengeFee(plan.fee)} fee${plan.discountPercent ? ` · ${plan.discountPercent}% off` : ""}`} />)}
              {category === "normal" && [25, 100, 250].map((amount) => <Choice key={amount} selected={normalAmount === amount} onClick={() => setNormalAmount(amount)} label={currency.format(amount)} />)}
            </div>
            {category === "challenge" && challenge.discountPercent && (
              <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[color:var(--brand-primary)]/50 bg-[color:color-mix(in_srgb,var(--brand-primary)_12%,var(--terminal-graphite-surface))] p-4" role="status" aria-label={`${challenge.discountPercent}% instant discount: ${formatChallengeFee(challenge.originalFee ?? challenge.fee)} reduced to ${formatChallengeFee(challenge.fee)}`}>
                <div className="flex flex-col gap-1"><span className="text-xs font-bold uppercase tracking-wider text-[color:var(--brand-primary)]">{challenge.discountPercent}% instant discount</span><span className="text-xs text-[color:var(--terminal-graphite-muted)]">One-time Challenge 5K fee</span></div>
                <div className="flex items-baseline gap-2"><del className="text-sm text-[color:var(--terminal-graphite-muted)]">{formatChallengeFee(challenge.originalFee ?? challenge.fee)}</del><strong className="font-mono text-2xl font-bold text-[color:var(--brand-primary)]">{formatChallengeFee(challenge.fee)}</strong></div>
              </div>
            )}
            {category === "challenge" && (
              <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-live="polite" aria-atomic="true">
                {[
                  { label: "Virtual capital", value: currency.format(challenge.startingBalance), Icon: Wallet },
                  { label: "Profit target", value: currency.format(challenge.startingBalance * (challenge.profitTargetPercent / 100)), Icon: TrendingUp },
                  { label: "Evaluation window", value: `${challenge.maximumTradingDays ?? 5} trading days`, Icon: CalendarDays },
                  { label: "Evaluation fee", value: formatChallengeFee(challenge.fee), Icon: Target },
                ].map(({ label, value, Icon }) => (
                  <div key={label} className="flex flex-col gap-3 rounded-xl border border-[color:var(--terminal-graphite-border)] bg-[color:var(--terminal-graphite-surface)] p-4 text-[color:var(--terminal-graphite-text)]">
                    <Icon className="size-5 text-[color:var(--brand-primary)]" aria-hidden="true" />
                    <div className="flex flex-col gap-1"><span className="text-xs text-[color:var(--terminal-graphite-muted)]">{label}</span><strong className="font-mono text-lg font-semibold">{value}</strong></div>
                  </div>
                ))}
              </div>
            )}
            {category === "challenge" && <p className="mt-4 flex items-start gap-2 text-sm leading-6 text-[color:var(--terminal-graphite-muted)]"><Activity className="mt-0.5 size-4 shrink-0 text-[color:var(--brand-primary)]" aria-hidden="true" />A simulated evaluation, not withdrawable capital. Earn {challenge.profitTargetPercent}% credited profit within {challenge.maximumTradingDays ?? 5} separate UTC trading days. At most {challenge.dailyProfitCreditPercent ?? 3}% of starting capital counts per day; excess stays in actual equity, while losses count in full. Stay above the {challenge.dailyLossLimitPercent}% daily and {challenge.maxDrawdownPercent}% overall loss limits. Each trade needs a stop loss and is capped at {challenge.maximumRiskPerTradePercent}% risk; maximum {challenge.maximumOpenPositions} open or pending trades. Passing automatically activates a same-size Funded account with fresh starting equity. {challenge.key === "challenge_5k" ? "The $5,000 tier has no separate cash reward." : "You may also request a manually reviewed reward of up to 50% of positive simulated profit recorded at passing; it is not an automatic payout."}</p>}
            <div className="mt-5 flex flex-wrap gap-x-6 gap-y-2 text-sm text-slate-300" aria-live="polite" aria-atomic="true">
              {category === "funded" && <><span><Check className="mr-1 inline size-4" aria-hidden="true" />{currency.format(funded.baseAmount)} account capacity</span><span><Check className="mr-1 inline size-4" aria-hidden="true" />{currency.format(funded.topUpAmount)} first deposit</span><span><Check className="mr-1 inline size-4" aria-hidden="true" />3% maximum drawdown</span><span><Check className="mr-1 inline size-4" aria-hidden="true" />1% max risk per trade</span></>}
              {category === "challenge" && <><span><Check className="mr-1 inline size-4" aria-hidden="true" />{challenge.leverage}:1 max leverage</span><span><Check className="mr-1 inline size-4" aria-hidden="true" />Server-checked risk limits</span><span><Check className="mr-1 inline size-4" aria-hidden="true" />Same-size Funded account on passing</span></>}
              {category === "normal" && <><span><Check className="mr-1 inline size-4" aria-hidden="true" />{currency.format(normalAmount)} suggested deposit</span><span><Check className="mr-1 inline size-4" aria-hidden="true" />Choose your actual amount in checkout</span></>}
            </div>
          </div>
          <div className="flex shrink-0 flex-col gap-2 lg:items-end">
            {canSwitchOnDashboard ? (
              <Button asChild className="h-11 font-semibold" style={{ background: "var(--brand-primary)", color: "var(--brand-primary-foreground)" }}><Link href="/participant/dashboard">Switch to {category === "funded" ? "Funded" : "Challenge"} <ArrowRight data-icon="inline-end" /></Link></Button>
            ) : needsNewAccount ? (
              <Button asChild className="h-11 font-semibold" style={{ background: "var(--brand-primary)", color: "var(--brand-primary-foreground)" }}><Link href={registerUrl}>Create a {category} account <ArrowRight data-icon="inline-end" /></Link></Button>
            ) : category === "challenge" ? (
              <Button asChild className="h-11 font-semibold" style={{ background: "var(--brand-primary)", color: "var(--brand-primary-foreground)" }}><Link href={`/participant/dashboard/challenge?plan=${challenge.key}`}>Review &amp; continue <ArrowRight data-icon="inline-end" /></Link></Button>
            ) : (
              <Button type="button" className="h-11 font-semibold" style={{ background: "var(--brand-primary)", color: "var(--brand-primary-foreground)" }} onClick={() => onFund(category, category === "funded" ? funded.topUpAmount : normalAmount)}>Review &amp; continue <ArrowRight data-icon="inline-end" /></Button>
            )}
            <span className="text-xs leading-5 text-[color:var(--terminal-graphite-muted)]">{canSwitchOnDashboard ? "Switching is available from the dashboard when your account and bonus balances are $0.00." : needsNewAccount ? "This plan requires its own account type." : category === "challenge" ? "Payment is reviewed before evaluation starts." : "Payment instructions and eligibility appear next."}</span>
          </div>
        </div>
      </div>
      </section>
      <p className="px-1 text-xs leading-5 text-[color:var(--terminal-graphite-muted)]">Have a promo code? Eligible discounts can be applied and verified during Funded or Normal funding checkout. Challenge evaluation fees are shown separately and do not use funding promo codes.</p>
    </div>
  )
}

function Choice({ selected, onClick, label }: { selected: boolean; onClick: () => void; label: string }) {
  return <button type="button" aria-pressed={selected} onClick={onClick} className="min-h-10 rounded-lg border px-4 py-2 font-mono text-sm font-semibold transition-colors hover:border-sky-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-300" style={{ background: selected ? "var(--brand-primary)" : "var(--terminal-graphite-surface)", color: selected ? "var(--brand-primary-foreground)" : "var(--terminal-graphite-text)", borderColor: selected ? "var(--brand-primary)" : "var(--terminal-graphite-border)" }}>{label}</button>
}
