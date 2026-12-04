import "server-only"
import { getPool, withTransaction } from "@/lib/db"
import { getFundedBaseAmount, getFundedEquity, isFundedDrawdownBreached } from "@/lib/funded-account"
import { getPredictionExpiryQuote } from "@/lib/prediction-expiry-quote"

type Prediction = {
  id: string
  participant_email: string
  crypto_pair: string
  prediction_type: string
  amount: string
  entry_price: string
  expiry_at: Date | null
  balance_source: string | null
  status: string
}

type Settlement = { result: "won" | "lost" | "refunded"; profitLoss: number; payout: number; price: number; accountFrozen: boolean }

export async function settleExpiredPrediction(id: string, participantEmail?: string): Promise<Settlement | "not-due" | "already-settled" | "quote-unavailable"> {
  const db = getPool()
  if (!db) throw new Error("Database unavailable")
  const { rows: [candidate] } = await db.query<Prediction>(
    `SELECT id, participant_email, crypto_pair, prediction_type, amount, entry_price, expiry_at, balance_source, status
     FROM predictions WHERE id = $1 AND ($2::text IS NULL OR LOWER(participant_email) = LOWER($2))`,
    [id, participantEmail ?? null],
  )
  if (!candidate) return "already-settled"
  if (candidate.status !== "pending" && candidate.status !== "settling") return "already-settled"
  const expiryAt = candidate.expiry_at ? new Date(candidate.expiry_at) : null
  if (!expiryAt || !Number.isFinite(expiryAt.getTime()) || expiryAt.getTime() > Date.now()) return "not-due"

  let quote
  try {
    quote = await getPredictionExpiryQuote(candidate.crypto_pair, expiryAt)
  } catch (error) {
    console.error("Prediction quote provider failed:", error)
    return "quote-unavailable"
  }
  if (!quote) return "quote-unavailable"

  return withTransaction(async (client) => {
    const { rows: [participant] } = await client.query(
      `SELECT id, account_balance, bonus_balance, account_type, funded_amount,
              funded_initial_balance, funded_breach_status
       FROM participants WHERE LOWER(email) = LOWER($1) FOR UPDATE`,
      [candidate.participant_email],
    )
    if (!participant) throw new Error("Prediction participant missing")

    const { rows: [prediction] } = await client.query<Prediction>(
      `SELECT id, participant_email, crypto_pair, prediction_type, amount, entry_price, expiry_at, balance_source, status
       FROM predictions WHERE id = $1 AND LOWER(participant_email) = LOWER($2) FOR UPDATE`,
      [id, candidate.participant_email],
    )
    if (!prediction || !["pending", "settling"].includes(prediction.status)) return "already-settled" as const
    const lockedExpiry = prediction.expiry_at ? new Date(prediction.expiry_at).getTime() : NaN
    if (!Number.isFinite(lockedExpiry) || lockedExpiry > Date.now()) return "not-due" as const
    if (Math.floor(lockedExpiry / 60_000) * 60_000 !== quote.observedAt.getTime() || prediction.crypto_pair !== candidate.crypto_pair) return "quote-unavailable" as const

    const entry = Number(prediction.entry_price)
    const stake = Number(prediction.amount)
    if (!Number.isFinite(entry) || entry <= 0 || !Number.isFinite(stake) || stake <= 0 || !["up", "down"].includes(prediction.prediction_type.toLowerCase())) {
      throw new Error("Invalid prediction data")
    }
    const isJpy = prediction.crypto_pair.includes("JPY")
    const isForex = /^(EUR|GBP|USD|AUD|NZD|CAD|CHF)(USD|EUR|GBP|JPY|CHF|CAD|AUD|NZD)/.test(prediction.crypto_pair)
    const scale = 10 ** (isJpy ? 3 : 5)
    const difference = Math.round(quote.price * scale) / scale - Math.round(entry * scale) / scale
    const isRefund = Math.abs(difference) < (isJpy ? 0.001 : isForex ? 0.00005 : 0.00001)
    const isWin = !isRefund && (prediction.prediction_type.toLowerCase() === "up" ? difference > 0 : difference < 0)
    const result = isRefund ? "refunded" : isWin ? "won" : "lost"
    const profitLoss = isRefund ? 0 : isWin ? Number((stake * 0.5).toFixed(2)) : -stake
    const payout = isRefund ? stake : isWin ? Number((stake + profitLoss).toFixed(2)) : 0

    await client.query(
      `UPDATE predictions SET status = 'settled', result = $1, profit_loss = $2, target_price = $3, closed_at = NOW()
       WHERE id = $4 AND status IN ('pending', 'settling')`,
      [result, profitLoss, quote.price, id],
    )

    let actualPayout = 0
    let accountFrozen = false
    if (prediction.balance_source !== "demo") {
      const wallet = prediction.balance_source !== "referral"
      const funded = wallet && participant.account_type === "funded"
      const alreadyBreached = funded && participant.funded_breach_status === "breached"
      const credit = alreadyBreached ? 0 : payout
      actualPayout = credit
      if (wallet) {
        const before = Number(participant.account_balance) || 0
        const candidateBalance = Number((before + credit).toFixed(2))
        let after = candidateBalance
        if (funded) {
          const initial = Number(participant.funded_initial_balance) || getFundedBaseAmount(before, participant.funded_amount)
          const { rows: [commitment] } = await client.query(
            `SELECT (SELECT COALESCE(SUM(amount), 0) FROM predictions
                     WHERE participant_email = $1 AND status IN ('pending', 'settling') AND balance_source = 'wallet')
                  + (SELECT COALESCE(SUM(margin), 0) FROM forex_trades
                     WHERE participant_email = $1 AND status IN ('open', 'pending')) AS committed_funds`,
            [prediction.participant_email],
          )
          const committed = Number(commitment.committed_funds) || 0
          const equity = getFundedEquity(initial, candidateBalance, committed)
          accountFrozen = isFundedDrawdownBreached(participant.account_type, initial, candidateBalance, committed)
          after = accountFrozen ? 0 : candidateBalance
          actualPayout = accountFrozen ? 0 : credit
          await client.query(
            `UPDATE participants SET account_balance = $1,
               funded_breach_status = CASE WHEN $2 THEN 'breached' ELSE funded_breach_status END,
               funded_breach_at = CASE WHEN $2 THEN COALESCE(funded_breach_at, NOW()) ELSE funded_breach_at END,
               funded_breach_balance = CASE WHEN $2 THEN 0 ELSE funded_breach_balance END,
               funded_breach_equity = CASE WHEN $2 THEN $3 ELSE funded_breach_equity END,
               updated_at = NOW() WHERE id = $4`,
            [after, accountFrozen, equity, participant.id],
          )
          if (accountFrozen) {
            await client.query(
              `UPDATE forex_trades SET status = 'cancelled', close_reason = 'manual', updated_at = NOW()
               WHERE LOWER(participant_email) = LOWER($1) AND status = 'pending'`,
              [prediction.participant_email],
            )
            if (!alreadyBreached && candidateBalance > 0) {
              await client.query(
                `INSERT INTO transactions (participant_id, participant_email, type, amount, description, balance_before, balance_after, status)
                 VALUES ($1, $2, 'funded_drawdown_reset', $3, 'Funded balance reset to $0.00 after maximum drawdown breach', $3, 0, 'completed')`,
                [participant.id, prediction.participant_email, candidateBalance],
              )
            }
          }
        } else {
          await client.query(
            `UPDATE participants SET account_balance = $1, total_earnings = COALESCE(total_earnings, 0) + $2, updated_at = NOW() WHERE id = $3`,
            [after, isWin ? profitLoss : 0, participant.id],
          )
        }
        if (actualPayout > 0) {
          await client.query(
            `INSERT INTO transactions (participant_id, participant_email, type, amount, description, reference_id, status, balance_before, balance_after)
             VALUES ($1, $2, $3, $4, $5, $6, 'completed', $7, $8)`,
            [participant.id, prediction.participant_email, isRefund ? "refund" : "prediction_win", actualPayout,
              isRefund ? "Trade refunded - no price movement" : `Trade won on ${prediction.crypto_pair}`, id, before, after],
          )
        }
      } else if (credit > 0) {
        await client.query(
          `UPDATE participants SET bonus_balance = COALESCE(bonus_balance, 0) + $1,
             total_earnings = COALESCE(total_earnings, 0) + $2, updated_at = NOW() WHERE id = $3`,
          [credit, isWin ? profitLoss : 0, participant.id],
        )
      }
    }

    return { result, profitLoss, payout: actualPayout, price: quote.price, accountFrozen }
  })
}
