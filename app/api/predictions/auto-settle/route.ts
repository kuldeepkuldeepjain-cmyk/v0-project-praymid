import { NextResponse } from "next/server"
import { requireParticipantSession } from "@/lib/auth-middleware"
import { getPool } from "@/lib/db"
import { settleExpiredPrediction } from "@/lib/prediction-settlement"

export async function POST(request: Request) {
  const auth = await requireParticipantSession()
  if (!auth.ok) return auth.response

  try {
    const { predictionId } = await request.json()
    if (typeof predictionId !== "string" || !/^[0-9a-f-]{36}$/i.test(predictionId)) {
      return NextResponse.json({ success: false, error: "Valid prediction ID required" }, { status: 400 })
    }
    const db = getPool()
    if (!db) return NextResponse.json({ success: false, error: "Database unavailable" }, { status: 503 })
    const email = auth.email.toLowerCase().trim()
    const { rows: [prediction] } = await db.query(
      `SELECT status, result, profit_loss, amount, balance_source FROM predictions
       WHERE id = $1 AND LOWER(participant_email) = $2`,
      [predictionId, email],
    )
    if (!prediction) return NextResponse.json({ success: false, error: "Prediction not found" }, { status: 404 })
    if (prediction.status === "settled") {
      const result = String(prediction.result)
      return NextResponse.json({ success: true, result, isWin: result === "won", isRefund: result === "refunded",
        profitLoss: Number(prediction.profit_loss), payout: result === "refunded" ? Number(prediction.amount) : result === "won" ? Number(prediction.amount) + Number(prediction.profit_loss) : 0 })
    }

    const outcome = await settleExpiredPrediction(predictionId, email)
    if (outcome === "not-due") return NextResponse.json({ success: false, error: "Trade has not expired" }, { status: 409 })
    if (outcome === "quote-unavailable") return NextResponse.json({ success: false, error: "Expiry quote unavailable; settlement will retry" }, { status: 503 })
    if (outcome === "already-settled") return NextResponse.json({ success: false, error: "Settlement in progress; please refresh" }, { status: 409 })
    return NextResponse.json({ success: true, ...outcome, isWin: outcome.result === "won", isRefund: outcome.result === "refunded" })
  } catch (error) {
    console.error("Prediction settlement failed:", error)
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}
