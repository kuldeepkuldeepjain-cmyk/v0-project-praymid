import Link from "next/link"
import { ArrowRight, ChartNoAxesCombined, ChevronDown, Eye, Wallet } from "lucide-react"

const moments = [
  { icon: Eye, label: "Review account terms", detail: "Check fees, available markets, and limits first." },
  { icon: Wallet, label: "Fund only if appropriate", detail: "Deposits are optional and reviewed before a balance update." },
  { icon: ChartNoAxesCombined, label: "Choose your next step", detail: "Funding does not place a trade or guarantee a result." },
]

export function LandingFundingInvite() {
  return (
    <section id="add-funds" aria-labelledby="funding-invite-title" className="elite-funding-invite elite-section-divider scroll-mt-20">
      <div className="mx-auto grid max-w-7xl items-center gap-10 px-5 py-14 sm:px-8 sm:py-16 lg:grid-cols-[1fr_0.9fr] lg:gap-20 lg:px-10">
        <div className="max-w-xl">
          <p className="elite-eyebrow">Before you fund an account</p>
          <h2 id="funding-invite-title" className="mt-4 text-balance text-3xl font-semibold tracking-tight sm:text-4xl">
            Understand the account before you deposit.
          </h2>
          <p className="elite-copy mt-4 text-base">
            Review the applicable fees, account rules, and risks before deciding whether to fund a normal account. Deposits are optional; trading can result in losses.
          </p>
          <div className="mt-7 flex flex-col items-start gap-4 sm:flex-row sm:items-center">
            <Link href="#accounts" className="elite-button elite-button-primary">
              Review account options <ArrowRight aria-hidden="true" />
            </Link>
            <Link href="/participant/login" className="elite-inline-link">
              Already have an account? Sign in <ArrowRight aria-hidden="true" />
            </Link>
          </div>
          <p className="elite-copy mt-5 text-sm">
            Adding funds does not place a trade. Top-ups require payment review. Trading involves risk and returns are not guaranteed.
          </p>
        </div>

        <div className="elite-funding-flow" aria-label="Things to consider before funding a normal account">
          <div className="elite-funding-flow-header flex items-center justify-between gap-4">
            <span className="font-mono text-xs font-semibold tracking-wider uppercase">Before you start</span>
            <span className="elite-funding-flow-tag">Normal account</span>
          </div>
          <p className="elite-funding-flow-lead mt-6 text-balance text-xl font-semibold">A few things to check first.</p>
          <ol className="mt-3 flex flex-col">
            {moments.map(({ icon: Icon, label, detail }) => (
              <li key={label} className="elite-funding-flow-step flex items-start gap-4 py-4">
                <span className="elite-funding-flow-icon flex size-10 shrink-0 items-center justify-center rounded-xl">
                  <Icon className="size-5" aria-hidden="true" />
                </span>
                <span className="flex flex-col gap-1">
                  <strong className="text-sm font-semibold">{label}</strong>
                  <span className="elite-copy text-sm">{detail}</span>
                </span>
              </li>
            ))}
          </ol>
          <details className="elite-funding-flow-footer text-sm">
            <summary className="flex cursor-pointer items-center justify-between gap-4 font-semibold">
              What happens after I add funds? <ChevronDown className="size-4 shrink-0" aria-hidden="true" />
            </summary>
            <p className="pt-3">Your top-up is reviewed first. Your balance updates only after approval, and you decide what to do next.</p>
          </details>
        </div>
      </div>
    </section>
  )
}
