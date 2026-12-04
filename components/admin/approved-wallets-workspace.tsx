"use client"

import { useState } from "react"
import { Copy, ExternalLink, Search, Wallet } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { useToast } from "@/hooks/use-toast"

export interface ApprovedWallet {
  id: string
  walletAddress: string
  participantEmail: string
  participantName?: string
  approvedAmount?: number
  amount?: number
  txHash: string
  approvedAt: string
  collected: boolean
  collectedAt?: string
}

export function ApprovedWalletsWorkspace({ wallets, loading, error, compact = false, onRefresh }: {
  wallets: ApprovedWallet[]
  loading: boolean
  error?: Error
  compact?: boolean
  onRefresh: () => void
}) {
  const [search, setSearch] = useState("")
  const { toast } = useToast()
  const filtered = wallets.filter((wallet) => [wallet.walletAddress, wallet.participantEmail, wallet.participantName].some((value) => value?.toLowerCase().includes(search.toLowerCase())))
  const visible = compact ? [...filtered].sort((a, b) => new Date(b.approvedAt).getTime() - new Date(a.approvedAt).getTime()).slice(0, 4) : filtered

  const copyAddress = async (address: string) => {
    try {
      await navigator.clipboard.writeText(address)
      toast({ title: "Wallet address copied" })
    } catch {
      toast({ title: "Could not copy address", variant: "destructive" })
    }
  }

  return (
    <div className="flex flex-col gap-4">
      {!compact && <div className="relative max-w-sm">
        <label htmlFor="wallet-search" className="sr-only">Search wallet approvals</label>
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
        <Input id="wallet-search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search name, email, or address" className="bg-background pl-9" />
      </div>}
      {error ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-background p-4 text-sm">
          <p>Wallet approvals could not be loaded. Please try again.</p>
          <Button size="sm" variant="outline" onClick={onRefresh}>Retry</Button>
        </div>
      ) : loading ? (
        <p className="py-8 text-center text-sm text-muted-foreground" role="status">Loading approvals…</p>
      ) : visible.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed border-border bg-background px-4 py-10 text-center">
          <Wallet className="size-5 text-primary" aria-hidden="true" />
          <p className="text-sm font-medium">{search ? "No matching wallets" : "No approvals recorded"}</p>
          <p className="text-sm text-muted-foreground">{search ? "Try a different name, email, or wallet address." : "Approved wallets will appear here when they are recorded."}</p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-lg border border-border">
          {visible.map((wallet) => (
            <article key={wallet.id} className="flex flex-col gap-3 border-b border-border bg-background p-3 last:border-b-0 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="truncate text-sm font-semibold">{wallet.participantName || wallet.participantEmail}</p>
                  <Badge variant={wallet.collected ? "secondary" : "outline"}>{wallet.collected ? "Collected" : "Pending"}</Badge>
                </div>
                <p className="truncate text-sm text-muted-foreground">{wallet.participantEmail}</p>
                <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                  <code className="font-mono">{wallet.walletAddress ? `${wallet.walletAddress.slice(0, 8)}…${wallet.walletAddress.slice(-6)}` : "Address unavailable"}</code>
                  {wallet.walletAddress && <Button variant="ghost" size="icon-sm" aria-label={`Copy wallet address for ${wallet.participantEmail}`} onClick={() => void copyAddress(wallet.walletAddress)}><Copy /></Button>}
                  {wallet.txHash && <a href={`https://bscscan.com/tx/${encodeURIComponent(wallet.txHash)}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-primary hover:underline">View transaction <ExternalLink className="size-3" aria-hidden="true" /></a>}
                </div>
              </div>
              <div className="shrink-0 sm:text-right">
                <p className="font-mono text-sm font-semibold tabular-nums">${(wallet.approvedAmount ?? wallet.amount ?? 0).toLocaleString("en-US", { maximumFractionDigits: 2 })}</p>
                <time dateTime={wallet.approvedAt} className="text-xs text-muted-foreground">{wallet.approvedAt ? new Date(wallet.approvedAt).toLocaleDateString() : "Date unavailable"}</time>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  )
}
