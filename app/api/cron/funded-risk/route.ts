import { NextRequest, NextResponse } from "next/server"
import { getPool, withTransaction } from "@/lib/db"
import { getLiveChallengeRates } from "@/lib/challenge-account-server"
import { liquidateFundedAccountIfBreached } from "@/lib/funded-liquidation"
import { applyFundedRateMap, getFundedBaseAmount } from "@/lib/funded-account"

export const maxDuration = 60

export async function GET(request: NextRequest) {
  if (!process.env.CRON_SECRET || request.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}`) {
    return new Response("Unauthorized", { status: 401 })
  }
  const db = getPool()
  if (!db) return new Response("Database unavailable", { status: 503 })

  const { rows: accounts } = await db.query(
    `SELECT id FROM participants p WHERE account_type = 'funded'
     AND (EXISTS (SELECT 1 FROM forex_trades t WHERE (t.participant_id = p.id OR LOWER(t.participant_email) = LOWER(p.email)) AND t.status = 'open')
       OR (COALESCE(funded_breach_status, 'clear') <> 'breached'
         AND account_balance <= COALESCE(NULLIF(funded_initial_balance, 0), NULLIF(funded_amount, 0)) * 0.97))
     ORDER BY id LIMIT 100`,
  )
  if (!accounts.length) return NextResponse.json({ checked: 0, breached: 0, deferred: 0 })

  const rates = await getLiveChallengeRates(request.nextUrl.origin)
  let breached = 0
  let deferred = 0
  for (const { id } of accounts) {
    try {
      const didBreach = await withTransaction(async (client) => {
        const { rows: [account] } = await client.query(
          `SELECT id, email, account_type, account_balance, funded_amount, funded_initial_balance, funded_breach_status
           FROM participants WHERE id = $1 AND account_type = 'funded' FOR UPDATE`,
          [id],
        )
        const fundedBase = Number(account?.funded_initial_balance)
          || getFundedBaseAmount(account?.account_balance, account?.funded_amount)
        const accountRates = applyFundedRateMap(rates, account?.account_type, fundedBase)
        return account ? liquidateFundedAccountIfBreached(client, account, accountRates) : false
      })
      if (didBreach) breached++
    } catch {
      deferred++
    }
  }
  return NextResponse.json({ checked: accounts.length, breached, deferred }, { status: deferred ? 503 : 200 })
}
