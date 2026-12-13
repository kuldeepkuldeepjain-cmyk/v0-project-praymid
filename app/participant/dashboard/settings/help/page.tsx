"use client"

import { useState, useEffect, useCallback } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { ArrowLeft, MessageSquare, Mail, Loader2, CheckCircle, Clock, RefreshCw, ShieldCheck } from "lucide-react"
import { useToast } from "@/hooks/use-toast"
import { isParticipantAuthenticated } from "@/lib/auth"

interface SupportTicket {
  id: string
  subject: string
  message: string
  status: "open" | "in_progress" | "resolved" | "closed"
  priority: string
  created_at: string
  admin_response?: string
}

const STATUS_STYLES: Record<SupportTicket["status"], string> = {
  open: "border-amber-400/30 bg-amber-400/10 text-amber-200",
  in_progress: "border-sky-400/30 bg-sky-400/10 text-sky-200",
  resolved: "border-emerald-400/30 bg-emerald-400/10 text-emerald-200",
  closed: "border-border bg-muted text-muted-foreground",
}

const STATUS_LABELS: Record<SupportTicket["status"], string> = {
  open: "Open",
  in_progress: "In Progress",
  resolved: "Resolved",
  closed: "Closed",
}

export default function HelpPage() {
  const router = useRouter()
  const { toast } = useToast()
  const [mounted, setMounted] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [tickets, setTickets] = useState<SupportTicket[]>([])
  const [loadingTickets, setLoadingTickets] = useState(true)
  const [ticketsError, setTicketsError] = useState("")
  const [supportForm, setSupportForm] = useState({
    subject: "",
    message: "",
  })

  const isAuthenticated = isParticipantAuthenticated()

  const fetchTickets = useCallback(async () => {
    try {
      const res = await fetch("/api/support/tickets", { credentials: "include", cache: "no-store" })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || !data.success) throw new Error(data.error || "Ticket history is unavailable right now.")
      setTickets(Array.isArray(data.tickets) ? data.tickets : [])
      setTicketsError("")
    } catch (error) {
      console.error("[v0] Failed to load support tickets:", error)
      setTicketsError("We could not load your support history. Please try again.")
    } finally {
      setLoadingTickets(false)
    }
  }, [])

  useEffect(() => {
    setMounted(true)
    if (!isAuthenticated) {
      router.push("/participant/login")
      return
    }
    fetchTickets()
    const interval = setInterval(fetchTickets, 20000)
    return () => clearInterval(interval)
  }, [router, isAuthenticated, fetchTickets])

  const handleSubmitSupport = async () => {
    if (!supportForm.subject || !supportForm.message) {
      toast({ title: "Error", description: "Please fill in all fields", variant: "destructive" })
      return
    }

    setIsSubmitting(true)
    try {
      const res = await fetch("/api/support/tickets", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subject: supportForm.subject, message: supportForm.message }),
      })
      const data = await res.json()
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Failed to submit request")
      }
      setSubmitted(true)
      toast({ title: "Submitted", description: "Your support request has been sent" })
      setSupportForm({ subject: "", message: "" })
      fetchTickets()
      setTimeout(() => setSubmitted(false), 3000)
    } catch (error) {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to submit request",
        variant: "destructive",
      })
    } finally {
      setIsSubmitting(false)
    }
  }

  if (!mounted) {
    return (
      <div className="participant-home-workspace flex min-h-dvh items-center justify-center bg-background px-4 text-foreground" role="status">
        <Loader2 aria-hidden="true" className="size-5 animate-spin text-primary" />
        <span className="sr-only">Loading support workspace</span>
      </div>
    )
  }

  return (
    <div className="participant-home-workspace min-h-dvh bg-background pb-24 font-sans text-foreground">
      <header className="sticky top-0 z-40 border-b border-border bg-background/95 backdrop-blur">
        <div className="mx-auto flex max-w-3xl items-center gap-3 px-4 py-3 sm:px-8">
          <Button asChild variant="ghost" size="icon" className="size-11 shrink-0">
            <Link href="/participant/dashboard/profile" aria-label="Back to profile"><ArrowLeft aria-hidden="true" /></Link>
          </Button>
          <div>
            <p className="text-xs font-medium uppercase tracking-[0.16em] text-primary">Account settings</p>
            <h1 className="text-lg font-semibold">Help & Support</h1>
          </div>
        </div>
      </header>

      <main className="mx-auto flex max-w-3xl flex-col gap-6 px-4 py-6 sm:px-8">
        {/* Contact Support */}
        <Card className="border-border bg-card shadow-none">
          <CardContent className="flex flex-col gap-4 p-5">
            <div className="flex items-center gap-3">
              <div className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <MessageSquare aria-hidden="true" className="size-5" />
              </div>
              <div>
                <h3 className="font-semibold">Contact support</h3>
                <p className="text-sm text-muted-foreground">Can&apos;t find what you&apos;re looking for?</p>
              </div>
            </div>

            <div className="mb-5 rounded-lg border border-border bg-background p-3 text-sm">
              <p className="font-medium text-foreground">Contact us by email</p>
              <a href="mailto:support@elitefund.sbs" className="mt-2 inline-flex min-h-11 items-center text-primary hover:underline">support@elitefund.sbs</a>
            </div>

            {submitted ? (
              <div className="text-center py-8">
                <div className="mx-auto mb-4 flex size-16 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-300">
                  <CheckCircle aria-hidden="true" className="size-8" />
                </div>
                <h4 className="mb-2 font-semibold text-foreground">Request submitted</h4>
                <p className="text-sm text-muted-foreground">Your request is in the support queue. You can follow its status in Your Messages.</p>
              </div>
            ) : (
                <div className="flex flex-col gap-4">
                <div className="flex flex-col gap-2">
                  <Label htmlFor="support-subject">Subject</Label>
                  <Input
                    id="support-subject"
                    value={supportForm.subject}
                    onChange={(e) => setSupportForm({ ...supportForm, subject: e.target.value })}
                    placeholder="What do you need help with?"
                    className="min-h-11"
                  />
                </div>
                <div className="flex flex-col gap-2">
                  <Label htmlFor="support-message">Message</Label>
                  <Textarea
                    id="support-message"
                    value={supportForm.message}
                    onChange={(e) => setSupportForm({ ...supportForm, message: e.target.value })}
                    placeholder="Describe your issue in detail..."
                    rows={4}
                  />
                </div>
                <Button type="button" onClick={handleSubmitSupport} disabled={isSubmitting} className="min-h-11 w-full">
                  {isSubmitting ? <Loader2 data-icon="inline-start" className="animate-spin" /> : <Mail data-icon="inline-start" />}
                  {isSubmitting ? "Sending…" : "Send message"}
                </Button>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Private ticket history: the API scopes this list to the signed-in participant. */}
        <Card className="border-border bg-card shadow-none">
          <CardContent className="flex flex-col gap-4 p-5">
            <div className="flex items-center gap-3">
              <div className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <ShieldCheck aria-hidden="true" className="size-5" />
              </div>
              <div>
                <h3 className="font-semibold">Your messages</h3>
                <p className="text-sm text-muted-foreground">Only your private support conversation appears here.</p>
              </div>
            </div>

            {ticketsError ? (
              <Alert variant="destructive">
                <AlertTitle>Ticket history unavailable</AlertTitle>
                <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
                  <span>{ticketsError}</span>
                  <Button type="button" variant="outline" className="min-h-11" disabled={loadingTickets} onClick={() => { setLoadingTickets(true); void fetchTickets() }}>
                    <RefreshCw data-icon="inline-start" className={loadingTickets ? "animate-spin" : ""} />Try again
                  </Button>
                </AlertDescription>
              </Alert>
            ) : null}

            {loadingTickets ? (
              <div className="flex items-center justify-center gap-2 py-8 text-muted-foreground" role="status">
                <Loader2 aria-hidden="true" className="size-5 animate-spin" />Loading ticket history
              </div>
            ) : tickets.length === 0 ? (
              ticketsError ? null : <div className="py-8 text-center text-sm leading-relaxed text-muted-foreground">No messages yet. Submit a request above to start a conversation.</div>
            ) : (
              <div className="flex flex-col gap-3">
                {tickets.map((ticket) => (
                  <article key={ticket.id} className="flex flex-col gap-2 rounded-lg border border-border bg-background p-4">
                    <div className="flex items-start justify-between gap-3">
                      <p className="text-pretty text-sm font-medium leading-snug">{ticket.subject}</p>
                      <Badge variant="outline" className={`shrink-0 text-xs ${STATUS_STYLES[ticket.status]}`}>
                        {STATUS_LABELS[ticket.status]}
                      </Badge>
                    </div>
                    <p className="text-sm leading-relaxed text-muted-foreground">{ticket.message}</p>
                    <div className="flex items-center gap-1 text-xs text-muted-foreground">
                      <Clock aria-hidden="true" className="size-3" />
                      <time dateTime={ticket.created_at}>{new Date(ticket.created_at).toLocaleString()}</time>
                    </div>
                    {ticket.admin_response ? (
                      <div className="mt-2 rounded-md border border-primary/20 bg-primary/5 p-3">
                        <p className="mb-1 text-xs font-semibold text-primary">Support team</p>
                        <p className="text-sm leading-relaxed text-foreground">{ticket.admin_response}</p>
                      </div>
                    ) : null}
                  </article>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </main>
    </div>
  )
}
