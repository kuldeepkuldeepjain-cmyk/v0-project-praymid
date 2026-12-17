import { NextRequest, NextResponse } from "next/server"
import { requireParticipantSession } from "@/lib/auth-middleware"
import { withTransaction } from "@/lib/db"

const ACCOUNT_TYPES = new Set(["normal", "funded", "challenge"])

export async function POST(request: NextRequest) {
  const auth = await requireParticipantSession(request)
  if (!auth.ok) return auth.response

  let targetType: string
  try {
    const body = await request.json()
    targetType = typeof body?.accountType === "string" ? body.accountType.trim().toLowerCase() : ""
  } catch {
    return NextResponse.json({ success: false, message: "Choose a valid account type." }, { status: 400 })
  }
  if (!ACCOUNT_TYPES.has(targetType)) {
    return NextResponse.json({ success: false, message: "Choose a valid account type." }, { status: 400 })
  }

  try {
    const result = await withTransaction(async (client) => {
      const accountResult = await client.query(
        `SELECT id, email, account_type, account_balance, bonus_balance, account_frozen, is_frozen, status
         FROM participants WHERE id = $1 FOR UPDATE`,
        [auth.participantId],
      )
      const account = accountResult.rows[0]
      if (!account) return { status: 404, message: "Participant not found." }
      if (account.account_type === targetType) {
        return { status: 409, message: "You are already using this account type." }
      }
      if (!ACCOUNT_TYPES.has(account.account_type)) {
        return { status: 409, message: "This account type cannot be switched." }
      }
      if (account.account_frozen || account.is_frozen || account.status === "frozen") {
        return { status: 409, message: "Resolve your account restriction before switching accounts." }
      }
      if (account.account_balance == null || Number(account.account_balance) !== 0 || Number(account.bonus_balance || 0) !== 0) {
        return { status: 409, message: "Your account and bonus balances must both be $0.00 before switching." }
      }

      const trades = await client.query(
        `SELECT 1 FROM forex_trades
         WHERE LOWER(participant_email) = LOWER($1) AND status IN ('open', 'pending') LIMIT 1`,
        [account.email],
      )
      const payments = await client.query(
        `SELECT 1 FROM topup_requests
         WHERE (participant_id = $1 OR LOWER(participant_email) = LOWER($2))
           AND LOWER(status) IN ('pending', 'pending_collection', 'processing') LIMIT 1`,
        [account.id, account.email],
      )
      const payouts = await client.query(
        `SELECT 1 FROM payout_requests
         WHERE (participant_id = $1 OR LOWER(participant_email) = LOWER($2))
           AND LOWER(status) IN ('pending', 'processing') LIMIT 1`,
        [account.id, account.email],
      )
      if (trades.rowCount || payments.rowCount || payouts.rowCount) {
        return { status: 409, message: "Close open orders and wait for pending deposits or payouts to finish before switching." }
      }

      const updated = await client.query(
        `UPDATE participants SET
           account_type = $2,
           funded_amount = NULL,
           funded_initial_balance = NULL,
           funded_breach_status = 'clear',
           funded_breach_at = NULL,
           challenge_status = CASE WHEN $2 = 'challenge' THEN 'not_started' ELSE NULL END,
           challenge_plan_key = NULL,
           challenge_started_at = NULL,
           challenge_passed_at = NULL,
           challenge_passed_equity = NULL,
           challenge_failed_at = NULL,
           challenge_peak_equity = NULL,
           challenge_day_start_equity = NULL,
           challenge_day_start_date = NULL,
           challenge_trading_days = 0,
           challenge_last_trading_date = NULL,
           updated_at = NOW()
         WHERE id = $1 AND account_type = $3 AND account_balance = 0
           AND COALESCE(bonus_balance, 0) = 0
         RETURNING id, account_type, account_balance, bonus_balance, funded_amount,
           funded_initial_balance, funded_breach_status, challenge_status, challenge_plan_key`,
        [account.id, targetType, account.account_type],
      )
      if (!updated.rows[0]) return { status: 409, message: "Your account changed. Refresh and try again." }
      return { status: 200, participant: updated.rows[0] }
    })

    if ("message" in result) {
      return NextResponse.json({ success: false, message: result.message }, { status: result.status, headers: { "Cache-Control": "private, no-store" } })
    }
    return NextResponse.json({ success: true, participant: result.participant }, { headers: { "Cache-Control": "private, no-store" } })
  } catch (error) {
    console.error("Account switch error:", error)
    return NextResponse.json({ success: false, message: "Unable to switch accounts right now. Please try again." }, { status: 500 })
  }
}
