import { timingSafeEqual } from "node:crypto"
import { NextRequest, NextResponse } from "next/server"
import { Redis } from "@upstash/redis"
import { PAIRS_CONFIG } from "@/lib/forex-instruments"

export const runtime = "nodejs"

const redisUrl = process.env.KV_REST_API_URL
const redisToken = process.env.KV_REST_API_TOKEN
const redis = redisUrl && redisToken ? new Redis({ url: redisUrl, token: redisToken }) : null
const redisKey = "market-data:mt5:latest"
const allowedPairs = new Set([
  ...PAIRS_CONFIG.filter((pair) => pair.category === "Forex").map((pair) => pair.symbol),
  "XAU/USD",
])
const MAX_BODY_BYTES = 24_000
const MAX_TICKS = 64

type TickInput = { symbol: unknown; bid: unknown; ask: unknown; time: unknown }
type StoredTick = { bid: number; ask: number; mid: number; timestamp: number }

function authorized(request: NextRequest) {
  const secret = process.env.MT5_FEED_SECRET
  const supplied = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? ""
  if (!secret || !supplied) return false
  const expectedBytes = Buffer.from(secret)
  const suppliedBytes = Buffer.from(supplied)
  return expectedBytes.length === suppliedBytes.length && timingSafeEqual(expectedBytes, suppliedBytes)
}

function pairFromSymbol(value: unknown) {
  if (typeof value !== "string") return null
  const normalized = value.replace(/[^a-z0-9]/gi, "").toUpperCase()
  const pair = normalized === "XAUUSD" ? "XAU/USD" : normalized.length === 6 ? `${normalized.slice(0, 3)}/${normalized.slice(3)}` : null
  return pair && allowedPairs.has(pair) ? pair : null
}

export async function POST(request: NextRequest) {
  if (!authorized(request)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  if (!redis) return NextResponse.json({ error: "Market feed storage is not configured" }, { status: 503 })

  const contentLength = Number(request.headers.get("content-length") || 0)
  if (contentLength > MAX_BODY_BYTES) return NextResponse.json({ error: "Payload too large" }, { status: 413 })

  let input: { ticks?: TickInput[] }
  try {
    const raw = await request.text()
    if (Buffer.byteLength(raw, "utf8") > MAX_BODY_BYTES) return NextResponse.json({ error: "Payload too large" }, { status: 413 })
    input = JSON.parse(raw) as { ticks?: TickInput[] }
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 })
  }

  if (!Array.isArray(input.ticks) || input.ticks.length === 0 || input.ticks.length > MAX_TICKS) {
    return NextResponse.json({ error: `Provide 1-${MAX_TICKS} ticks` }, { status: 400 })
  }

  const now = Date.now()
  const mapping: Record<string, string> = {}
  for (const tick of input.ticks) {
    const pair = pairFromSymbol(tick.symbol)
    const bid = Number(tick.bid)
    const ask = Number(tick.ask)
    const timestamp = Number(tick.time)
    if (!pair || !Number.isFinite(bid) || !Number.isFinite(ask) || bid <= 0 || ask < bid || !Number.isSafeInteger(timestamp)) {
      return NextResponse.json({ error: "Tick contains an invalid symbol, price, or timestamp" }, { status: 400 })
    }
    if (timestamp < now - 30_000 || timestamp > now + 5_000) {
      return NextResponse.json({ error: "Tick timestamp is outside the accepted window" }, { status: 400 })
    }
    mapping[pair] = JSON.stringify({ bid, ask, mid: (bid + ask) / 2, timestamp } satisfies StoredTick)
  }

  try {
    await redis.hset(redisKey, mapping)
    await redis.expire(redisKey, 60)
    return NextResponse.json({ accepted: Object.keys(mapping).length, ts: now })
  } catch {
    return NextResponse.json({ error: "Could not store MT5 ticks" }, { status: 503 })
  }
}
