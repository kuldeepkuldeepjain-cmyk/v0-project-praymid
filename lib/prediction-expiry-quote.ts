import "server-only"

type ExpiryQuote = { price: number; observedAt: Date }

function validPrice(value: unknown): number | null {
  const price = Number(value)
  return Number.isFinite(price) && price > 0 ? price : null
}

export async function getPredictionExpiryQuote(pair: string, expiryAt: Date): Promise<ExpiryQuote | null> {
  const minute = Math.floor(expiryAt.getTime() / 60_000) * 60_000
  if (!Number.isFinite(minute) || minute > Date.now()) return null

  if (/^[A-Z0-9]{2,12}USDT$/.test(pair)) {
    const symbol = `${pair.slice(0, -4)}-USDT`
    const startAt = Math.floor(minute / 1000)
    const url = new URL("https://api.kucoin.com/api/v1/market/candles")
    url.search = new URLSearchParams({ type: "1min", symbol, startAt: String(startAt), endAt: String(startAt + 60) }).toString()
    const response = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(8_000) })
    if (!response.ok) return null
    const body = await response.json() as { code?: string; data?: string[][] }
    if (body.code !== "200000") return null
    const candle = body.data?.find((row) => Number(row[0]) === startAt)
    const price = validPrice(candle?.[1])
    return price === null ? null : { price, observedAt: new Date(minute) }
  }

  if (/^[A-Z]{6}$/.test(pair)) {
    const key = process.env.TWELVE_DATA_API_KEY
    if (!key) return null
    const url = new URL("https://api.twelvedata.com/time_series")
    url.search = new URLSearchParams({
      symbol: `${pair.slice(0, 3)}/${pair.slice(3)}`,
      interval: "1min",
      start_date: new Date(minute).toISOString().replace("T", " ").slice(0, 19),
      end_date: new Date(minute + 60_000).toISOString().replace("T", " ").slice(0, 19),
      timezone: "UTC",
      apikey: key,
    }).toString()
    const response = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(8_000) })
    if (!response.ok) return null
    const body = await response.json() as { status?: string; values?: Array<{ datetime: string; open: string }> }
    if (body.status === "error") return null
    const candle = body.values?.find((row) => Date.parse(`${row.datetime.replace(" ", "T")}Z`) === minute)
    const price = validPrice(candle?.open)
    return price === null ? null : { price, observedAt: new Date(minute) }
  }

  return null
}
