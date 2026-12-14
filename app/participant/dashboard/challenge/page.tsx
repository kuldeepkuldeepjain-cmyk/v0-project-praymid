"use client"

import { Suspense, useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import Image from "next/image"
import QRCode from "qrcode"
import useSWR from "swr"
import { ArrowLeft, ArrowUpRight, Check, Copy, ShieldCheck, TrendingUp } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { PageLoader } from "@/components/ui/page-loader"
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { participantFetch } from "@/lib/auth"
import { ChallengeRewardCard } from "@/components/challenge-reward-card"
import { AccountBreachNotice } from "@/components/account-breach-notice"
import { getAccountBreach } from "@/lib/account-breach"
import { DEFAULT_CHALLENGE_PLANS, formatChallengeFee, getChallengeStatusLabel, type ChallengePlan } from "@/lib/challenge-account"

const CHALLENGE_URL = "/api/participant/challenge"
const SETTINGS_URL = "/api/public/settings"
const CURRENCY = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 2 })

async function participantFetcher(url: string) {
  const response = await participantFetch(url, { cache: "no-store" })
  const data = await response.json()
  if (!response.ok || !data.success) throw new Error(data.message || "Unable to load Challenge account")
  return data
}

async function settingsFetcher(url: string) {
  const response = await fetch(url, { cache: "no-store" })
  if (!response.ok) throw new Error("Unable to load payment settings")
  return response.json()
}

export default function ChallengePage() {
  return <Suspense fallback={<PageLoader variant="subpage" />}><ChallengeContent /></Suspense>
}

function ChallengeContent() {
  const searchParams = useSearchParams()
  const { data, error, isLoading, mutate } = useSWR(CHALLENGE_URL, participantFetcher, {
    refreshInterval: 15_000,
    revalidateOnFocus: true,
    shouldRetryOnError: false,
  })
  const { data: paymentSettings } = useSWR(SETTINGS_URL, settingsFetcher, { revalidateOnFocus: false })
  const { data: recoveryAvailability, mutate: refreshRecovery } = useSWR(
    getAccountBreach(data?.participant) ? "/api/participant/topup/availability" : null,
    participantFetcher,
    { refreshInterval: 15_000, revalidateOnFocus: true },
  )
  const [selectedPlanKey, setSelectedPlanKey] = useState<string | null>(() => {
    const requestedPlan = searchParams.get("plan")
    return DEFAULT_CHALLENGE_PLANS.some((plan) => plan.key === requestedPlan) ? requestedPlan : null
  })
  const [paymentMethod, setPaymentMethod] = useState<"USDT" | "INR">("USDT")
  const [paymentNetwork, setPaymentNetwork] = useState("BEP20")
  const [transactionHash, setTransactionHash] = useState("")
  const [walletAddress, setWalletAddress] = useState("")
  const [upiReference, setUpiReference] = useState("")
  const [qrData, setQrData] = useState<{ paymentLink: string; dataUrl: string } | null>(null)
  const [message, setMessage] = useState("")
  const [submitting, setSubmitting] = useState(false)
  const [copied, setCopied] = useState(false)

  const participant = data?.participant
  const status = participant?.challenge_status || "not_started"
  const plans: ChallengePlan[] = data?.plans?.length ? data.plans : DEFAULT_CHALLENGE_PLANS

  const availableNetworks = useMemo(() => {
    const addresses = [
      { key: "TRC20", address: paymentSettings?.trc20_address },
      { key: "BEP20", address: paymentSettings?.bep20_address || paymentSettings?.topup_address },
      { key: "ERC20", address: paymentSettings?.erc20_address },
    ].filter((item) => typeof item.address === "string" && item.address.trim())
    return addresses
  }, [paymentSettings])
  const currentAddress = availableNetworks.find((item) => item.key === paymentNetwork)?.address || ""
  const effectivePlanKey = ["active", "pending_payment", "passed"].includes(status)
    ? participant?.challenge_plan_key || DEFAULT_CHALLENGE_PLANS[0].key
    : selectedPlanKey || participant?.challenge_plan_key || DEFAULT_CHALLENGE_PLANS[0].key
  const plan = plans.find((item) => item.key === effectivePlanKey) || plans[0] || DEFAULT_CHALLENGE_PLANS[0]
  const configuredInrRate = Number(paymentSettings?.usdt_inr_rate)
  const inrRate = Number.isFinite(configuredInrRate) && configuredInrRate > 0 ? configuredInrRate : 104
  const inrAmount = Number((plan.fee * inrRate).toFixed(2))
  const upiId = typeof paymentSettings?.inr_upi_id === "string" ? paymentSettings.inr_upi_id : "fundfund@naviaxis"
  const payeeName = typeof paymentSettings?.inr_account_holder_name === "string" && paymentSettings.inr_account_holder_name.trim()
    ? paymentSettings.inr_account_holder_name
    : "EliteFund"
  const upiPaymentLink = useMemo(() => paymentMethod === "INR"
    ? `upi://pay?pa=${encodeURIComponent(upiId)}&pn=${encodeURIComponent(payeeName)}&am=${inrAmount.toFixed(2)}&cu=INR&tn=${encodeURIComponent("EliteFund Challenge fee")}`
    : "", [paymentMethod, upiId, payeeName, inrAmount])
  const metrics = data?.metrics
  const recentTrades = Array.isArray(data?.recentTrades) ? data.recentTrades : []

  useEffect(() => {
    if (paymentMethod !== "INR" || !upiPaymentLink) return

    let cancelled = false
    QRCode.toDataURL(upiPaymentLink, { width: 240, margin: 1, color: { dark: "#0a111b", light: "#ffffff" } })
      .then((dataUrl) => { if (!cancelled) setQrData({ paymentLink: upiPaymentLink, dataUrl }) })
      .catch(() => { if (!cancelled) setQrData(null) })

    return () => { cancelled = true }
  }, [paymentMethod, upiPaymentLink])

  const breach = getAccountBreach(participant)
  const recoveryPaymentPending = Boolean(breach && data?.paymentReview?.status === "pending"
    && (!breach.occurredAt || new Date(data.paymentReview.submittedAt).getTime() >= new Date(breach.occurredAt).getTime()))
  const canSubmitPayment = breach
    ? recoveryAvailability?.recoveryPending === false && !recoveryPaymentPending
    : participant?.account_type === "challenge" && !["active", "pending_payment", "passed"].includes(status)
  const progress = Math.max(0, Math.min(100, Number(metrics?.progressPercent) || 0))
  const displayStatus = getChallengeStatusLabel(status)

  async function copyAddress() {
    const valueToCopy = paymentMethod === "INR" ? upiId : currentAddress
    if (!valueToCopy) return
    try {
      await navigator.clipboard.writeText(valueToCopy)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      setMessage("Could not copy the payment details. Please copy them manually.")
    }
  }

  async function submitPayment() {
    if (!plan || (paymentMethod === "USDT" && !currentAddress)) {
      setMessage("No receiving address is configured for this payment method. Select another network or contact support.")
      return
    }
    setSubmitting(true)
    setMessage("")
    try {
      const response = await participantFetch(CHALLENGE_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          planKey: plan.key,
          paymentMethod,
          paymentNetwork,
          transactionHash,
          walletAddress,
          upiReference,
          inrAmount: paymentMethod === "INR" ? inrAmount : undefined,
        }),
      })
      const result = await response.json()
      if (!response.ok || !result.success) throw new Error(result.message || "Unable to submit Challenge payment")
      setMessage(result.message || "Challenge payment submitted for review.")
      setTransactionHash("")
      setWalletAddress("")
      setUpiReference("")
      await Promise.all([mutate(), refreshRecovery()])
    } catch (submitError) {
      setMessage(submitError instanceof Error ? submitError.message : "Unable to submit payment. Please try again.")
    } finally {
      setSubmitting(false)
    }
  }

  if (isLoading) return <PageLoader variant="subpage" />

  if (error || !data?.success) {
    return (
      <main className="min-h-screen bg-[#111315] px-4 py-8 text-slate-100">
        <div className="mx-auto flex max-w-4xl flex-col gap-6">
          <Link href="/participant/dashboard" className="inline-flex items-center gap-2 text-sm text-slate-400 hover:text-white">
            <ArrowLeft className="size-4" /> Back to dashboard
          </Link>
          <Card className="border-slate-700 bg-[#181b1f] text-slate-100">
            <CardContent className="p-6">
              <h1 className="text-xl font-semibold">Challenge account unavailable</h1>
              <p className="mt-2 text-sm leading-6 text-slate-400">{error instanceof Error ? error.message : "Please sign in and try again."}</p>
            </CardContent>
          </Card>
        </div>
      </main>
    )
  }

  return (
    <main className="min-h-screen bg-[#111315] px-4 py-8 text-slate-100">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
        <Link href="/participant/dashboard" className="inline-flex items-center gap-2 self-start text-sm text-slate-400 hover:text-white">
          <ArrowLeft className="size-4" /> Back to dashboard
        </Link>

        <header className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#d6b66b]">EliteFund Challenge</p>
            <h1 className="mt-2 text-3xl font-bold tracking-tight text-white">Evaluation dashboard</h1>
            <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-400">A simulated trading evaluation with server-checked entries, verified market pricing, and clear risk thresholds. Passing automatically activates a Funded account at the same plan size with fresh starting equity; Challenge capital itself is not withdrawable.</p>
          </div>
          <span className="inline-flex w-fit items-center gap-2 rounded-full border border-amber-300/25 bg-amber-300/10 px-3 py-1.5 text-xs font-semibold text-amber-100">
            <ShieldCheck className="size-4" /> {displayStatus}
          </span>
        </header>

        {participant?.account_type === "challenge" && (
          <section aria-labelledby="challenge-journey-heading" className="rounded-2xl border border-[color:var(--terminal-graphite-border)] bg-[color:var(--terminal-graphite-surface)] p-5 text-[color:var(--terminal-graphite-text)] sm:p-6">
            <div className="flex flex-col gap-1"><p className="text-xs font-bold uppercase tracking-widest text-[color:var(--brand-primary)]">Your path</p><h2 id="challenge-journey-heading" className="text-xl font-semibold">From evaluation to Funded</h2></div>
            <ol className="mt-5 grid gap-3 sm:grid-cols-3">
              {[
                { title: "Choose & activate", detail: "Select a plan and submit its separate fee. Trading starts after payment approval.", done: ["active", "passed", "failed"].includes(status) },
                { title: "Meet the rules", detail: "Reach your target over the required trading days without breaching the loss limits.", done: status === "passed" },
                { title: "Funded activation", detail: `Passing automatically starts a ${plan.name.replace("Challenge", "Funded")} account with ${CURRENCY.format(plan.startingBalance)} fresh equity.`, done: status === "passed" },
              ].map((step, index) => (
                <li key={step.title} className="flex gap-3 rounded-xl border border-[color:var(--terminal-graphite-border)] bg-[color:var(--terminal-graphite-surface-2)] p-4">
                  <span className="flex size-7 shrink-0 items-center justify-center rounded-full border border-[color:var(--brand-primary)] font-mono text-xs font-bold text-[color:var(--brand-primary)]" aria-label={`Step ${index + 1}${step.done ? ", complete" : ""}`}>{step.done ? <Check className="size-4" aria-hidden="true" /> : index + 1}</span>
                  <div className="flex flex-col gap-1"><h3 className="text-sm font-semibold">{step.title}</h3><p className="text-xs leading-5 text-[color:var(--terminal-graphite-muted)]">{step.detail}</p></div>
                </li>
              ))}
            </ol>
          </section>
        )}

        {breach && <AccountBreachNotice account={participant} />}
        {breach && recoveryAvailability?.recoveryPending && <p role="status" className="text-sm leading-6">Your replacement payment is under review. Do not send another payment. Your balance remains $0.00 until approval.</p>}

        {participant?.account_type !== "challenge" && status !== "passed" && !breach ? (
          <Card className="border-slate-700 bg-[#181b1f] text-slate-100">
            <CardHeader>
              <CardTitle className="text-white">Switch to a Challenge account</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col items-start gap-4">
              <p className="max-w-2xl text-sm leading-6 text-slate-400">Visit your dashboard to switch when your account and bonus balances are both $0.00. You can then choose a plan and submit the separate evaluation fee for review.</p>
              <Button asChild className="bg-[color:var(--brand-primary)] font-semibold text-[color:var(--brand-primary-foreground)] hover:opacity-90">
                <Link href="/participant/dashboard">Back to dashboard <ArrowUpRight data-icon="inline-end" /></Link>
              </Button>
            </CardContent>
          </Card>
        ) : null}

        {status === "active" && plan && metrics?.quotesCurrent === false && (
          <Card className="border-slate-700 bg-[#181b1f] text-slate-100">
            <CardHeader><CardTitle className="text-white">Evaluation paused for market quotes</CardTitle></CardHeader>
            <CardContent className="text-sm leading-6 text-slate-400">Your positions and trading history are safe. Equity and loss limits will update when fresh market and currency conversion quotes are available. New orders remain paused until then.</CardContent>
          </Card>
        )}

        {status === "active" && plan && metrics && metrics.quotesCurrent !== false ? (
          <>
            <Card className="border-slate-700 bg-[#181b1f] text-slate-100">
              <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <CardTitle className="text-white">{plan.name} evaluation</CardTitle>
                  <p className="mt-1 text-sm text-slate-400">Started {participant.challenge_started_at ? new Date(participant.challenge_started_at).toLocaleDateString() : "recently"}</p>
                </div>
                <p className="font-mono text-sm text-slate-300">Virtual start {CURRENCY.format(plan.startingBalance)}</p>
              </CardHeader>
              <CardContent className="flex flex-col gap-6">
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <Metric label="Evaluation equity" value={CURRENCY.format(Number(metrics.equity) || 0)} />
                  <Metric label="Profit target" value={CURRENCY.format(Number(metrics.profitTarget) || 0)} detail={`+${plan.profitTargetPercent}%`} />
                  <Metric label="Daily loss floor" value={CURRENCY.format(Number(metrics.dailyLossFloor) || 0)} detail={`${plan.dailyLossLimitPercent}% max`} />
                  <Metric label="Maximum drawdown floor" value={CURRENCY.format(Number(metrics.maxEquityDrawdown) || 0)} detail={`${plan.maxDrawdownPercent}% max`} />
                </div>

                <div className="rounded-xl border border-slate-700 bg-slate-900/70 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold text-white">Profit target progress</p>
                      <p className="mt-1 text-xs text-slate-400">{Number(metrics.creditedProfitPercent).toFixed(2)}% credited of {plan.profitTargetPercent}% required · actual equity must also reach {CURRENCY.format(Number(metrics.profitTarget))}</p>
                    </div>
                    <p className="font-mono text-sm font-semibold text-amber-100">{progress.toFixed(1)}%</p>
                  </div>
                  <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-700" role="progressbar" aria-label="Credited profit target progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress)}>
                    <div className="h-full rounded-full bg-[#d6b66b] transition-[width]" style={{ width: `${progress}%` }} />
                  </div>
                  <div className="mt-4 grid gap-3 text-sm sm:grid-cols-3">
                    <div><p className="text-xs text-slate-500">Trading days</p><p className="mt-1 font-semibold text-white">{Number(participant.challenge_trading_days) || 0} / {plan.minimumTradingDays}</p></div>
                    <div><p className="text-xs text-slate-500">Daily loss used</p><p className="mt-1 font-semibold text-white">{Math.max(0, Number(metrics.dailyLossPercent) || 0).toFixed(2)}% / {plan.dailyLossLimitPercent}%</p></div>
                    <div><p className="text-xs text-slate-500">Overall drawdown</p><p className="mt-1 font-semibold text-white">{Math.max(0, Number(metrics.drawdownPercent) || 0).toFixed(2)}% / {plan.maxDrawdownPercent}%</p></div>
                  </div>
                  {!metrics.quotesCurrent && Number(metrics.openPositions) > 0 && (
                    <p className="mt-3 text-xs leading-5 text-amber-100">Live quotes are temporarily unavailable. Open-position equity will refresh when market data reconnects.</p>
                  )}
                </div>

                <div className="grid gap-3 md:grid-cols-2">
                  <Rule title="Profit target" value={`+${plan.profitTargetPercent}% credited`} detail={`Reach ${CURRENCY.format(Number(metrics.profitTarget) || 0)} equity and ${plan.profitTargetPercent}% credited net profit. Losses count in full.`} />
                  <Rule title="Daily loss limit" value={`${plan.dailyLossLimitPercent}%`} detail={`Measured against the recorded evaluation equity at the start of each UTC day.`} />
                  <Rule title="Maximum drawdown" value={`${plan.maxDrawdownPercent}%`} detail={`Static floor at ${CURRENCY.format(Number(metrics.maxEquityDrawdown) || 0)} of starting balance.`} />
                  <Rule title="Five-trading-day window" value={`${plan.maximumTradingDays ?? 5} days`} detail={`Complete the target by the end of your fifth separate UTC trading day, not five calendar days from activation. A day counts once all its positions close. Positions left at midnight UTC close at the next available quote.`} />
                  <Rule title="Daily consistency cap" value={`${plan.dailyProfitCreditPercent ?? 3}% credited`} detail={`Each completed UTC trading day credits at most ${plan.dailyProfitCreditPercent ?? 3}% of starting capital toward the ${plan.profitTargetPercent}% target. Extra profit remains in actual equity; daily net losses count in full.`} />
                  <Rule title="Per-trade risk cap" value={`${plan.maximumRiskPerTradePercent}% max`} detail={`Every trade must have a stop loss, and the estimated loss at that stop cannot exceed ${CURRENCY.format(plan.startingBalance * plan.maximumRiskPerTradePercent / 100)} per trade.`} />
                  <Rule title="Concurrent trades" value={`${plan.maximumOpenPositions} max`} detail="Open positions and pending orders together are limited to three tickets. Pending orders are rechecked against the cap when filled." />
                  <Rule title="Leverage" value={`Up to ${plan.leverage}:1`} detail="The server rejects orders above the plan limit." />
                  <Rule title="Eligible to pass" value={Number(metrics.openPositions) === 0 && Number(participant.challenge_trading_days) === (plan.maximumTradingDays ?? 5) && Number(metrics.equity) >= Number(metrics.profitTarget) && Number(metrics.creditedProfitPercent) >= plan.profitTargetPercent ? "Yes" : "Not yet"} detail="Both the credited target and actual equity target must be reached within five completed trading days, with no positions open." />
                </div>
              </CardContent>
            </Card>

            <Card className="border-slate-700 bg-[#181b1f] text-slate-100">
              <CardHeader><CardTitle className="text-white">Recent Challenge trades</CardTitle></CardHeader>
              <CardContent>
                {recentTrades.length ? (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[520px] text-left text-sm">
                      <thead className="border-b border-slate-700 text-xs uppercase tracking-wide text-slate-500"><tr><th className="pb-3 pr-4">Instrument</th><th className="pb-3 pr-4">Side</th><th className="pb-3 pr-4">Closed</th><th className="pb-3 text-right">P&amp;L</th></tr></thead>
                      <tbody>{recentTrades.map((trade: any) => <tr key={trade.id} className="border-b border-slate-800 last:border-0"><td className="py-3 pr-4 font-medium text-white">{trade.pair}</td><td className="py-3 pr-4 text-slate-300">{trade.direction}</td><td className="py-3 pr-4 text-slate-400">{trade.close_time ? new Date(trade.close_time).toLocaleString() : "—"}</td><td className="py-3 text-right font-mono text-slate-100">{CURRENCY.format(Number(trade.final_pnl) || 0)}</td></tr>)}</tbody>
                    </table>
                  </div>
                ) : <p className="text-sm text-slate-400">Your verified closed trades will appear here.</p>}
              </CardContent>
            </Card>
          </>
        ) : null}

        {canSubmitPayment && plan ? (
          <>
            <section aria-labelledby="challenge-plans-heading" className="flex flex-col gap-4">
              <div>
                <h2 id="challenge-plans-heading" className="text-lg font-semibold text-white">{status === "failed" ? "Start a new evaluation" : status === "payment_rejected" ? "Resubmit your Challenge fee" : "Choose a Challenge plan"}</h2>
                <p className="mt-1 text-sm leading-6 text-slate-400">{status === "failed" ? "Your previous evaluation ended and its balance is $0.00. Choose any plan and pay its fee again. Your new evaluation starts only after approval." : "The fee is paid separately. Approval activates the selected virtual balance; it is not a wallet deposit."}</p>
              </div>
              <div className="grid gap-4 md:grid-cols-3">
                {plans.map((item) => (
                  <button key={item.key} type="button" onClick={() => setSelectedPlanKey(item.key)} aria-pressed={plan.key === item.key} aria-label={`Select ${item.name} for ${CURRENCY.format(item.fee)} evaluation fee`} className="group rounded-2xl text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[color:var(--brand-primary)]">
                    <Card className={`h-full gap-4 border bg-[color:var(--terminal-graphite-surface)] text-[color:var(--terminal-graphite-text)] transition-[border-color,background-color,transform] group-hover:-translate-y-1 ${plan.key === item.key ? "border-[color:var(--brand-primary)] bg-[color:var(--terminal-graphite-surface-2)]" : "border-[color:var(--terminal-graphite-border)]"}`}>
                      <CardHeader className="flex flex-row items-start justify-between gap-3">
                        <div className="flex flex-col gap-1"><span className="text-xs font-bold uppercase tracking-widest text-[color:var(--brand-primary)]">Simulated evaluation</span><CardTitle className="text-lg">{item.name}</CardTitle></div>
                        <span className={`flex size-6 shrink-0 items-center justify-center rounded-full border ${plan.key === item.key ? "border-[color:var(--brand-primary)] bg-[color:var(--brand-primary)] text-[color:var(--brand-primary-foreground)]" : "border-[color:var(--terminal-graphite-border)] text-[color:var(--terminal-graphite-muted)]"}`} aria-hidden="true">{plan.key === item.key && <Check className="size-4" />}</span>
                      </CardHeader>
                      <CardContent className="flex flex-1 flex-col gap-4 text-sm">
                        {item.discountPercent && <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[color:var(--brand-primary)]/50 bg-[color:color-mix(in_srgb,var(--brand-primary)_12%,var(--terminal-graphite-surface))] px-3 py-2"><span className="text-xs font-bold uppercase tracking-wide text-[color:var(--brand-primary)]">{item.discountPercent}% instant discount</span><span className="text-xs font-semibold text-[color:var(--terminal-graphite-text)]">Save {CURRENCY.format((item.originalFee ?? item.fee) - item.fee)}</span></div>}
                        <div className="flex flex-col gap-1"><span className="text-xs text-[color:var(--terminal-graphite-muted)]">Virtual starting capital</span><strong className="font-mono text-3xl tracking-tight">{CURRENCY.format(item.startingBalance)}</strong></div>
                        <div className="grid grid-cols-2 gap-3 border-y border-[color:var(--terminal-graphite-border)] py-3">
                          <div className="flex flex-col gap-1"><span className="text-xs text-[color:var(--terminal-graphite-muted)]">Profit target</span><strong className="font-mono">{CURRENCY.format(item.startingBalance * item.profitTargetPercent / 100)}</strong></div>
                          <div className="flex flex-col gap-1"><span className="text-xs text-[color:var(--terminal-graphite-muted)]">Trading window</span><strong className="font-mono">{item.maximumTradingDays ?? 5} days</strong></div>
                        </div>
                        <p className="text-xs leading-5 text-[color:var(--terminal-graphite-muted)]">{item.dailyProfitCreditPercent ?? 3}% daily profit credit cap · {item.dailyLossLimitPercent}% daily loss · {item.maxDrawdownPercent}% max drawdown · {item.maximumRiskPerTradePercent}% max risk per trade · {item.maximumOpenPositions} open/pending trades · {item.leverage}:1 leverage</p>
                        <p className="text-xs font-medium text-[color:var(--brand-primary)]">{item.key === "challenge_5k" ? "Pass for funding review · no cash reward" : "Pass for a reviewed reward · up to 50% of net simulated profit"}</p>
                        <div className="mt-auto flex flex-col gap-2 border-t border-[color:var(--terminal-graphite-border)] pt-3"><div className="flex items-center justify-between gap-2"><span className="text-xs text-[color:var(--terminal-graphite-muted)]">One-time evaluation fee</span><span className="flex items-baseline gap-2">{item.originalFee && <del className="font-mono text-sm text-[color:var(--terminal-graphite-muted)]">{CURRENCY.format(item.originalFee)}</del>}<strong className="font-mono text-xl font-bold text-[color:var(--brand-primary)]">{CURRENCY.format(item.fee)}</strong></span></div>{item.discountPercent && <span className="text-xs font-medium text-[color:var(--brand-primary)]">{item.discountPercent}% discount applied · pay {CURRENCY.format(item.fee)}</span>}</div>
                      </CardContent>
                    </Card>
                  </button>
                ))}
              </div>
              <p className="text-xs leading-5 text-[color:var(--terminal-graphite-muted)]">Fees are not wallet deposits. Virtual capital cannot be withdrawn. The $5,000 tier is funding-review only; the other tiers may request a separate, manually reviewed reward capped at 50% of net simulated profit recorded at passing.</p>
            </section>

            <Card className="border-slate-700 bg-[#181b1f] text-slate-100">
              <CardHeader><CardTitle className="flex items-center gap-2 text-white"><ShieldCheck className="size-5 text-[#d6b66b]" /> Submit {plan.name} payment</CardTitle></CardHeader>
              <CardContent className="flex flex-col gap-4">
                {status === "payment_rejected" && data.paymentReview?.adminNote && (
                  <div role="status" className="rounded-lg border border-amber-300/25 bg-amber-300/10 p-3 text-sm leading-6 text-amber-100">Review note: {data.paymentReview.adminNote}</div>
                )}
                {status === "failed" && <p className="rounded-lg border border-slate-700 bg-slate-900/60 p-3 text-sm leading-6 text-slate-300">Your previous evaluation is closed. A new approved fee starts a fresh evaluation and resets the trading-day and drawdown counters.</p>}
                <div className="grid gap-3 sm:grid-cols-3">
                  <Metric
                    label="Challenge fee"
                    value={paymentMethod === "INR" ? `₹${inrAmount.toLocaleString("en-IN", { maximumFractionDigits: 2 })} INR` : `${CURRENCY.format(plan.fee)} USDT`}
                    detail={plan.discountPercent ? `${formatChallengeFee(plan.originalFee ?? plan.fee)} standard · ${plan.discountPercent}% instant discount` : paymentMethod === "INR" ? `${CURRENCY.format(plan.fee)} equivalent · ₹${inrRate.toLocaleString("en-IN")} / USDT` : undefined}
                  />
                  <Metric label="Virtual starting balance" value={CURRENCY.format(plan.startingBalance)} />
                  <Metric label="Leverage" value={`${plan.leverage}:1`} />
                </div>

                <div className="flex max-w-sm flex-col gap-2">
                  <Label htmlFor="challenge-payment-method" className="text-slate-200">Payment method</Label>
                  <Select value={paymentMethod} onValueChange={(value) => setPaymentMethod(value as "USDT" | "INR")}>
                    <SelectTrigger id="challenge-payment-method" className="border-slate-700 bg-slate-900 text-white"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectGroup>
                        <SelectItem value="USDT">USDT · Crypto</SelectItem>
                        <SelectItem value="INR" disabled={!paymentSettings?.success}>INR · UPI</SelectItem>
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                </div>

                {paymentMethod === "USDT" ? availableNetworks.length ? (
                  <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
                    <div className="flex flex-col gap-2">
                      <Label htmlFor="challenge-network" className="text-slate-200">Payment network</Label>
                      <Select value={paymentNetwork} onValueChange={setPaymentNetwork}>
                        <SelectTrigger id="challenge-network" className="border-slate-700 bg-slate-900 text-white"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectGroup>{availableNetworks.map((network) => <SelectItem key={network.key} value={network.key}>{network.key}</SelectItem>)}</SelectGroup>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="flex min-w-0 flex-col gap-2">
                      <Label htmlFor="challenge-receiving-address" className="text-slate-200">Send {formatChallengeFee(plan.fee)} USDT to this address</Label>
                      <div className="flex gap-2">
                        <Input id="challenge-receiving-address" readOnly value={currentAddress} className="min-w-0 border-slate-700 bg-slate-900 font-mono text-xs text-white" />
                        <Button type="button" variant="outline" onClick={copyAddress} className="shrink-0 border-slate-600 bg-slate-800 text-slate-200 hover:bg-slate-700"><Copy data-icon="inline-start" />{copied ? "Copied" : "Copy"}</Button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <p role="status" className="rounded-lg border border-amber-300/25 bg-amber-300/10 p-3 text-sm leading-6 text-amber-100">No Challenge receiving address is configured yet. Contact support before sending a payment.</p>
                ) : (
                  <div className="grid gap-4 rounded-lg border border-slate-700 bg-slate-900/60 p-4 sm:grid-cols-[auto_minmax(0,1fr)] sm:items-center">
                    {qrData?.paymentLink === upiPaymentLink ? (
                      <Image unoptimized src={qrData.dataUrl} alt={`UPI payment QR for ₹${inrAmount.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`} width={176} height={176} className="size-44 rounded-md bg-white p-2" />
                    ) : (
                      <div className="flex size-44 items-center justify-center rounded-md border border-slate-700 text-center text-xs text-slate-400" role="status">Preparing UPI QR</div>
                    )}
                    <div className="flex min-w-0 flex-col gap-3">
                      <div>
                        <p className="text-sm font-semibold text-white">Pay exactly ₹{inrAmount.toLocaleString("en-IN", { maximumFractionDigits: 2 })} INR</p>
                        <p className="mt-1 text-xs leading-5 text-slate-400">Challenge fee conversion uses ₹{inrRate.toLocaleString("en-IN")} per USDT. Your virtual balance activates only after review.</p>
                      </div>
                      <div className="flex flex-col gap-2">
                        <Label htmlFor="challenge-upi-id" className="text-slate-200">UPI ID · {payeeName}</Label>
                        <div className="flex gap-2">
                          <Input id="challenge-upi-id" readOnly value={upiId} className="min-w-0 border-slate-700 bg-slate-900 font-mono text-xs text-white" />
                          <Button type="button" variant="outline" onClick={copyAddress} className="shrink-0 border-slate-600 bg-slate-800 text-slate-200 hover:bg-slate-700"><Copy data-icon="inline-start" />{copied ? "Copied" : "Copy"}</Button>
                        </div>
                      </div>
                      <Button asChild variant="outline" className="self-start border-slate-600 bg-slate-800 text-slate-200 hover:bg-slate-700">
                        <a href={upiPaymentLink}>Open UPI app <ArrowUpRight data-icon="inline-end" /></a>
                      </Button>
                    </div>
                  </div>
                )}

                <div className={`grid gap-4 ${paymentMethod === "USDT" ? "md:grid-cols-2" : "md:grid-cols-1"}`}>
                  {paymentMethod === "USDT" && <div className="flex flex-col gap-2"><Label htmlFor="challenge-sender-wallet" className="text-slate-200">Your sending wallet</Label><Input id="challenge-sender-wallet" autoComplete="off" value={walletAddress} onChange={(event) => setWalletAddress(event.target.value)} placeholder="Wallet address used to send the fee" className="border-slate-700 bg-slate-900 text-white placeholder:text-slate-500" /></div>}
                  <div className="flex flex-col gap-2">
                    <Label htmlFor={paymentMethod === "INR" ? "challenge-upi-reference" : "challenge-transaction-hash"} className="text-slate-200">{paymentMethod === "INR" ? "UPI transaction reference (UTR)" : "Transaction hash"}</Label>
                    <Input
                      id={paymentMethod === "INR" ? "challenge-upi-reference" : "challenge-transaction-hash"}
                      autoComplete="off"
                      value={paymentMethod === "INR" ? upiReference : transactionHash}
                      onChange={(event) => paymentMethod === "INR" ? setUpiReference(event.target.value) : setTransactionHash(event.target.value)}
                      placeholder={paymentMethod === "INR" ? "Enter the reference from your UPI app" : "Paste your transaction hash"}
                      className="border-slate-700 bg-slate-900 font-mono text-white placeholder:text-slate-500"
                    />
                  </div>
                </div>
                <Button type="button" onClick={submitPayment} disabled={submitting || (paymentMethod === "INR" ? !upiReference.trim() : !currentAddress || !transactionHash.trim() || !walletAddress.trim())} className="h-11 self-start bg-[#d6b66b] font-semibold text-[#111315] hover:bg-[#e2c982]">
                  <TrendingUp data-icon="inline-start" />{submitting ? "Submitting…" : paymentMethod === "INR" ? `Submit ₹${inrAmount.toLocaleString("en-IN", { maximumFractionDigits: 2 })} fee` : `Submit ${CURRENCY.format(plan.fee)} fee`}
                </Button>
                {message && <p className="text-sm text-slate-300" role="status">{message}</p>}
                <p className="flex items-start gap-2 text-xs leading-5 text-slate-500"><Check className="mt-0.5 size-3 shrink-0 text-amber-200" /> Payments are reviewed by the team. Confirm the selected method, amount, network, and receiving details before transferring.</p>
              </CardContent>
            </Card>
          </>
        ) : null}

        {status === "pending_payment" && (
          <Card className="border-amber-300/25 bg-[#181b1f] text-slate-100">
            <CardHeader><CardTitle className="text-white">Payment under review</CardTitle></CardHeader>
            <CardContent className="flex flex-col gap-2 text-sm leading-6 text-slate-400">
              <p>Your Challenge fee has been submitted. The virtual starting balance is not available until the payment is approved.</p>
              {data.paymentReview?.transactionId && <p>Transaction: <span className="break-all font-mono text-slate-200">{data.paymentReview.transactionId}</span></p>}
              {data.paymentReview?.amount > 0 && data.paymentReview?.paymentCurrency === "INR" && data.paymentReview?.inrAmount ? (
                <p>Fee submitted: ₹{Number(data.paymentReview.inrAmount).toLocaleString("en-IN", { maximumFractionDigits: 2 })} INR · {CURRENCY.format(data.paymentReview.amount)} equivalent</p>
              ) : data.paymentReview?.amount > 0 ? (
                <p>Fee submitted: {CURRENCY.format(data.paymentReview.amount)} USDT</p>
              ) : null}
            </CardContent>
          </Card>
        )}

        {status === "passed" && (
          <Card className="border-emerald-500/30 bg-[#181b1f] text-slate-100">
            <CardHeader><CardTitle className="text-white">Evaluation passed</CardTitle></CardHeader>
            <CardContent className="flex flex-col gap-2 text-sm leading-6 text-slate-400">
              <p>Your equity target and minimum trading-day requirements are complete. Your {plan.name.replace("Challenge", "Funded")} account now has {CURRENCY.format(plan.startingBalance)} in fresh starting equity. Evaluation profits did not carry over. {plan.key === "challenge_5k" ? "This tier has no separate cash reward." : "You can also submit a one-time reward claim based on 50% of recorded positive simulated profit, subject to manual approval."}</p>
              {participant.challenge_passed_at && <p>Passed on {new Date(participant.challenge_passed_at).toLocaleString()}.</p>}
            </CardContent>
          </Card>
        )}

        {status === "passed" && <ChallengeRewardCard plan={plan} passedEquity={participant.challenge_passed_equity == null ? null : Number(participant.challenge_passed_equity)} rewardRequest={data.rewardRequest || null} recipientName={participant.username || participant.email || "EliteFund Trader"} onSubmitted={() => { void mutate() }} />}

        {status === "failed" && metrics && (
          <Card className="border-slate-700 bg-[#181b1f] text-slate-100">
            <CardHeader><CardTitle className="text-white">Evaluation ended at {CURRENCY.format(Number(metrics.equity) || 0)}</CardTitle></CardHeader>
            <CardContent className="text-sm leading-6 text-slate-400">
              The server recorded a breach of the daily loss or maximum drawdown limit. New positions are disabled. Choose another plan above to request a fresh evaluation.
            </CardContent>
          </Card>
        )}
      </div>
    </main>
  )
}

function Metric({ label, value, detail }: { label: string; value: string; detail?: string }) {
  return (
    <div className="rounded-lg border border-slate-700 bg-slate-900/60 p-4">
      <p className="text-xs text-slate-500">{label}</p>
      <p className="mt-1 font-mono text-sm font-semibold text-white">{value}</p>
      {detail && <p className="mt-1 text-xs text-amber-100">{detail}</p>}
    </div>
  )
}

function Rule({ title, value, detail }: { title: string; value: string; detail: string }) {
  return (
    <div className="rounded-lg border border-slate-700 bg-slate-900/50 p-4">
      <div className="flex items-center justify-between gap-3"><p className="text-sm font-medium text-slate-200">{title}</p><span className="font-mono text-sm font-semibold text-amber-100">{value}</span></div>
      <p className="mt-2 text-xs leading-5 text-slate-400">{detail}</p>
    </div>
  )
}
