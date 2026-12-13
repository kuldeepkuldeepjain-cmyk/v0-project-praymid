import { NextRequest, NextResponse } from "next/server"
import { query } from "@/lib/db"
import { requireParticipantSession } from "@/lib/auth-middleware"

export async function GET(request: NextRequest) {
  const auth = await requireParticipantSession(request)
  if (!auth.ok) return auth.response

  try {
    const [participant] = await query<{ account_type: string; account_balance: number | null; bonus_balance: number | null; challenge_status: string | null; restart_required: boolean; tier_used: boolean; restart_pending: boolean; tier_pending: boolean }>(
      `SELECT p.account_type, p.account_balance, p.bonus_balance, p.challenge_status,
          ((p.account_type = 'funded' AND p.funded_breach_status = 'breached')
          OR (p.account_type = 'challenge' AND (p.challenge_status = 'failed'
            OR (p.challenge_failed_at IS NOT NULL AND p.challenge_status IN ('pending_payment', 'payment_rejected'))))) AS restart_required,
          EXISTS (SELECT 1 FROM topup_requests t WHERE t.participant_id = p.id AND t.payment_method = 'funded_tier') AS tier_used,
          EXISTS (SELECT 1 FROM topup_requests t WHERE t.participant_id = p.id AND t.payment_method = 'funded_tier'
            AND LOWER(t.status) IN ('pending', 'pending_collection', 'processing')) AS tier_pending,
          EXISTS (SELECT 1 FROM topup_requests t WHERE t.participant_id = p.id
            AND LOWER(t.status) IN ('pending', 'pending_collection', 'processing')
            AND (CASE WHEN p.account_type = 'funded' THEN p.funded_breach_at ELSE p.challenge_failed_at END IS NULL
              OR t.created_at >= CASE WHEN p.account_type = 'funded' THEN p.funded_breach_at ELSE p.challenge_failed_at END)) AS restart_pending
       FROM participants p WHERE p.id = $1`,
      [auth.participantId],
    )

    if (!participant) return NextResponse.json({ success: false, message: "User not found" }, { status: 404 })

    return NextResponse.json({
      success: true,
      fundedRestartRequired: participant.restart_required,
      recoveryPending: participant.restart_required && participant.restart_pending,
      fundedTierAvailable: participant.restart_required
        ? !participant.restart_pending
        : participant.account_type === "funded"
          ? !participant.tier_pending
          : participant.account_type === "challenge"
            && (participant.challenge_status || "not_started") === "not_started"
            && participant.account_balance != null
            && Number(participant.account_balance) === 0
            && Number(participant.bonus_balance || 0) === 0
            ? !participant.tier_pending
            : !participant.tier_used && !participant.tier_pending,
    })
  } catch (error) {
    console.error("Top-up availability check failed:", error)
    return NextResponse.json({ success: false, message: "Unable to check funding options" }, { status: 500 })
  }
}
