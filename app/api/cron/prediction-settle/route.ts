import { NextRequest, NextResponse } from "next/server"
import { getPool } from "@/lib/db"
import { settleExpiredPrediction } from "@/lib/prediction-settlement"

export const maxDuration = 60

export async function GET(request: NextRequest) {
  if (!process.env.CRON_SECRET || request.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}`) {
    return new Response("Unauthorized", { status: 401 })
  }
  const db = getPool()
  if (!db) return new Response("Database unavailable", { status: 503 })

  const { rows } = await db.query<{ id: string }>(
    `SELECT id FROM predictions WHERE expiry_at <= NOW()
       AND (status = 'pending' OR (status = 'settling' AND expiry_at <= NOW() - INTERVAL '5 minutes'))
     ORDER BY expiry_at, id LIMIT 50`,
  )
  let settled = 0
  let deferred = 0
  for (let index = 0; index < rows.length; index += 10) {
    await Promise.all(rows.slice(index, index + 10).map(async ({ id }) => {
      try {
        const outcome = await settleExpiredPrediction(id)
        if (typeof outcome === "object") settled++
        else if (outcome === "quote-unavailable") deferred++
      } catch (error) {
        console.error("Prediction settlement failed:", id, error)
        deferred++
      }
    }))
  }
  return NextResponse.json({ settled, deferred }, { status: deferred ? 503 : 200 })
}
