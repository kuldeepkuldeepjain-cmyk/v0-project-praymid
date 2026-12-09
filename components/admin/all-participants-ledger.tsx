"use client"

import { useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import {
  Loader2,
  TrendingDown,
  TrendingUp,
  ChevronLeft,
  ChevronRight,
  Download,
  ArrowUpDown,
  Search,
  Trash2,
} from "lucide-react"
import { useToast } from "@/hooks/use-toast"
import { adminFetch } from "@/lib/auth"

interface LedgerEntry {
  id: string
  participantEmail: string
  participantName: string
  participantMobile?: string | null
  participantSerial?: string | null
  type: "transaction" | "contribution" | "payout" | "prediction" | "forex_trade" | "topup"
  subType: string
  amount: number
  status: string
  date: string
  description: string
  balanceBefore?: number | null
  balanceAfter?: number | null
  [key: string]: any
}

const TYPE_STYLES: Record<string, string> = {
  contribution: "bg-blue-500/10 text-blue-400 border-blue-500/20",
  payout:       "bg-purple-500/10 text-purple-400 border-purple-500/20",
  transaction:  "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
  prediction:   "bg-orange-500/10 text-orange-400 border-orange-500/20",
  forex_trade:  "bg-sky-500/10 text-sky-400 border-sky-500/20",
  topup:        "bg-cyan-500/10 text-cyan-400 border-cyan-500/20",
}

const STATUS_STYLES: Record<string, string> = {
  completed:       "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
  approved:        "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
  success:         "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
  pending:         "bg-amber-500/10 text-amber-400 border-amber-500/20",
  processing:      "bg-amber-500/10 text-amber-400 border-amber-500/20",
  request_pending: "bg-amber-500/10 text-amber-400 border-amber-500/20",
  rejected:        "bg-red-500/10 text-red-400 border-red-500/20",
  failed:          "bg-red-500/10 text-red-400 border-red-500/20",
  declined:        "bg-red-500/10 text-red-400 border-red-500/20",
}

export function AllParticipantsLedger() {
  const [entries, setEntries] = useState<LedgerEntry[]>([])
  const [loading, setLoading] = useState(false)
  const [filterType, setFilterType] = useState("all")
  const [filterParticipant, setFilterParticipant] = useState("")
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc")
  const [currentPage, setCurrentPage] = useState(0)
  const [totalEntries, setTotalEntries] = useState(0)
  const [totalPages, setTotalPages] = useState(0)
  const [clearing, setClearing] = useState(false)
  const limit = 50
  const { toast } = useToast()

  // Reset to page 0 when filters change
  useEffect(() => { setCurrentPage(0) }, [filterType, filterParticipant, sortOrder])
  useEffect(() => { fetchAllLedgers() }, [filterType, filterParticipant, sortOrder, currentPage])

  const fetchAllLedgers = async () => {
    setLoading(true)
    try {
      const offset = currentPage * limit
      const res = await adminFetch(
        `/api/admin/all-ledger?type=${filterType}&participant=${filterParticipant}&sortBy=date&order=${sortOrder}&limit=${limit}&offset=${offset}`
      )
      const data = await res.json()
      if (!res.ok) {
        toast({ title: "Error", description: "Failed to load ledger", variant: "destructive" })
        return
      }
      setEntries(data.data || [])
      setTotalEntries(data.pagination?.total || 0)
      setTotalPages(data.pagination?.totalPages || 0)
    } catch {
      toast({ title: "Error", description: "Failed to load ledger", variant: "destructive" })
    } finally {
      setLoading(false)
    }
  }

  const handleClearLedger = async () => {
    if (!confirm("⚠️ Are you sure you want to delete ALL ledger records? This action cannot be undone.")) {
      return
    }
    if (!confirm("Click OK again to confirm you want to permanently delete all ledger records.")) {
      return
    }

    setClearing(true)
    try {
      const res = await adminFetch("/api/admin/clear-all-ledger", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirm: "CLEAR_ALL_LEDGER" }),
      })
      const data = await res.json()

      if (data.success) {
        toast({
          title: "Ledger Cleared",
          description: "All ledger records have been permanently deleted.",
          variant: "destructive",
        })
        setEntries([])
        setTotalEntries(0)
        setCurrentPage(0)
      } else {
        toast({ title: "Error", description: data.error || "Failed to clear ledger", variant: "destructive" })
      }
    } catch (error) {
      toast({ title: "Error", description: "Failed to clear ledger", variant: "destructive" })
    } finally {
      setClearing(false)
    }
  }

  const exportToCSV = () => {
    const rows = [
      ["Date", "Participant", "Email", "Mobile", "Type", "Description", "Amount", "Balance After", "Status"],
      ...entries.map((e) => [
        new Date(e.date).toLocaleDateString("en-IN"),
        e.participantName,
        e.participantEmail,
        e.participantMobile || "",
        e.type,
        e.description,
        (e.amount >= 0 ? "+" : "") + `USDT ${Math.abs(e.amount).toFixed(2)}`,
        e.balanceAfter != null ? `USDT ${Number(e.balanceAfter).toFixed(2)}` : "-",
        e.status,
      ]),
    ]
      .map((r) => r.map((c) => `"${c}"`).join(","))
      .join("\n")

    const a = document.createElement("a")
    a.href = URL.createObjectURL(new Blob([rows], { type: "text/csv" }))
    a.download = `ledger-${new Date().toISOString().split("T")[0]}.csv`
    a.click()
  }

  const formatDate = (d: string) =>
    new Date(d).toLocaleDateString("en-IN", { month: "short", day: "numeric", year: "numeric" })

  const formatTime = (d: string) =>
    new Date(d).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: true })

  return (
    <Card className="bg-slate-900 border-slate-700/60 shadow-none">
      <CardHeader className="px-5 py-4 border-b border-slate-700/60">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3 flex-1">
            <Select value={filterType} onValueChange={setFilterType}>
              <SelectTrigger aria-label="Ledger transaction type" className="w-40 bg-slate-800 border-slate-600 text-white">
                <SelectValue placeholder="Filter by type" />
              </SelectTrigger>
              <SelectContent className="bg-slate-800 border-slate-600">
                <SelectItem value="all">All Types</SelectItem>
                <SelectItem value="transaction">Transactions</SelectItem>
                <SelectItem value="contribution">Contributions</SelectItem>
                <SelectItem value="payout">Payouts</SelectItem>
                <SelectItem value="prediction">Predictions</SelectItem>
                <SelectItem value="forex_trade">Forex trades</SelectItem>
                <SelectItem value="topup">Top-ups</SelectItem>
              </SelectContent>
            </Select>

            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
              <Input
                aria-label="Search ledger by participant email"
                placeholder="Search participant email..."
                value={filterParticipant}
                onChange={e => setFilterParticipant(e.target.value)}
                className="pl-10 bg-slate-800 border-slate-600 text-white placeholder:text-slate-500"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" disabled={!filterParticipant && filterType === "all" && sortOrder === "desc"} onClick={() => { setFilterParticipant(""); setFilterType("all"); setSortOrder("desc"); setCurrentPage(0) }}>Clear filters</Button>
            <Button
              onClick={() => setSortOrder(sortOrder === "desc" ? "asc" : "desc")}
              variant="outline"
              size="sm"
              className="border-slate-600 text-slate-300 hover:bg-slate-700"
            >
              <ArrowUpDown className="h-4 w-4 mr-1" />
              {sortOrder === "desc" ? "Newest first" : "Oldest first"}
            </Button>

            <Button
              onClick={exportToCSV}
              size="sm"
              className="bg-cyan-600 hover:bg-cyan-500 text-white font-semibold"
            >
              <Download className="h-4 w-4 mr-1" />
              Export current page
            </Button>

            <Button
              onClick={handleClearLedger}
              disabled={clearing || loading}
              size="sm"
              variant="destructive"
              className="bg-red-600 hover:bg-red-500 text-white font-semibold"
            >
              {clearing ? (
                <><Loader2 className="h-4 w-4 mr-1 animate-spin" />Clearing...</>
              ) : (
                <><Trash2 className="h-4 w-4 mr-1" />Delete all ledger records</>
              )}
            </Button>
          </div>
        </div>
      </CardHeader>

      <CardContent className="p-0">
        {loading ? (
          <div className="flex items-center justify-center h-48">
            <Loader2 className="h-5 w-5 animate-spin text-slate-500" />
          </div>
        ) : entries.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-48">
            <p className="text-sm text-slate-500">No transactions found</p>
            <p className="text-xs text-slate-600 mt-1">Try adjusting your filters</p>
          </div>
        ) : (
          <>
            <div role="region" aria-label="Ledger records, scroll horizontally for more columns" tabIndex={0} className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="bg-slate-800/50 hover:bg-slate-800/50 border-b border-slate-700/60">
                    <TableHead className="text-xs font-semibold text-slate-400 py-2.5 pl-5">Date</TableHead>
                    <TableHead className="text-xs font-semibold text-slate-400 py-2.5">Participant</TableHead>
                    <TableHead className="text-xs font-semibold text-slate-400 py-2.5">Type</TableHead>
                    <TableHead className="text-xs font-semibold text-slate-400 py-2.5">Description</TableHead>
                    <TableHead className="text-xs font-semibold text-slate-400 py-2.5 text-right">Amount</TableHead>
                    <TableHead className="text-xs font-semibold text-slate-400 py-2.5 text-right">Balance</TableHead>
                    <TableHead className="text-xs font-semibold text-slate-400 py-2.5 pr-5">Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {entries.map((entry) => (
                    <TableRow
                      key={entry.id}
                      className="border-b border-slate-800 hover:bg-slate-800/40 transition-colors"
                    >
                      <TableCell className="py-2.5 pl-5">
                        <div className="text-xs font-medium text-slate-300">{formatDate(entry.date)}</div>
                        <div className="text-xs text-slate-500">{formatTime(entry.date)}</div>
                      </TableCell>
                      <TableCell className="py-2.5">
                        <div className="text-xs font-medium text-slate-200 truncate max-w-[140px]">
                          {entry.participantName}
                        </div>
                        <div className="text-xs text-slate-500 truncate max-w-[140px]">
                          {entry.participantEmail}
                        </div>
                        {entry.participantMobile && (
                          <div className="text-xs text-slate-600 truncate max-w-[140px]">
                            {entry.participantMobile}
                          </div>
                        )}
                      </TableCell>
                      <TableCell className="py-2.5">
                        <Badge
                          variant="outline"
                          className={`text-xs font-medium px-2 py-0 capitalize ${TYPE_STYLES[entry.type] ?? "bg-slate-700 text-slate-400 border-slate-600"}`}
                        >
                          {entry.type}
                        </Badge>
                      </TableCell>
                      <TableCell className="py-2.5 min-w-[220px] max-w-[320px]">
                        <p className="text-xs text-slate-300">{entry.description}</p>
                        {entry.trade && (
                          <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-slate-500">
                            <span>Entry: {entry.trade.entryPrice != null ? Number(entry.trade.entryPrice).toLocaleString("en-US", { maximumFractionDigits: 8 }) : "—"}</span>
                            <span>Exit: {entry.trade.exitPrice != null ? Number(entry.trade.exitPrice).toLocaleString("en-US", { maximumFractionDigits: 8 }) : "—"}</span>
                            <span className={Number(entry.trade.pnl) >= 0 ? "text-emerald-400" : "text-red-400"}>
                              {entry.trade.pnlLabel}: {Number(entry.trade.pnl) >= 0 ? "+" : "−"}USDT {Math.abs(Number(entry.trade.pnl) || 0).toFixed(2)}
                            </span>
                            {entry.trade.pips != null && <span>{Number(entry.trade.pips).toFixed(1)} pips</span>}
                          </div>
                        )}
                      </TableCell>
                      <TableCell className="py-2.5 text-right">
                        <div className="flex items-center justify-end gap-1">
                          {entry.amount < 0
                            ? <TrendingDown className="h-3.5 w-3.5 text-red-400" />
                            : <TrendingUp className="h-3.5 w-3.5 text-emerald-400" />
                          }
                          <span className={`text-xs font-bold ${entry.amount >= 0 ? "text-emerald-400" : "text-red-400"}`}>
                            {entry.amount >= 0 ? "+" : ""}USDT {Math.abs(entry.amount).toFixed(2)}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell className="py-2.5 text-right">
                        {entry.balanceAfter != null ? (
                          <span className="text-xs font-semibold text-cyan-400">
                            USDT {Number(entry.balanceAfter).toFixed(2)}
                          </span>
                        ) : (
                          <span className="text-xs text-slate-500">-</span>
                        )}
                      </TableCell>
                      <TableCell className="py-2.5 pr-5">
                        <Badge
                          variant="outline"
                          className={`text-xs font-medium px-2 py-0 capitalize ${STATUS_STYLES[entry.status?.toLowerCase()] ?? "bg-slate-700 text-slate-400 border-slate-600"}`}
                        >
                          {entry.status}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            {totalPages > 1 && (
              <div className="flex items-center justify-between px-5 py-3 border-t border-slate-700/60">
                <span className="text-xs text-slate-500">Page {currentPage + 1} of {totalPages}</span>
                <div className="flex items-center gap-1">
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-7 w-7 p-0 bg-slate-800 border-slate-700 text-slate-400 hover:bg-slate-700"
                    onClick={() => setCurrentPage((p) => Math.max(0, p - 1))}
                    disabled={currentPage === 0}
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-7 w-7 p-0 bg-slate-800 border-slate-700 text-slate-400 hover:bg-slate-700"
                    onClick={() => setCurrentPage((p) => Math.min(totalPages - 1, p + 1))}
                    disabled={currentPage >= totalPages - 1}
                  >
                    <ChevronRight className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            )}
          </>
        )}
      </CardContent>
    </Card>
  )
}
