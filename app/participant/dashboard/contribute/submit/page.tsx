"use client"

import type React from "react"
import { PageLoader } from "@/components/ui/page-loader"
import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { ArrowLeft, CheckCircle2, Loader2, ImageIcon } from "lucide-react"
import { useToast } from "@/hooks/use-toast"
import { clearParticipantAuth, isParticipantAuthenticated } from "@/lib/auth"
import { createClient } from "@/lib/supabase/client"

export default function SubmitContributionPage() {
  const router = useRouter()
  const { toast } = useToast()
  const [mounted, setMounted] = useState(false)
  const [participantData, setParticipantData] = useState<any>(null)
  const [transactionHash, setTransactionHash] = useState("")
  const [screenshot, setScreenshot] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [hasPendingSubmission, setHasPendingSubmission] = useState(false)
  const [checkingPending, setCheckingPending] = useState(true)

  const isAuthenticated = isParticipantAuthenticated()

  const checkPendingSubmission = async () => {
    setCheckingPending(true)
    try {
      const supabase = createClient()
      const { data, error } = await supabase
        .from("payment_submissions")
        .select("id, status, created_at")
        .eq("participant_email", participantData?.email)
        .eq("status", "pending")
        .maybeSingle()

      if (!error && data) {
        setHasPendingSubmission(true)
      } else {
        setHasPendingSubmission(false)
      }
    } catch (err) {
      console.error("Error checking pending submission:", err)
      setHasPendingSubmission(false)
    } finally {
      setCheckingPending(false)
    }
  }

  useEffect(() => {
    setMounted(true)
    if (!isAuthenticated) {
      router.push("/participant/login")
      return
    }
    const storedData = localStorage.getItem("participantData")
    if (storedData) {
      setParticipantData(JSON.parse(storedData))
    }
  }, [router, isAuthenticated])

  useEffect(() => {
    if (participantData?.email) {
      checkPendingSubmission()
    }
  }, [participantData])

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      const reader = new FileReader()
      reader.onloadend = () => {
        setScreenshot(reader.result as string)
      }
      reader.readAsDataURL(file)
    }
  }

  const handleSubmit = async () => {
    if (!transactionHash || !screenshot) {
      toast({
        title: "Missing Information",
        description: "Please provide both transaction hash and screenshot",
        variant: "destructive",
      })
      return
    }

    // Double-check for pending submission before proceeding
    if (hasPendingSubmission) {
      toast({
        title: "Submission Already Pending",
        description: "You already have a payment awaiting approval. Please wait for verification.",
        variant: "destructive",
      })
      return
    }

    setIsSubmitting(true)

    // Set a timeout to prevent infinite loading
    const timeoutId = setTimeout(() => {
      setIsSubmitting(false)
      toast({
        title: "Request Timeout",
        description: "The submission is taking too long. Please check your internet connection and try again.",
        variant: "destructive",
      })
    }, 30000) // 30 second timeout

    try {
      console.log("[v0] Validating submission data...")
      
      // Validate screenshot size (base64 can be very large)
      const screenshotSize = screenshot.length
      
      if (screenshotSize > 10000000) { // ~10MB in base64
        toast({
          title: "File Too Large",
          description: "This screenshot is too large to submit. Please compress or resize it and try again.",
          variant: "destructive",
        })
        setIsSubmitting(false)
        clearTimeout(timeoutId)
        return
      }

      console.log("[v0] Calling submit-payment API...")
      
      // Use the API route instead of direct Supabase insert
      const response = await fetch("/api/participant/submit-payment", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: participantData.email,
          wallet: participantData.wallet_address || participantData.bep20_address || "",
          paymentMethod: "USDT_BEP20",
          screenshot: screenshot,
          transactionHash: transactionHash,
          bep20Address: participantData.bep20_address,
        }),
      })

      console.log("[v0] API response status:", response.status)
      const data = await response.json()
      console.log("[v0] API response data:", data)

      if (response.status === 401) {
        clearParticipantAuth()
        window.location.assign("/participant/login?reason=session-expired")
        return
      }

      if (!response.ok) {
        console.error("[v0] API error:", data)
        throw new Error(data.message || data.error || "Failed to submit payment")
      }

      // Clear the timeout
      clearTimeout(timeoutId)

      // Set pending submission state immediately
      setHasPendingSubmission(true)

      toast({
        title: "Submission Successful!",
        description: "Your contribution is being verified. You'll be notified once approved.",
      })
      
      setIsSubmitting(false)

      // Clear form
      setTransactionHash("")
      setScreenshot(null)

    } catch (error: unknown) {
      clearTimeout(timeoutId)
      const err = error as Error
      console.error("[v0] Submission error:", err.message || err)
      
      toast({
        title: "Submission Failed",
        description: err.message || "Please try again or contact support",
        variant: "destructive",
      })
      
      setIsSubmitting(false)
    }
  }

  if (!mounted || !participantData || checkingPending) {
    return <PageLoader variant="subpage" />
  }

  // If user already has pending submission, show status page
  if (hasPendingSubmission) {
    return (
      <div className="participant-home-workspace min-h-dvh bg-background pb-24 font-sans text-foreground">
        {/* Header */}
        <header className="sticky top-0 z-40 border-b border-border bg-background/95 backdrop-blur">
          <div className="mx-auto flex max-w-md items-center gap-3 px-4 py-3">
            <Button asChild variant="ghost" size="icon" className="size-11 shrink-0">
              <Link href="/participant/dashboard/contribute" aria-label="Back to contributions"><ArrowLeft aria-hidden="true" /></Link>
            </Button>
            <h1 className="text-lg font-semibold text-foreground">Payment status</h1>
          </div>
        </header>

        <main className="mx-auto flex max-w-md flex-col gap-6 px-4 py-8">
          {/* Pending Status Card */}
          <Card className="border-primary/30 bg-primary/10 text-card-foreground shadow-none">
            <CardContent className="p-6 text-center">
              <div className="mx-auto mb-4 flex size-16 items-center justify-center rounded-full bg-primary/10 text-primary">
                <CheckCircle2 aria-hidden="true" className="size-8" />
              </div>
              <h2 className="text-xl font-bold mb-2">Pending Approval</h2>
              <p className="text-sm leading-relaxed text-muted-foreground">
                Your payment proof has been submitted and is under review.
              </p>
            </CardContent>
          </Card>

          {/* Info Card */}
          <Card className="border-border bg-card text-card-foreground">
            <CardContent className="flex flex-col gap-3 p-5">
              <div className="flex items-start gap-3">
                <div className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                  <CheckCircle2 aria-hidden="true" className="size-4" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-foreground">Payment submitted</p>
                  <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                    Your contribution is under review. The status will update after staff review.
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Back Button */}
          <Link href="/participant/dashboard">
            <Button className="min-h-11 w-full bg-primary text-primary-foreground hover:bg-primary/90">
              Back to Dashboard
            </Button>
          </Link>

          {/* Additional Info */}
          <div className="text-center space-y-2">
            <p className="text-sm text-muted-foreground">
              Your payment remains pending until staff review.
            </p>
            <p className="text-sm text-muted-foreground">
              You cannot submit another payment while one is pending.
            </p>
          </div>
        </main>
      </div>
    )
  }

  return (
    <div className="participant-home-workspace min-h-dvh bg-background pb-24 font-sans text-foreground">
      {/* Sticky Header */}
      <header className="sticky top-0 z-40 border-b border-border bg-background/95 backdrop-blur">
        <div className="mx-auto flex max-w-2xl items-center gap-3 px-4 py-3">
          <Button asChild variant="ghost" size="icon" className="size-11 shrink-0">
            <Link href="/participant/dashboard/contribute" aria-label="Back to contributions"><ArrowLeft aria-hidden="true" /></Link>
          </Button>
          <h1 className="text-lg font-semibold text-foreground">Submit proof</h1>
        </div>
      </header>

      <main className="mx-auto flex max-w-2xl flex-col gap-6 px-4 py-6">
        {/* Transaction Hash */}
        <Card className="border-border bg-card shadow-none">
          <CardContent className="flex flex-col gap-4 p-5">
            <div>
              <Label htmlFor="txHash" className="text-sm font-medium text-foreground">
                Transaction Hash
              </Label>
              <Input
                id="txHash"
                placeholder="0x..."
                value={transactionHash}
                onChange={(e) => setTransactionHash(e.target.value)}
                className="mt-2"
              />
              <p className="mt-1 text-sm text-muted-foreground">Find this in your wallet app or on BscScan.</p>
            </div>
          </CardContent>
        </Card>

        {/* Screenshot Upload */}
        <Card className="border-border bg-card shadow-none">
          <CardContent className="p-5">
            <Label htmlFor="proof-screenshot" className="mb-3 block text-sm font-medium text-foreground">Transaction screenshot</Label>

            {screenshot ? (
              <div className="relative">
                <img
                  src={screenshot || "/placeholder.svg"}
                  alt="Transaction screenshot"
                  className="w-full rounded-xl border border-border"
                />
                <Button
                  variant="outline"
                  size="sm"
                  className="absolute top-2 right-2 bg-transparent"
                  onClick={() => setScreenshot(null)}
                >
                  Change
                </Button>
              </div>
            ) : (
              <label className="flex h-48 cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-border transition-colors hover:border-primary hover:bg-primary/5 focus-within:outline-none focus-within:ring-2 focus-within:ring-ring">
                <ImageIcon aria-hidden="true" className="mb-3 size-10 text-muted-foreground" />
                <span className="text-sm text-muted-foreground">Tap to upload screenshot</span>
                <input id="proof-screenshot" type="file" accept="image/*" onChange={handleFileChange} className="sr-only" aria-label="Choose transaction screenshot" />
              </label>
            )}
          </CardContent>
        </Card>

        {/* Submit Button */}
        <Button
          type="button"
          onClick={handleSubmit}
          disabled={!transactionHash || !screenshot || isSubmitting}
          className="min-h-14 w-full text-base font-semibold"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="h-5 w-5 mr-2 animate-spin" />
              Submitting...
            </>
          ) : (
            <>
              <CheckCircle2 className="h-5 w-5 mr-2" />
              Submit for Verification
            </>
          )}
        </Button>

        {/* Info */}
        <p className="text-center text-sm leading-relaxed text-muted-foreground">
          After you submit, your proof remains pending until staff review. Check the status page for updates.
        </p>
      </main>
    </div>
  )
}
