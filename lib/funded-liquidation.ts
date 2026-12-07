import "server-only"

import type { PoolClient } from "pg"
import { calculateChallengePnl } from "@/lib/challenge-account"
import { getFundedBaseAmount, getFundedMinimumBalance, getFundedSingleTradeLossLimit } from "@/lib/funded-account"
import { getChallengeExecutionPrice, getLiveChallengeRates } from "@/lib/challenge-account-server"

export type FundedRates = NonNullable<Awaited<ReturnType<typeof getLiveChallengeRates>>>

type FundedAccount = {
  id: string
  email: string
  account_type: string
  account_balance: string | number
  funded_amount: string | number | null
  funded_initial_balance: string | number | null
  funded_breach_status: string | null
}

export async function liquidateFundedAccountIfBreached(
  client: PoolClient,
  account: FundedAccount,
  rates: FundedRates | null,
  singleTradeBreachAlreadyReached = false,
) {
  if (account.account_type !== "funded") return false

  const { rows: positions } = await client.query(
    `SELECT id, pair, direction, lot_size, open_price, margin, swap, open_timestamp
     FROM forex_trades WHERE (participant_id = $1 OR LOWER(participant_email) = LOWER($2))
       AND status = 'open' ORDER BY id FOR UPDATE`,
    [account.id, account.email],
  )
  const initial = Number(account.funded_initial_balance)
    || getFundedBaseAmount(Number(account.account_balance) + positions.reduce((sum, trade) => sum + Number(trade.margin), 0), account.funded_amount)
  if (!initial) throw new Error("Funded account starting balance is unavailable")

  const closing = positions.map((trade) => {
    const price = getChallengeExecutionPrice(rates, trade.pair, trade.direction, true)
    if (price === null) throw Object.assign(new Error("Fresh market quotes are required to verify funded equity"), { status: 503 })
    const { pnl, pips } = calculateChallengePnl(
      trade.pair, trade.direction, Number(trade.lot_size), Number(trade.open_price), price,
      Number(trade.swap) || 0, rates,
    )
    if (!Number.isFinite(pnl)) throw Object.assign(new Error("A fresh conversion quote is required to verify funded equity"), { status: 503 })
    return { trade, price, pnl, pips }
  })
  const cash = Number(account.account_balance)
  const equity = Number((cash + positions.reduce((sum, trade) => sum + Number(trade.margin), 0)
    + closing.reduce((sum, item) => sum + item.pnl, 0)).toFixed(2))
  if (!Number.isFinite(equity)) throw new Error("Funded equity is unavailable")
  const singleTradeBreach = singleTradeBreachAlreadyReached || closing.some(
    ({ pnl }) => pnl <= -getFundedSingleTradeLossLimit(initial),
  )
  if (account.funded_breach_status !== "breached" && !singleTradeBreach && equity > getFundedMinimumBalance(initial)) return false

  let balance = cash
  const closeTime = new Date().toISOString()
  for (const { trade, price, pnl, pips } of closing) {
    const next = Number((balance + Number(trade.margin) + pnl).toFixed(2))
    const duration = Number(trade.open_timestamp) > 0
      ? `${Math.max(0, Math.floor((Date.now() - Number(trade.open_timestamp)) / 1000))}s`
      : "—"
    await client.query(
      `UPDATE forex_trades SET status = 'closed', close_reason = 'account_breach', close_price = $2,
       close_time = $3, close_duration = $4, final_pnl = $5, final_pips = $6, final_swap = $7, updated_at = NOW()
       WHERE id = $1 AND (participant_id = $8 OR LOWER(participant_email) = LOWER($9)) AND status = 'open'`,
      [trade.id, price, closeTime, duration, pnl, pips, Number(trade.swap) || 0, account.id, account.email],
    )
    await client.query(
      `INSERT INTO transactions (participant_id, participant_email, type, amount, description, balance_before, balance_after, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, 'completed')`,
      [account.id, account.email, next - balance < 0 ? "forex_pnl_loss" : "forex_pnl_profit",
        Math.abs(next - balance), `Funded breach liquidation — ${trade.id}`, balance, next],
    )
    balance = next
  }

  await client.query(
    `UPDATE participants SET account_balance = 0,
     account_type = CASE WHEN $3 THEN 'normal' ELSE account_type END,
     funded_amount = CASE WHEN $3 THEN NULL ELSE funded_amount END,
     funded_initial_balance = CASE WHEN $3 THEN NULL ELSE funded_initial_balance END,
     funded_breach_status = 'breached',
     funded_breach_at = COALESCE(funded_breach_at, NOW()), funded_breach_balance = 0,
     funded_breach_equity = COALESCE(funded_breach_equity, $2), updated_at = NOW()
     WHERE id = $1 AND account_type = 'funded'`,
    [account.id, equity, singleTradeBreach],
  )
  await client.query(
    `UPDATE forex_trades SET status = 'cancelled', close_reason = 'account_breach', updated_at = NOW()
     WHERE (participant_id = $1 OR LOWER(participant_email) = LOWER($2)) AND status = 'pending'`,
    [account.id, account.email],
  )
  if (balance !== 0) {
    await client.query(
      `INSERT INTO transactions (participant_id, participant_email, type, amount, description, balance_before, balance_after, status)
       VALUES ($1, $2, 'funded_drawdown_reset', $3, 'Funded balance reset to $0.00 after drawdown breach', $4, 0, 'completed')`,
      [account.id, account.email, Math.abs(balance), balance],
    )
  }
  return true
}
