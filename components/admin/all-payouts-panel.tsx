"use client"

import { useMemo, useState } from "react"
import useSWR from "swr"
import {
  ArrowDownToLine,
  CheckCircle2,
  Clock3,
  Copy,
  Ellipsis,
  Eye,
  Loader2,
  RefreshCw,
  Search,
  Wallet,
  XCircle,
} from "lucide-react"
import { toast } from "@/hooks/use-toast"
import { adminFetch } from "@/lib/auth"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Textarea } from "@/components/ui/textarea"

type PayoutStatus = "processing" | "completed" | "rejected"

interface PayoutRecord {
  id: string
  serial_number: string
  participant_email: string
  amount: number
  status: string
  payout_method: string
  wallet_address: string
  transaction_hash: string
  redirect_to_email: string
  redirect_to_serial: string
  admin_notes: string
  created_at: string
  updated_at: string
  processed_at: string | null
  full_name: string
  mobile_number: string
  account_balance: number
  wallet_balance_before: number
  wallet_balance_after: number
}

interface PayoutResponse {
  success: boolean
  payouts: PayoutRecord[]
  error?: string
}

const currency = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" })
const dateTime = new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeStyle: "short" })
const terminalStatuses = new Set(["completed", "rejected", "cancelled"])
const EMPTY_PAYOUTS: PayoutRecord[] = []

function formatMoney(value: number) {
  return currency.format(Number.isFinite(value) ? value : 0)
}

function formatDate(value?: string | null) {
  if (!value) return "—"
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? "—" : dateTime.format(date)
}

function statusBadgeClass(status: string) {
  switch (status.toLowerCase()) {
    case "approved":
    case "processing":
      return "border-primary/25 bg-primary/10 text-primary"
    case "completed":
      return "border-primary bg-primary text-primary-foreground"
    case "rejected":
    case "cancelled":
      return "border-destructive/25 bg-destructive/10 text-destructive"
    default:
      return "border-border bg-muted text-muted-foreground"
  }
}

function csvCell(value: unknown) {
  const raw = String(value ?? "")
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw
  return `"${safe.replace(/"/g, '""')}"`
}

function PayoutStatusBadge({ status }: { status: string }) {
  const label = status ? status[0].toUpperCase() + status.slice(1) : "Pending"
  return <Badge variant="outline" className={statusBadgeClass(status || "pending")}>{label}</Badge>
}

function PayoutActions({
  payout,
  onDetails,
  onAction,
}: {
  payout: PayoutRecord
  onDetails: (payout: PayoutRecord) => void
  onAction: (payout: PayoutRecord, status: PayoutStatus) => void
}) {
  const isTerminal = terminalStatuses.has(payout.status.toLowerCase())
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm" aria-label={`Actions for payout ${payout.serial_number}`}>
          <Ellipsis data-icon="inline-start" />
          Actions
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-48">
        <DropdownMenuItem onSelect={() => onDetails(payout)}>
          <Eye /> View payout details
        </DropdownMenuItem>
        {!isTerminal && <DropdownMenuSeparator />}
        {!isTerminal && payout.status.toLowerCase() !== "processing" && (
          <DropdownMenuItem disabled={!payout.wallet_address} onSelect={() => onAction(payout, "processing")}>
            <Clock3 /> Move to processing
          </DropdownMenuItem>
        )}
        {!isTerminal && (
          <DropdownMenuItem disabled={!payout.wallet_address} onSelect={() => onAction(payout, "completed")}>
            <CheckCircle2 /> Mark completed
          </DropdownMenuItem>
        )}
        {!isTerminal && (
          <DropdownMenuItem variant="destructive" onSelect={() => onAction(payout, "rejected")}>
            <XCircle /> Reject and refund
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export function AllPayoutsPanel() {
  const [statusFilter, setStatusFilter] = useState("all")
  const [search, setSearch] = useState("")
  const [detailsPayout, setDetailsPayout] = useState<PayoutRecord | null>(null)
  const [action, setAction] = useState<{ payout: PayoutRecord; status: PayoutStatus } | null>(null)
  const [transactionHash, setTransactionHash] = useState("")
  const [rejectionReason, setRejectionReason] = useState("")
  const [updatingId, setUpdatingId] = useState<string | null>(null)

  const requestKey = `/api/admin/all-payouts${statusFilter === "all" ? "" : `?status=${encodeURIComponent(statusFilter)}`}`
  const { data, error, isLoading, isValidating, mutate } = useSWR<PayoutResponse>(
    requestKey,
    async (url: string) => {
      const response = await adminFetch(url)
      const result = await response.json()
      if (!response.ok || !result.success) throw new Error(result.error || "Could not load payout records")
      return result
    },
    { revalidateOnFocus: true, keepPreviousData: true },
  )

  const payouts = data?.payouts ?? EMPTY_PAYOUTS
  const visiblePayouts = useMemo(() => {
    const query = search.trim().toLowerCase()
    if (!query) return payouts
    return payouts.filter((payout) => [
      payout.serial_number,
      payout.participant_email,
      payout.full_name,
      payout.mobile_number,
      payout.wallet_address,
      payout.transaction_hash,
      payout.payout_method,
      payout.redirect_to_email,
      payout.redirect_to_serial,
      payout.admin_notes,
    ].some((value) => (value || "").toLowerCase().includes(query)))
  }, [payouts, search])

  const pendingCount = payouts.filter((payout) => ["pending", "matched", "approved"].includes(payout.status.toLowerCase())).length
  const processingCount = payouts.filter((payout) => payout.status.toLowerCase() === "processing").length
  const completedCount = payouts.filter((payout) => payout.status.toLowerCase() === "completed").length

  const beginAction = (payout: PayoutRecord, status: PayoutStatus) => {
    if (["processing", "completed"].includes(status) && !payout.wallet_address) {
      toast({ title: "Payout address missing", description: "Add a payout address before processing or completing this request.", variant: "destructive" })
      return
    }
    setTransactionHash("")
    setRejectionReason("")
    setAction({ payout, status })
  }

  const submitAction = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!action || updatingId) return
    if (action.status === "rejected" && !rejectionReason.trim()) {
      toast({ title: "Reason required", description: "Add a rejection reason so the participant understands the decision.", variant: "destructive" })
      return
    }

    setUpdatingId(action.payout.id)
    try {
      const response = await adminFetch("/api/admin/update-payout-status", {
        method: "POST",
        body: JSON.stringify({
          payoutId: action.payout.id,
          status: action.status,
          transactionHash: action.status === "completed" ? transactionHash.trim() || undefined : undefined,
          adminNotes: action.status === "rejected" ? rejectionReason.trim() : undefined,
        }),
      })
      const result = await response.json()
      if (!response.ok || !result.success) throw new Error(result.error || "Could not update payout")
      const titles: Record<PayoutStatus, string> = {
        processing: "Payout moved to processing",
        completed: "Payout marked completed",
        rejected: "Payout rejected and refunded",
      }
      toast({ title: titles[action.status], description: `Record ${action.payout.serial_number} was updated.` })
      setAction(null)
      await mutate()
    } catch (updateError) {
      toast({
        title: "Payout update failed",
        description: updateError instanceof Error ? updateError.message : "Could not update payout",
        variant: "destructive",
      })
    } finally {
      setUpdatingId(null)
    }
  }

  const copyAddress = async (address: string) => {
    if (!address) return
    try {
      await navigator.clipboard.writeText(address)
      toast({ title: "Address copied", description: "The payout address was copied to your clipboard." })
    } catch {
      toast({ title: "Copy failed", description: "Your browser did not allow clipboard access.", variant: "destructive" })
    }
  }

  const exportCsv = () => {
    const headers = [
      "Serial #", "Participant Email", "Full Name", "Mobile", "Amount", "Status", "Payout Method",
      "Wallet Address", "Transaction Hash", "Redirect Email", "Redirect Serial", "Account Balance",
      "Balance Before", "Balance After", "Admin Notes", "Created At", "Updated At",
    ]
    const rows = visiblePayouts.map((payout) => [
      payout.serial_number, payout.participant_email, payout.full_name, payout.mobile_number,
      payout.amount.toFixed(2), payout.status, payout.payout_method, payout.wallet_address,
      payout.transaction_hash, payout.redirect_to_email, payout.redirect_to_serial,
      payout.account_balance.toFixed(2), payout.wallet_balance_before.toFixed(2),
      payout.wallet_balance_after.toFixed(2), payout.admin_notes,
      formatDate(payout.created_at), formatDate(payout.updated_at),
    ])
    const csv = [headers, ...rows].map((row) => row.map(csvCell).join(",")).join("\r\n")
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }))
    const link = document.createElement("a")
    link.href = url
    link.download = `payout-records-${new Date().toISOString().slice(0, 10)}.csv`
    link.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    toast({ title: "Export ready", description: `${visiblePayouts.length} filtered payout records exported.` })
  }

  const clearFilters = () => {
    setSearch("")
    setStatusFilter("all")
  }

  const isLoadingError = error instanceof Error ? error.message : "Could not load payout records. Please try again."
  const actionTitle = action?.status === "processing"
    ? "Move payout to processing?"
    : action?.status === "completed"
      ? "Complete this payout?"
      : "Reject and refund this payout?"

  return (
    <section aria-labelledby="all-payouts-title" className="w-full min-w-0">
      <Card className="min-w-0 overflow-hidden border-border/70 shadow-sm">
        <CardHeader className="gap-4 border-b border-border/70 bg-card p-4 sm:p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-sm font-medium text-primary">
                <Wallet aria-hidden="true" /> Payout operations
              </div>
              <CardTitle id="all-payouts-title" className="mt-2 text-xl font-semibold text-foreground sm:text-2xl">
                All payout records
              </CardTitle>
              <CardDescription className="mt-1 max-w-2xl text-sm leading-relaxed">
                Review payout requests, verify destinations, and track processing from one place.
              </CardDescription>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" onClick={() => void mutate()} disabled={isValidating}>
                <RefreshCw data-icon="inline-start" className={isValidating ? "animate-spin" : undefined} />
                Refresh
              </Button>
              <Button onClick={exportCsv} disabled={isLoading || visiblePayouts.length === 0}>
                <ArrowDownToLine data-icon="inline-start" />
                Export {visiblePayouts.length} CSV
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <SummaryCard label="Awaiting action" value={pendingCount} description="Pending, matched, or approved" icon={<Clock3 aria-hidden="true" />} />
            <SummaryCard label="In processing" value={processingCount} description="Requests currently being handled" icon={<RefreshCw aria-hidden="true" />} />
            <SummaryCard label="Completed" value={completedCount} description="Completed in the current status view" icon={<CheckCircle2 aria-hidden="true" />} />
          </div>
        </CardHeader>

        <CardContent className="min-w-0 space-y-4 p-4 sm:p-6">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex min-w-0 flex-1 flex-col gap-3 sm:flex-row">
              <div className="relative min-w-0 flex-1">
                <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                <Input
                  aria-label="Search payout records"
                  placeholder="Search reference, participant, wallet, or transaction hash"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  className="pl-9"
                />
              </div>
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger aria-label="Filter payouts by status" className="w-full sm:w-52">
                  <SelectValue placeholder="All statuses" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All statuses</SelectItem>
                  <SelectItem value="pending">Pending</SelectItem>
                  <SelectItem value="matched">Matched</SelectItem>
                  <SelectItem value="approved">Approved</SelectItem>
                  <SelectItem value="processing">Processing</SelectItem>
                  <SelectItem value="completed">Completed</SelectItem>
                  <SelectItem value="rejected">Rejected</SelectItem>
                  <SelectItem value="cancelled">Cancelled</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <Button variant="ghost" onClick={clearFilters} disabled={!search && statusFilter === "all"}>
              Clear filters
            </Button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground" role="status" aria-live="polite">
            <span>{isLoading ? "Loading payout records…" : `Showing ${visiblePayouts.length} of ${payouts.length} loaded records`}</span>
            {statusFilter !== "all" && <span>Server filtered by {statusFilter}</span>}
          </div>

          {error ? (
            <div role="alert" className="flex flex-col items-start gap-3 rounded-lg border border-destructive/30 bg-destructive/5 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="font-medium text-destructive">Payout records could not be loaded</p>
                <p className="mt-1 text-sm text-muted-foreground">{isLoadingError}</p>
              </div>
              <Button variant="outline" onClick={() => void mutate()}>Try again</Button>
            </div>
          ) : (
            <>
              <div className="space-y-3 md:hidden">
                {isLoading ? <PayoutCardsLoading /> : visiblePayouts.map((payout) => (
                  <article key={payout.id} className="min-w-0 rounded-xl border border-border bg-card p-4 shadow-sm">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="break-all font-mono text-xs text-muted-foreground">{payout.serial_number}</p>
                        <h3 className="mt-1 truncate font-semibold text-foreground">{payout.full_name}</h3>
                        <p className="break-all text-sm text-muted-foreground">{payout.participant_email}</p>
                      </div>
                      <PayoutStatusBadge status={payout.status} />
                    </div>
                    <div className="mt-4 grid grid-cols-2 gap-3 border-t border-border pt-3">
                      <div>
                        <p className="text-xs text-muted-foreground">Requested amount</p>
                        <p className="mt-1 text-lg font-semibold tabular-nums text-foreground">{formatMoney(payout.amount)}</p>
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs text-muted-foreground">Method</p>
                        <p className="mt-1 truncate text-sm font-medium text-foreground">{payout.payout_method || "—"}</p>
                      </div>
                      <div className="col-span-2 min-w-0">
                        <p className="text-xs text-muted-foreground">Destination</p>
                        <p className="mt-1 break-all font-mono text-xs text-foreground">{payout.wallet_address || "Address not provided"}</p>
                      </div>
                      <div className="col-span-2">
                        <p className="text-xs text-muted-foreground">Submitted</p>
                        <p className="mt-1 text-sm text-foreground">{formatDate(payout.created_at)}</p>
                      </div>
                    </div>
                    <div className="mt-4 flex flex-wrap gap-2 border-t border-border pt-3">
                      <Button variant="outline" size="sm" onClick={() => setDetailsPayout(payout)}>
                        <Eye data-icon="inline-start" /> Details
                      </Button>
                      <PayoutActions payout={payout} onDetails={setDetailsPayout} onAction={beginAction} />
                    </div>
                  </article>
                ))}
                {!isLoading && visiblePayouts.length === 0 && <EmptyPayouts hasFilters={Boolean(search || statusFilter !== "all")} onClear={clearFilters} />}
              </div>

              <div className="hidden min-w-0 overflow-hidden rounded-xl border border-border md:block">
                <div className="max-h-[min(62vh,720px)] overflow-auto">
                  <Table>
                    <TableHeader className="sticky top-0 z-10 bg-muted/95 backdrop-blur">
                      <TableRow>
                        <TableHead className="min-w-56">Payout / participant</TableHead>
                        <TableHead className="min-w-32 text-right">Amount</TableHead>
                        <TableHead className="min-w-32">Status</TableHead>
                        <TableHead className="min-w-56">Destination</TableHead>
                        <TableHead className="min-w-40">Submitted</TableHead>
                        <TableHead className="w-32 text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {isLoading ? <PayoutTableLoading /> : visiblePayouts.map((payout) => (
                        <TableRow key={payout.id} className="align-top hover:bg-muted/40">
                          <TableCell className="max-w-72">
                            <p className="truncate font-mono text-xs text-muted-foreground">{payout.serial_number}</p>
                            <p className="mt-1 truncate font-medium text-foreground" title={payout.full_name}>{payout.full_name}</p>
                            <p className="mt-0.5 break-all text-xs text-muted-foreground">{payout.participant_email}</p>
                          </TableCell>
                          <TableCell className="text-right tabular-nums">
                            <p className="font-semibold text-foreground">{formatMoney(payout.amount)}</p>
                            <p className="mt-1 text-xs text-muted-foreground">{payout.payout_method || "—"}</p>
                          </TableCell>
                          <TableCell>
                            <PayoutStatusBadge status={payout.status} />
                            <p className="mt-1 text-xs text-muted-foreground">Updated {formatDate(payout.updated_at)}</p>
                          </TableCell>
                          <TableCell className="max-w-64">
                            <p className="break-all font-mono text-xs text-foreground" title={payout.wallet_address}>
                              {payout.wallet_address || "Address not provided"}
                            </p>
                            {payout.wallet_address && (
                              <Button variant="ghost" size="sm" className="mt-1 h-7 px-2" onClick={() => void copyAddress(payout.wallet_address)}>
                                <Copy data-icon="inline-start" /> Copy address
                              </Button>
                            )}
                          </TableCell>
                          <TableCell className="text-sm text-muted-foreground">{formatDate(payout.created_at)}</TableCell>
                          <TableCell className="text-right">
                            <PayoutActions payout={payout} onDetails={setDetailsPayout} onAction={beginAction} />
                          </TableCell>
                        </TableRow>
                      ))}
                      {!isLoading && visiblePayouts.length === 0 && (
                        <TableRow><TableCell colSpan={6}><EmptyPayouts hasFilters={Boolean(search || statusFilter !== "all")} onClear={clearFilters} /></TableCell></TableRow>
                      )}
                    </TableBody>
                  </Table>
                </div>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      <Dialog open={Boolean(detailsPayout)} onOpenChange={(open) => { if (!open) setDetailsPayout(null) }}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto border-border bg-card text-card-foreground sm:max-w-2xl" style={{ backgroundColor: "var(--card)", boxShadow: "0 24px 64px color-mix(in srgb, var(--foreground) 16%, transparent)" }}>
          {detailsPayout && <PayoutDetails payout={detailsPayout} onCopyAddress={copyAddress} />}
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(action)} onOpenChange={(open) => { if (!open && !updatingId) setAction(null) }}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto border-border bg-card text-card-foreground" style={{ backgroundColor: "var(--card)", boxShadow: "0 24px 64px color-mix(in srgb, var(--foreground) 16%, transparent)" }}>
          <DialogHeader>
            <DialogTitle>{actionTitle}</DialogTitle>
            <DialogDescription>
              {action?.payout && <>{action.payout.serial_number} · {formatMoney(action.payout.amount)} for {action.payout.full_name}</>}
            </DialogDescription>
          </DialogHeader>
          {action && (
            <form onSubmit={submitAction} className="space-y-4">
              {action.status === "processing" && (
                <p className="rounded-lg border border-border bg-muted/50 p-3 text-sm leading-relaxed text-muted-foreground">
                  The request will be marked as processing. Verify the payout destination before sending funds.
                </p>
              )}
              {action.status === "completed" && (
                <div className="space-y-3">
                  <p className="rounded-lg border border-border bg-muted/50 p-3 text-sm leading-relaxed text-muted-foreground">
                    Only complete this record after confirming the transfer was sent to the displayed destination. This action records the payout as paid.
                  </p>
                  <div className="space-y-2">
                    <Label htmlFor="payout-transaction-hash">Transaction hash <span className="font-normal text-muted-foreground">(optional)</span></Label>
                    <Input id="payout-transaction-hash" value={transactionHash} onChange={(event) => setTransactionHash(event.target.value)} maxLength={256} placeholder="Paste the blockchain transaction hash" />
                  </div>
                </div>
              )}
              {action.status === "rejected" && (
                <div className="space-y-2">
                  <p className="rounded-lg border border-destructive/25 bg-destructive/5 p-3 text-sm leading-relaxed text-muted-foreground">
                    Rejecting this request refunds {formatMoney(action.payout.amount)} to the participant&apos;s balance. A reason is required and will be recorded for the participant.
                  </p>
                  <Label htmlFor="payout-rejection-reason">Rejection reason</Label>
                  <Textarea id="payout-rejection-reason" value={rejectionReason} onChange={(event) => setRejectionReason(event.target.value)} maxLength={1000} required placeholder="Explain why this payout cannot be completed" rows={4} />
                  <p className="text-right text-xs text-muted-foreground">{rejectionReason.length}/1000</p>
                </div>
              )}
              <DialogFooter>
                <Button type="button" variant="outline" disabled={Boolean(updatingId)} onClick={() => setAction(null)}>Cancel</Button>
                <Button type="submit" variant={action.status === "rejected" ? "destructive" : "default"} disabled={updatingId === action.payout.id || (action.status === "rejected" && !rejectionReason.trim())}>
                  {updatingId === action.payout.id ? <Loader2 data-icon="inline-start" className="animate-spin" /> : action.status === "rejected" ? <XCircle data-icon="inline-start" /> : <CheckCircle2 data-icon="inline-start" />}
                  {updatingId === action.payout.id ? "Saving…" : action.status === "processing" ? "Confirm processing" : action.status === "completed" ? "Confirm completion" : "Reject and refund"}
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </section>
  )
}

function SummaryCard({ label, value, description, icon }: { label: string; value: number; description: string; icon: React.ReactNode }) {
  return (
    <div className="flex min-w-0 items-start gap-3 rounded-xl border border-border bg-background p-3 sm:p-4">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">{icon}</span>
      <div className="min-w-0">
        <p className="text-sm font-medium text-muted-foreground">{label}</p>
        <p className="mt-0.5 text-2xl font-semibold tabular-nums text-foreground">{value.toLocaleString()}</p>
        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{description}</p>
      </div>
    </div>
  )
}

function PayoutDetails({ payout, onCopyAddress }: { payout: PayoutRecord; onCopyAddress: (address: string) => void }) {
  const rows: Array<[string, string]> = [
    ["Payout method", payout.payout_method || "—"],
    ["Wallet balance before", formatMoney(payout.wallet_balance_before)],
    ["Wallet balance after", formatMoney(payout.wallet_balance_after)],
    ["Current account balance", formatMoney(payout.account_balance)],
    ["Mobile", payout.mobile_number || "—"],
    ["Redirect email", payout.redirect_to_email || "—"],
    ["Redirect reference", payout.redirect_to_serial || "—"],
    ["Transaction hash", payout.transaction_hash || "—"],
    ["Created", formatDate(payout.created_at)],
    ["Last updated", formatDate(payout.updated_at)],
    ["Processed", formatDate(payout.processed_at)],
  ]
  return (
    <>
      <DialogHeader>
        <DialogTitle>Payout details</DialogTitle>
        <DialogDescription>{payout.serial_number} · {payout.participant_email}</DialogDescription>
      </DialogHeader>
      <div className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-border bg-background p-4">
        <div>
          <p className="text-sm text-muted-foreground">Requested amount</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums text-foreground">{formatMoney(payout.amount)}</p>
        </div>
        <PayoutStatusBadge status={payout.status} />
      </div>
      <dl className="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2">
        <DetailItem label="Participant" value={payout.full_name} />
        <DetailItem label="Payout reference" value={payout.serial_number} mono />
        <div className="min-w-0 sm:col-span-2">
          <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Destination address</dt>
          <dd className="mt-1 flex items-start gap-2">
            <code className="min-w-0 flex-1 break-all text-sm text-foreground">{payout.wallet_address || "Address not provided"}</code>
            {payout.wallet_address && <Button type="button" variant="outline" size="sm" onClick={() => void onCopyAddress(payout.wallet_address)}><Copy data-icon="inline-start" /> Copy</Button>}
          </dd>
        </div>
        {rows.map(([label, value]) => <DetailItem key={label} label={label} value={value} mono={label === "Transaction hash"} />)}
        <div className="sm:col-span-2">
          <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Admin notes</dt>
          <dd className="mt-1 whitespace-pre-wrap break-words text-sm text-foreground">{payout.admin_notes || "No notes"}</dd>
        </div>
      </dl>
    </>
  )
}

function DetailItem({ label, value, mono = false }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</dt>
      <dd className={`mt-1 break-words text-sm text-foreground ${mono ? "font-mono" : ""}`}>{value}</dd>
    </div>
  )
}

function PayoutCardsLoading() {
  return <div className="space-y-3">{Array.from({ length: 3 }).map((_, index) => <Skeleton key={index} className="h-52 w-full rounded-xl" />)}</div>
}

function PayoutTableLoading() {
  return <>{Array.from({ length: 5 }).map((_, index) => (
    <TableRow key={index}>
      {Array.from({ length: 6 }).map((__, cellIndex) => <TableCell key={cellIndex}><Skeleton className="h-5 w-full max-w-40" /></TableCell>)}
    </TableRow>
  ))}</>
}

function EmptyPayouts({ hasFilters, onClear }: { hasFilters: boolean; onClear: () => void }) {
  return (
    <div className="flex flex-col items-center gap-2 px-4 py-12 text-center">
      <Wallet aria-hidden="true" className="text-muted-foreground" />
      <p className="font-medium text-foreground">{hasFilters ? "No matching payout records" : "No payout records yet"}</p>
      <p className="max-w-sm text-sm leading-relaxed text-muted-foreground">{hasFilters ? "Try another search or clear your filters to see more records." : "Payout requests will appear here when they are submitted."}</p>
      {hasFilters && <Button variant="outline" size="sm" onClick={onClear}>Clear filters</Button>}
    </div>
  )
}
