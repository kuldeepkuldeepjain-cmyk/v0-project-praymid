"use client"

import Link from "next/link"
import { BookOpen, ClipboardCheck, FileText, ShieldCheck, Target, WalletCards } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"

interface LearnMoreDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

const steps = [
  {
    icon: FileText,
    title: "Compare the terms",
    description: "Review the current fee, targets, drawdown limits, eligibility, and withdrawal conditions before choosing a program.",
  },
  {
    icon: ClipboardCheck,
    title: "Complete account setup",
    description: "Create an account and complete any required profile or identity checks for the program you select.",
  },
  {
    icon: WalletCards,
    title: "Follow payment review",
    description: "Submit payment through the available checkout flow. A submitted payment remains pending until it has been reviewed.",
  },
  {
    icon: Target,
    title: "Trade within the rules",
    description: "Challenge evaluations are simulated. Follow the account-specific trading rules and read the applicable execution terms.",
  },
]

export function LearnMoreDialog({ open, onOpenChange }: LearnMoreDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85dvh] overflow-y-auto border-border bg-card text-card-foreground sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-2xl font-semibold tracking-tight">
            <BookOpen aria-hidden="true" className="size-6 text-primary" />
            How EliteFund works
          </DialogTitle>
          <DialogDescription className="text-pretty leading-relaxed">
            Compare the published terms before deciding whether a trading program is right for you.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-5 py-2">
          <div className="rounded-xl border border-primary/20 bg-primary/5 p-4">
            <p className="text-sm leading-relaxed text-foreground">
              Challenge evaluations use simulated trading. Program capacity is not cash held for you, and passing a challenge does not guarantee profits or payouts. Trading involves risk, including the possible loss of amounts paid.
            </p>
          </div>

          <ol className="flex flex-col gap-3" aria-label="Program steps">
            {steps.map(({ icon: Icon, title, description }, index) => (
              <li key={title} className="flex items-start gap-4 rounded-xl border border-border bg-background p-4">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary" aria-hidden="true">
                  <Icon className="size-5" />
                </span>
                <div className="flex min-w-0 flex-col gap-1">
                  <h3 className="text-sm font-semibold">{index + 1}. {title}</h3>
                  <p className="text-sm leading-relaxed text-muted-foreground">{description}</p>
                </div>
              </li>
            ))}
          </ol>

          <div className="flex flex-col gap-3 border-t border-border pt-4 sm:flex-row">
            <Button asChild className="min-h-11">
              <Link href="/funded-trading-accounts" onClick={() => onOpenChange(false)}>Review account options</Link>
            </Button>
            <Button type="button" variant="outline" className="min-h-11" onClick={() => onOpenChange(false)}>
              <ShieldCheck data-icon="inline-start" />Close
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
