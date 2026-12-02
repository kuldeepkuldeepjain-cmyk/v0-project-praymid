"use client"

import useSWR from "swr"
import { ArrowUpRight, Radio, RefreshCw } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { adminFetch } from "@/lib/auth"

type ActiveParticipant = {
  id: string
  email: string
  username: string | null
  last_activity: string
}

type PresenceResponse = {
  participants: ActiveParticipant[]
  activeCount: number
  generatedAt: string
}

async function loadPresence(): Promise<PresenceResponse> {
  const response = await adminFetch("/api/admin/participant-activity?view=active")
  if (!response.ok) throw new Error("Live presence is unavailable")
  const data = await response.json()
  if (!data.success) throw new Error(data.error || "Live presence is unavailable")
  return data
}

export function ActiveParticipantsSummary({ onViewActivity, viewLabel = "Activity" }: { onViewActivity?: () => void; viewLabel?: string }) {
  const { data, error, isLoading, isValidating, mutate } = useSWR("admin-active-participants", loadPresence, {
    refreshInterval: 15_000,
    revalidateOnFocus: true,
  })

  return (
    <Card className="border-border bg-card text-card-foreground" aria-label="Active participants">
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/15 text-primary"><Radio className="size-5" aria-hidden="true" /></span>
          <div>
            <CardTitle className="text-base">Active participants <span className="font-mono text-primary tabular-nums">{data ? data.activeCount : "—"}</span></CardTitle>
            <CardDescription className="text-xs">Signed-in sessions seen in the last 5 minutes · updates every 15 seconds</CardDescription>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button type="button" size="sm" variant="outline" aria-label="Refresh active participants" disabled={isValidating} onClick={() => void mutate()}>
            <RefreshCw data-icon="inline-start" className={isValidating ? "animate-spin" : ""} /> Refresh
          </Button>
          {onViewActivity && <Button type="button" size="sm" variant="secondary" onClick={onViewActivity}>{viewLabel} <ArrowUpRight data-icon="inline-end" /></Button>}
        </div>
      </CardHeader>
      <CardContent>
        {error && <p role="status" className="text-sm text-destructive">Could not update live presence. {data ? "Showing the last successful result." : "Try refreshing."}</p>}
        {isLoading && !data && <p role="status" className="text-sm text-muted-foreground">Checking active sessions…</p>}
        {data && (data.participants.length ? (
          <div className="flex max-h-36 flex-wrap gap-2 overflow-y-auto" aria-label="Participants active now">
            {data.participants.map((participant) => (
              <span key={participant.id} className="inline-flex max-w-full items-center gap-2 rounded-md border border-border bg-muted/50 px-3 py-1.5 text-sm text-foreground" title={participant.email}>
                <span className="size-2 shrink-0 rounded-full bg-primary" aria-hidden="true" />
                <span className="truncate">{participant.username || participant.email}</span>
              </span>
            ))}
            {data.activeCount > data.participants.length && <span className="self-center text-xs text-muted-foreground">Showing the most recent 100</span>}
          </div>
        ) : <p className="text-sm text-muted-foreground">No participants are active right now. New sessions will appear automatically.</p>)}
      </CardContent>
    </Card>
  )
}
