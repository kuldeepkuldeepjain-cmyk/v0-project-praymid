import { NextRequest, NextResponse } from "next/server"
import { requireAdminSession } from "@/lib/auth-middleware"
import { getPool } from "@/lib/db"
import { settleExpiredPrediction } from "@/lib/prediction-settlement"

export const maxDuration = 60

export async function POST(request: NextRequest) {
  const auth = await requireAdminSession(request)
  if (!auth.ok) return auth.response

  const db = getPool()
  if (!db) return NextResponse.json({ success: false, error: "Database unavailable" }, { status: 503 })
  try {
    const { rows } = await db.query<{ id: string }>(
      `SELECT id FROM predictions WHERE expiry_at <= NOW()
         AND (status = 'pending' OR (status = 'settling' AND expiry_at <= NOW() - INTERVAL '5 minutes'))
       ORDER BY expiry_at, id LIMIT 50`,
    )
    let closedCount = 0
    const errors: Array<{ betId: string; error: string }> = []
    for (let index = 0; index < rows.length; index += 10) {
      await Promise.all(rows.slice(index, index + 10).map(async ({ id }) => {
        try {
          const outcome = await settleExpiredPrediction(id)
          if (typeof outcome === "object") closedCount++
          else if (outcome === "quote-unavailable") errors.push({ betId: id, error: "Expiry quote unavailable; trade remains pending" })
        } catch (error) {
          console.error("Admin prediction close failed:", id, error)
          errors.push({ betId: id, error: "Settlement failed; trade remains pending" })
        }
      }))
    }
    return NextResponse.json({ success: errors.length === 0, closedCount, totalAttempted: rows.length, errors })
  } catch (error) {
    console.error("Admin prediction close failed:", error)
    return NextResponse.json({ success: false, error: "Could not close expired trades" }, { status: 500 })
  }
}
