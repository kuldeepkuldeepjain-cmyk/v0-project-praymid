"use client"

import { useEffect, useRef, useState, useCallback, useMemo } from "react"
import { createPortal } from "react-dom"
import { CandlestickChart, RefreshCw } from "lucide-react"
import type { HistoryStatus } from "@/hooks/use-terminal-candles"
import { MobileChartIndicators, type ChartIndicatorKey as IndicatorKey } from "@/components/mobile-chart-indicators"
import { TradingChartPriceScale } from "@/components/trading-chart-price-scale"
import mobileControlsStyles from "./mobile-terminal-controls.module.css"
import { normalizeTimestamp } from "@/lib/normalize-timestamp"
import { decimals as instrumentDecimals } from "@/lib/forex-instruments"
import {
  createChart,
  CandlestickSeries,
  LineSeries,
  HistogramSeries,
  type AutoscaleInfoProvider,
  type IChartApi,
  type IPriceScaleApi,
  type IRange,
  type ISeriesApi,
  type CandlestickData,
  type LineData,
  type HistogramData,
  ColorType,
  CrosshairMode,
  LineStyle,
  type Time,
} from "lightweight-charts"

// ─── Types ────────────────────────────────────────────────────────────────────

export type Candle = {
  time: unknown
  open: number
  high: number
  low: number
  close: number
  volume: number
  ts?: unknown
}

export type OpenTrade = {
  id: string
  pair: string
  direction: "BUY" | "SELL"
  openPrice: number
  sl: number | null
  tp: number | null
}

type PriceAlert = {
  id: number
  price: number
  label: string
  hit: boolean
}

// ─── Theme ────────────────────────────────────────────────────────────────────

// TradingView-accurate palette: flat background, muted grid, #26a69a/#ef5350 candles
const T = {
  bg:          "#080e17",
  bgSurface:   "#0d1724",
  bgHover:     "#172b3d",
  border:      "#263b4f",
  borderMuted: "#122234",
  textMuted:   "#91a4b8",
  textDim:     "#b7c7d8",
  textBase:    "#e5edf5",
  green:       "#32c99a",
  greenBright: "#5cddb5",
  red:         "#f07883",
  redBright:   "#ff9aa2",
  cyan:        "#39bfa7",
  amber:       "#e9b75a",
  blue:        "#62a9e8",
  pink:        "#f472b6",
  purple:      "#a78bfa",
  orange:      "#fb923c",
  emerald:     "#34d399",
}

const DARK_T = {
  bg: "#080e17", bgSurface: "#0d1724", bgHover: "#172b3d",
  border: "#263b4f", borderMuted: "#122234",
  textMuted: "#91a4b8", textDim: "#b7c7d8", textBase: "#e5edf5",
  green: "#238f74", greenBright: "#32c99a", red: "#b84f5b", redBright: "#f07883",
  cyan: "#4b8fc8", amber: "#e9b75a", blue: "#62a9e8", pink: "#d58aa9",
  purple: "#a78bfa", orange: "#fb923c", emerald: "#26a69a",
}

// ─── Math helpers ─────────────────────────────────────────────────────────────

function calcEMA(closes: number[], period: number): (number | null)[] {
  if (!Array.isArray(closes) || closes.length === 0 || period <= 0) return []
  const k = 2 / (period + 1)
  const result: (number | null)[] = new Array(closes.length).fill(null)
  let ema: number | null = null
  for (let i = 0; i < closes.length; i++) {
    if (i < period - 1) continue
    if (ema === null) ema = closes.slice(0, period).reduce((a, b) => a + (Number.isFinite(b) ? b : 0), 0) / period
    else ema = closes[i] * k + ema * (1 - k)
    result[i] = Number.isFinite(ema) ? ema : null
  }
  return result
}

function calcBB(closes: number[], period = 20, mult = 2) {
  const upper: (number | null)[] = [], mid: (number | null)[] = [], lower: (number | null)[] = []
  if (!Array.isArray(closes) || closes.length === 0) return { upper, mid, lower }
  for (let i = 0; i < closes.length; i++) {
    if (i < period - 1) { upper.push(null); mid.push(null); lower.push(null); continue }
    const sl = closes.slice(i - period + 1, i + 1)
    const sma = sl.reduce((a, b) => a + (Number.isFinite(b) ? b : 0), 0) / period
    const sd = Math.sqrt(sl.reduce((s, v) => s + ((v - sma) ** 2), 0) / period)
    upper.push(Number.isFinite(sma + mult * sd) ? sma + mult * sd : null)
    mid.push(Number.isFinite(sma) ? sma : null)
    lower.push(Number.isFinite(sma - mult * sd) ? sma - mult * sd : null)
  }
  return { upper, mid, lower }
}

function calcRSI(closes: number[], period = 14): (number | null)[] {
  if (!Array.isArray(closes) || closes.length === 0) return []
  const result: (number | null)[] = new Array(closes.length).fill(null)
  if (closes.length < period + 1) return result
  let ag = 0, al = 0
  for (let i = 1; i <= period; i++) {
    const d = closes[i] - closes[i - 1]
    if (d > 0) ag += d; else al -= d
  }
  ag /= period; al /= period
  result[period] = 100 - 100 / (1 + (al === 0 ? Infinity : ag / al))
  for (let i = period + 1; i < closes.length; i++) {
    const d = closes[i] - closes[i - 1]
    ag = (ag * (period - 1) + Math.max(d, 0)) / period
    al = (al * (period - 1) + Math.max(-d, 0)) / period
    result[i] = 100 - 100 / (1 + (al === 0 ? Infinity : ag / al))
  }
  return result
}

function calcMACD(closes: number[]) {
  if (!Array.isArray(closes) || closes.length === 0) return { macd: [], signal: [], hist: [] }
  const ema12 = calcEMA(closes, 12)
  const ema26 = calcEMA(closes, 26)
  const macd: (number | null)[] = closes.map((_, i) =>
    ema12[i] != null && ema26[i] != null ? ema12[i]! - ema26[i]! : null)
  const rawSig = calcEMA(macd.map((v) => v ?? 0), 9)
  const signal: (number | null)[] = macd.map((v, i) => (v != null ? rawSig[i] : null))
  const hist: (number | null)[] = macd.map((v, i) =>
    v != null && signal[i] != null ? v - signal[i]! : null)
  return { macd, signal, hist }
}

function toTimestamp(c: Candle | null | undefined): number {
  if (!c || typeof c !== "object") return Number.NaN
  const timestamp = normalizeTimestamp(c.ts ?? c.time)
  return Number.isFinite(timestamp) && timestamp > 0 ? Math.floor(timestamp / 1000) : Number.NaN
}

function zoomPriceRange(scale: IPriceScaleApi, range: IRange<number>, factor: number, tickSize: number) {
  const halfSpan = (range.to - range.from) / 2
  if (halfSpan <= 0) return
  const center = range.from + halfSpan
  const zoomedHalfSpan = Math.max(tickSize * 2, halfSpan * factor)
  const from = center - zoomedHalfSpan
  const to = center + zoomedHalfSpan
  if (Number.isFinite(from) && Number.isFinite(to) && from < to) scale.setVisibleRange({ from, to })
}

// ─── TradingChart ─────────────────────────────────────────────────────────────

export function TradingChart({
  candles,
  sym,
  tf = "5M",
  openTrades = [],
  onExpand,
  isExpanded = false,
  onQuickTrade,
  buyPrice,
  sellPrice,
  darkTheme = false,
  marketStatus = "connecting",
  historyStatus = "loading",
  isRefreshingHistory = false,
  onRetryHistory,
  actionsHost,
  mobilePresentation = false,
  }: {
    mobilePresentation?: boolean
  candles: Candle[] | null | undefined
  sym: string | null | undefined
  tf?: string
  marketStatus?: "live" | "reconnecting" | "connecting"
  historyStatus?: HistoryStatus
  isRefreshingHistory?: boolean
  onRetryHistory?: () => void
  actionsHost?: HTMLElement | null
  openTrades?: OpenTrade[]
  onExpand?: () => void
  isExpanded?: boolean
  onQuickTrade?: (direction: "BUY" | "SELL") => void
  buyPrice?: number
  sellPrice?: number
  darkTheme?: boolean
  }) {
  const safeSymbol = typeof sym === "string" && sym.trim() ? sym : "EUR/USD"
  const safeCandles = Array.isArray(candles) ? candles : []
  const palette = darkTheme ? DARK_T : T
  const chartBackground = mobilePresentation ? palette.bgSurface : palette.bg
  const containerRef = useRef<HTMLDivElement>(null)
  const gestureLayerRef = useRef<HTMLDivElement>(null)
  const chartRef     = useRef<IChartApi | null>(null)

  // Series refs
  const candleSerRef  = useRef<ISeriesApi<"Candlestick"> | null>(null)
  const volSerRef     = useRef<ISeriesApi<"Histogram"> | null>(null)
  const renderedSeriesRef = useRef<{ timeframe: string; candles: CandlestickData[]; volume: HistogramData[] } | null>(null)
  const userAdjustedViewRef = useRef(false)
  const autoFitRequestedRef = useRef(true)
  const lastChartInteractionRef = useRef(0)
  const ema9Ref       = useRef<ISeriesApi<"Line"> | null>(null)
  const ema21Ref      = useRef<ISeriesApi<"Line"> | null>(null)
  const ema50Ref      = useRef<ISeriesApi<"Line"> | null>(null)
  const bbUpperRef    = useRef<ISeriesApi<"Line"> | null>(null)
  const bbMidRef      = useRef<ISeriesApi<"Line"> | null>(null)
  const bbLowerRef    = useRef<ISeriesApi<"Line"> | null>(null)
  const rsiSerRef     = useRef<ISeriesApi<"Line"> | null>(null)
  const rsiOb70Ref    = useRef<ISeriesApi<"Line"> | null>(null)
  const rsiOs30Ref    = useRef<ISeriesApi<"Line"> | null>(null)
  const macdSerRef    = useRef<ISeriesApi<"Line"> | null>(null)
  const macdSigRef    = useRef<ISeriesApi<"Line"> | null>(null)
  const macdHistRef   = useRef<ISeriesApi<"Histogram"> | null>(null)

  const [indicators, setIndicators] = useState<Record<IndicatorKey, boolean>>({
    ema9: true, ema21: true, ema50: false, bb: false, rsi: false, macd: false, volume: true,
  })
  const [chartPane, setChartPane] = useState<"rsi" | "macd" | "none">("rsi")
  const [crosshairActive, setCrosshairActive] = useState(false)
  const [priceAxisVisible, setPriceAxisVisible] = useState(true)
  const [gridVisible, setGridVisible] = useState(true)
  const [crosshairVisible, setCrosshairVisible] = useState(true)

  // Price alerts ─────���──────────────────��────────────────────────────────────
  const [alerts, setAlerts]             = useState<PriceAlert[]>([])
  const [alertMode, setAlertMode]       = useState(false)      // true = click-to-set mode
  const [showAlertPanel, setShowAlertPanel] = useState(false)
  const alertsRef                       = useRef<PriceAlert[]>([])
  const alertNextId                     = useRef(1)
  alertsRef.current = alerts

  const dec = instrumentDecimals(safeSymbol)

  // ── Data processing ──────────────────────────────────────────────────────────
  const { candleData, volData, closes, times } = useMemo(() => {
    const candleData: CandlestickData[] = []
    const volData: HistogramData[]      = []
    const closes: number[]              = []
    const times: Time[]                 = []
    const normalizedCandles = safeCandles
      .filter((c): c is NonNullable<typeof c> => c != null && typeof c === "object")
      .map((c) => ({ candle: c, time: toTimestamp(c) }))
      .filter(({ candle: c, time }) => {
        const open = Number(c.open)
        const high = Number(c.high)
        const low = Number(c.low)
        const close = Number(c.close)
        const volume = Number(c.volume)
        return Number.isFinite(time) && time > 0 && [open, high, low, close, volume].every(Number.isFinite)
          && low > 0 && high >= Math.max(open, close) && low <= Math.min(open, close)
          && open > 0 && close > 0
      })
      .sort((a, b) => a.time - b.time)
      .filter((entry, index, entries) => index === 0 || entry.time !== entries[index - 1].time)
    normalizedCandles.forEach(({ candle: c, time: rawTime }) => {
      const open = Number(c.open)
      const high = Number(c.high)
      const low = Number(c.low)
      const close = Number(c.close)
      const volume = Number(c.volume)
      const t = rawTime as Time
      const isUp = close >= open
      candleData.push({ time: t, open, high, low, close })
      volData.push({
        time: t,
        value: Math.max(0, volume),
        color: isUp ? "rgba(22,217,130,0.55)" : "rgba(255,71,87,0.55)",
      })
      closes.push(close)
      times.push(t)
    })
    return { candleData, volData, closes, times }
  }, [candles, tf])

  const priceEnvelope = useMemo(() => {
    if (candleData.length === 0) return null
    const recent = candleData.slice(-Math.min(mobilePresentation ? 36 : 48, candleData.length))
    const high = Math.max(...recent.map((c) => c.high))
    const low = Math.min(...recent.map((c) => c.low))
    const ranges = recent.map((c) => Math.max(0, c.high - c.low)).filter(Number.isFinite)
    const atr = ranges.length ? ranges.reduce((sum, range) => sum + range, 0) / ranges.length : 0
    const last = candleData[candleData.length - 1]
    const rawRange = Math.max(0, high - low)
    // Keep the primary scale focused on the active market window. A large
    // ATR multiplier makes high-priced crypto look flat on small screens.
    const tickFloor = Math.abs(last.close) * Math.pow(10, -dec) * 12
    const rangeFloor = Math.max(atr * 2.25, tickFloor, Math.abs(last.close) * 0.0015)
    const range = Math.max(rawRange, rangeFloor)
    const padding = Math.min(0.04, Math.max(0.015, (atr / Math.max(range, 1)) * 0.5))
    return { min: low - range * padding, max: high + range * padding, atr, range }
  }, [candleData, dec, mobilePresentation])

  const ema9d  = useMemo(() => indicators.ema9 ? calcEMA(closes, 9) : null, [closes, indicators.ema9])
  const ema21d = useMemo(() => indicators.ema21 ? calcEMA(closes, 21) : null, [closes, indicators.ema21])
  const ema50d = useMemo(() => indicators.ema50 ? calcEMA(closes, 50) : null, [closes, indicators.ema50])
  const bbd    = useMemo(() => indicators.bb ? calcBB(closes) : null, [closes, indicators.bb])
  const rsid   = useMemo(() => indicators.rsi ? calcRSI(closes) : null, [closes, indicators.rsi])
  const macdd  = useMemo(() => indicators.macd ? calcMACD(closes) : null, [closes, indicators.macd])

  function toLineData(arr: (number | null)[]): LineData[] {
    const seen = new Set<number>()
    return arr
      .map((v, i) => ({ time: times[i], value: v ?? NaN }))
      .filter((d) => {
        const time = Number(d.time)
        if (!Number.isFinite(time) || time <= 0 || !Number.isFinite(d.value as number) || seen.has(time)) return false
        seen.add(time)
        return true
      })
  }
  function toHistData(arr: (number | null)[], pos: string, neg: string): HistogramData[] {
    const seen = new Set<number>()
    return arr
      .map((v, i) => ({ time: times[i], value: v ?? NaN, color: (v ?? 0) >= 0 ? pos : neg }))
      .filter((d) => {
        const time = Number(d.time)
        if (!Number.isFinite(time) || time <= 0 || !Number.isFinite(d.value as number) || seen.has(time)) return false
        seen.add(time)
        return true
      })
  }

  // ── Create chart on mount ──────────────────────────────────────────────────
  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    // Match lightweight-charts' even-pixel sizing to avoid rounding-driven relayouts.
    const initialWidth = Math.floor(container.clientWidth / 2) * 2
    const initialHeight = Math.floor(container.clientHeight / 2) * 2
    const chart = createChart(container, {
      autoSize: false,
      layout: {
        background: { type: ColorType.Solid, color: chartBackground },
        textColor:  palette.textDim,
        fontFamily: "-apple-system, BlinkMacSystemFont, 'Trebuchet MS', Roboto, Ubuntu, sans-serif",
        fontSize:   12,
        attributionLogo: false,
      },
  grid: {
  vertLines: { color: "rgba(148,163,184,0.09)", style: LineStyle.Solid },
  horzLines: { color: "rgba(148,163,184,0.13)", style: LineStyle.Solid },
  },
      crosshair: {
        mode: CrosshairMode.Magnet,
        vertLine: {
          color: "rgba(148,163,184,0.72)",
          labelBackgroundColor: "#334155",
          style: LineStyle.Dashed,
          width: 1,
          labelVisible: true,
        },
        horzLine: {
          color: "rgba(148,163,184,0.72)",
          labelBackgroundColor: "#334155",
          style: LineStyle.Dashed,
          width: 1,
          labelVisible: true,
        },
      },
      rightPriceScale: {
        borderColor: palette.border,
        textColor:   palette.textDim,
        scaleMargins: mobilePresentation ? { top: 0.05, bottom: 0.12 } : { top: 0.08, bottom: 0.18 },
        entireTextOnly: false,
        autoScale: true,
        alignLabels: true,
        minimumWidth: Math.min(88, Math.max(54, Math.round((containerRef.current?.clientWidth ?? 300) * 0.18))),
        ticksVisible: true,
        borderVisible: true,
      },
      timeScale: {
        borderColor:    "rgba(148,163,184,0.22)",
        timeVisible:    true,
        secondsVisible: false,
        fixLeftEdge:    false,
        fixRightEdge:   false,
        rightOffset:    6,
        barSpacing:     8,
        minBarSpacing:  3,
        lockVisibleTimeRangeOnResize: true,
        rightBarStaysOnScroll: true,
      },
      handleScroll: { mouseWheel: true, pressedMouseMove: true, horzTouchDrag: true, vertTouchDrag: false },
      handleScale:  { mouseWheel: true, pinch: true, axisPressedMouseMove: true, axisDoubleClickReset: true },
      width: initialWidth,
      height: initialHeight,
    })

    chartRef.current = chart
    const markInteraction = () => { lastChartInteractionRef.current = performance.now() }
    container.addEventListener("pointerdown", markInteraction, { capture: true })
    container.addEventListener("touchstart", markInteraction, { capture: true, passive: true })
    container.addEventListener("wheel", markInteraction, { capture: true, passive: true })
    chart.timeScale().subscribeVisibleLogicalRangeChange((range) => {
      if (range && !autoFitRequestedRef.current && performance.now() - lastChartInteractionRef.current < 750) {
        userAdjustedViewRef.current = true
      }
      autoFitRequestedRef.current = false
    })
    // ── Candles: TradingView-standard teal/red, borderless bodies ──
    const cSer = chart.addSeries(CandlestickSeries, {
      upColor:          "#26a69a",
      downColor:        "#ef5350",
      borderUpColor:    "#26a69a",
      borderDownColor:  "#ef5350",
      wickUpColor:      "#26a69a",
      wickDownColor:    "#ef5350",
      borderVisible:    true,
      wickVisible:      true,
      // Keep bodies and wicks legible on narrow screens while preserving the
      // selected instrument's native precision and tick size.
      priceFormat: { type: "price", precision: dec, minMove: Math.pow(10, -dec) },
      priceLineVisible: true,
      priceLineWidth:   1,
      priceLineStyle:   LineStyle.Dashed,
      lastValueVisible: true,
    })
    candleSerRef.current = cSer

    // ── Volume bars ──
    const vSer = chart.addSeries(HistogramSeries, {
      priceFormat:  { type: "volume" },
      priceScaleId: "vol",
      lastValueVisible: false,
      priceLineVisible: false,
    })
    chart.priceScale("vol").applyOptions({
      scaleMargins: { top: 0.82, bottom: 0 },
      visible: false,
    })
    volSerRef.current = vSer

    // ── EMA lines ──
    const mkLine = (color: string, width = 1) => chart.addSeries(LineSeries, {
      color, lineWidth: width as 1 | 2 | 3 | 4,
      priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false,
      priceFormat: { type: "price", precision: dec, minMove: Math.pow(10, -dec) },
    })
    ema9Ref.current  = mkLine(palette.amber, 1)
    ema21Ref.current = mkLine(palette.blue,  1)
    ema50Ref.current = mkLine(palette.pink,  1)

    // ── Bollinger Bands ──
    bbUpperRef.current = mkLine("rgba(129,140,248,0.6)", 1)
    bbMidRef.current   = mkLine("rgba(129,140,248,0.3)", 1)
    bbLowerRef.current = mkLine("rgba(129,140,248,0.6)", 1)

    // ── RSI sub-pane ──
    const rsiSer = chart.addSeries(LineSeries, {
      color: palette.emerald, lineWidth: 1,
      priceScaleId: "rsi",
      priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false,
      priceFormat: { type: "price", precision: 2, minMove: 0.01 },
    })
    chart.priceScale("rsi").applyOptions({ scaleMargins: { top: 0.99, bottom: 0 }, visible: false })
    rsiSerRef.current = rsiSer

    rsiOb70Ref.current = chart.addSeries(LineSeries, { color: "rgba(239,83,80,0.25)",   lineWidth: 1, priceScaleId: "rsi", priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false })
    rsiOs30Ref.current = chart.addSeries(LineSeries, { color: "rgba(38,166,154,0.25)",  lineWidth: 1, priceScaleId: "rsi", priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false })

    // ── MACD sub-pane ──
    macdSerRef.current  = chart.addSeries(LineSeries, { color: palette.orange, lineWidth: 1, priceScaleId: "macd", priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false })
    macdSigRef.current  = chart.addSeries(LineSeries, { color: palette.purple, lineWidth: 1, priceScaleId: "macd", priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false })
    macdHistRef.current = chart.addSeries(HistogramSeries, { priceScaleId: "macd", priceLineVisible: false, lastValueVisible: false })
    chart.priceScale("macd").applyOptions({ scaleMargins: { top: 0.99, bottom: 0 }, visible: false })

    chart.subscribeCrosshairMove((param) => {
      if (!param || !param.time || param.seriesData.size === 0) {
        setCrosshairActive(false)
        return
      }
      setCrosshairActive(true)
    })

    // ── Click-to-set price alert ──
    chart.subscribeClick((param) => {
      if (!param.point) return
      const price = cSer.coordinateToPrice(param.point.y)
      if (price == null) return
      const roundedPrice = parseFloat(price.toFixed(dec))

      if (containerRef.current?.dataset.alertmode) {
        const id = alertNextId.current++
        setAlerts((prev) => [...prev, { id, price: roundedPrice, label: `Alert ${id}`, hit: false }])
        setShowAlertPanel(true)
        return
      }
    })

    // ── Resize observer ──
    // lightweight-charts can synchronously change its internal layout while it is
    // being resized. Coalesce observer callbacks and only resize when the actual
    // container dimensions changed to avoid a ResizeObserver feedback loop.
    let frameId: number | null = null
    let lastWidth = initialWidth
    let lastHeight = initialHeight

    const ro = new ResizeObserver(() => {
      if (frameId !== null) return

      frameId = requestAnimationFrame(() => {
        frameId = null
        const width = Math.floor(container.clientWidth / 2) * 2
        const height = Math.floor(container.clientHeight / 2) * 2
        if (width <= 0 || height <= 0) return
        if (width === lastWidth && height === lastHeight) return

        lastWidth = width
        lastHeight = height
        // applyOptions already resizes the chart; a second resize repeats layout.
        chart.applyOptions({
          width,
          height,
          rightPriceScale: {
            minimumWidth: Math.min(88, Math.max(54, Math.round(width * 0.18))),
          },
        })
      })
    })
    ro.observe(container)

    return () => {
      ro.disconnect()
      if (frameId !== null) cancelAnimationFrame(frameId)
      container.removeEventListener("pointerdown", markInteraction, { capture: true })
      container.removeEventListener("touchstart", markInteraction, { capture: true })
      container.removeEventListener("wheel", markInteraction, { capture: true })
      chart.remove()
      chartRef.current     = null
      renderedSeriesRef.current = null
      candleSerRef.current = null
      volSerRef.current    = null
      ema9Ref.current      = null
      ema21Ref.current     = null
      ema50Ref.current     = null
      bbUpperRef.current   = null
      bbMidRef.current     = null
      bbLowerRef.current   = null
      rsiSerRef.current    = null
      rsiOb70Ref.current   = null
      rsiOs30Ref.current   = null
      macdSerRef.current   = null
      macdSigRef.current   = null
      macdHistRef.current  = null
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    chartRef.current?.applyOptions({
      layout: { background: { type: ColorType.Solid, color: chartBackground }, textColor: palette.textDim },
      rightPriceScale: { scaleMargins: mobilePresentation ? { top: 0.05, bottom: 0.12 } : { top: 0.08, bottom: 0.18 } },
    })
  }, [darkTheme, mobilePresentation]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const layer = gestureLayerRef.current
    const chartContainer = containerRef.current
    if (!layer || !chartContainer) return

    let touchTarget: HTMLCanvasElement | null = null
    let startX = 0
    let startY = 0
    let gesture: "undecided" | "vertical" | "horizontal" = "undecided"

    const forwardTouchEvent = (event: TouchEvent) => {
      if (!touchTarget && event.touches.length > 0) {
        const firstTouch = event.touches[0]
        const chartRoot = chartContainer.querySelector(".tv-lightweight-charts")
        const hitCanvas = document.elementsFromPoint(firstTouch.clientX, firstTouch.clientY).find(
          (element): element is HTMLCanvasElement =>
            element instanceof HTMLCanvasElement && Boolean(chartRoot?.contains(element)),
        )
        touchTarget = hitCanvas ?? chartRoot?.querySelector("canvas") ?? null
      }

      if (touchTarget && typeof TouchEvent !== "undefined") {
        const forwardedEvent = new TouchEvent(event.type, {
          bubbles: true,
          cancelable: true,
          touches: Array.from(event.touches),
          targetTouches: Array.from(event.targetTouches),
          changedTouches: Array.from(event.changedTouches),
          altKey: event.altKey,
          ctrlKey: event.ctrlKey,
          metaKey: event.metaKey,
          shiftKey: event.shiftKey,
        })
        touchTarget.dispatchEvent(forwardedEvent)
      }

      if (event.touches.length > 1 && event.cancelable) event.preventDefault()
      if (event.type === "touchcancel" || (event.type === "touchend" && event.touches.length === 0)) {
        touchTarget = null
      }
    }

    const touchEventTypes = ["touchstart", "touchmove", "touchend", "touchcancel"] as const
    touchEventTypes.forEach((type) => layer.addEventListener(type, forwardTouchEvent, { passive: false }))

    let axisDrag: { touchId: number; startY: number; range: IRange<number>; zooming: boolean } | null = null

    // Only drags starting on the price labels adjust the price range. Vertical
    // swipes on the plot still scroll the terminal on touch devices.
    const gateVerticalSwipe = (event: TouchEvent) => {
      const chart = chartRef.current
      if (!axisDrag && chart && event.type === "touchstart" && event.touches.length === 1
        && (event.target === layer || event.target instanceof HTMLCanvasElement)) {
        const touch = event.touches[0]
        const bounds = chart.chartElement().getBoundingClientRect()
        const scale = chart.priceScale("right")
        const axisWidth = scale.width()
        const paneY = touch.clientY - bounds.top
        if (axisWidth > 0 && touch.clientX >= bounds.right - axisWidth && touch.clientX < bounds.right
          && paneY >= 0 && paneY < chart.paneSize(0).height) {
          const range = scale.getVisibleRange()
          if (range) axisDrag = { touchId: touch.identifier, startY: touch.clientY, range, zooming: false }
        }
      }
      if (axisDrag) {
        event.stopPropagation()
        if (event.type === "touchcancel" || event.touches.length === 0) axisDrag = null
        if (event.type === "touchmove") {
          if (event.cancelable) event.preventDefault()
          const touch = event.touches[0]
          if (chart && axisDrag && event.touches.length === 1 && touch.identifier === axisDrag.touchId) {
            const delta = touch.clientY - axisDrag.startY
            if (axisDrag.zooming || Math.abs(delta) >= 3) {
              axisDrag.zooming = true
              const factor = Math.exp(Math.max(-3, Math.min(3, delta / 120)))
              zoomPriceRange(chart.priceScale("right"), axisDrag.range, factor, 10 ** -dec)
            }
          }
        }
        return
      }

      if (event.touches.length > 1) {
        gesture = "horizontal"
        return
      }

      if (event.type === "touchstart") {
        gesture = "undecided"
        const touch = event.touches[0]
        if (touch) {
          startX = touch.clientX
          startY = touch.clientY
        }
        return
      }

      if (event.type === "touchcancel") {
        gesture = "undecided"
        touchTarget = null
        return
      }

      if (event.type === "touchend") {
        if (gesture === "vertical") {
          event.stopPropagation()
          touchTarget = null
        }
        gesture = "undecided"
        return
      }

      const touch = event.touches[0]
      if (!touch) return

      if (gesture === "undecided") {
        const dx = Math.abs(touch.clientX - startX)
        const dy = Math.abs(touch.clientY - startY)
        if (dx < 6 && dy < 6) return
        gesture = dy > dx ? "vertical" : "horizontal"
      }

      if (gesture === "vertical") event.stopPropagation()
    }

    const gateEventTypes = ["touchstart", "touchmove", "touchend", "touchcancel"] as const
    gateEventTypes.forEach((type) =>
      chartContainer.addEventListener(type, gateVerticalSwipe, { capture: true, passive: false }),
    )

    return () => {
      touchEventTypes.forEach((type) => layer.removeEventListener(type, forwardTouchEvent))
      gateEventTypes.forEach((type) =>
        chartContainer.removeEventListener(type, gateVerticalSwipe, { capture: true }),
      )
    }
  }, [darkTheme, dec])

  // ── Update candle + volume data ──────────────────────────────────────────────
  useEffect(() => {
    const chart = chartRef.current
    const candlesSeries = candleSerRef.current
    const volumeSeries = volSerRef.current
    if (!chart || !candlesSeries || !volumeSeries) return

    const previous = renderedSeriesRef.current
    const count = candleData.length
    const previousCount = previous?.candles.length ?? 0
    const timeframeChanged = previous?.timeframe !== tf
    const latest = candleData[count - 1]
    const lastTime = previous?.candles[previousCount - 1]?.time
    const canUpdateLatest = !timeframeChanged && previousCount > 0 && latest && (
      (count === previousCount && latest.time === lastTime) ||
      (count === previousCount + 1 && candleData[count - 2].time === lastTime)
    ) && candleData.every((bar, index) => {
      if (index === count - 1) return true
      const old = previous?.candles[index]
      const oldVolume = previous?.volume[index]
      return old && bar.time === old.time && bar.open === old.open && bar.high === old.high
        && bar.low === old.low && bar.close === old.close && volData[index].value === oldVolume?.value
    })

    if (timeframeChanged) {
      userAdjustedViewRef.current = false
      chart.priceScale("right").setAutoScale(true)
    }
    try {
      if (canUpdateLatest) {
        candlesSeries.update(latest)
        volumeSeries.update(volData[count - 1])
      } else {
        if (!userAdjustedViewRef.current) autoFitRequestedRef.current = true
        candlesSeries.setData(candleData)
        volumeSeries.setData(volData)
      }
      renderedSeriesRef.current = { timeframe: tf, candles: candleData, volume: volData }
      if (canUpdateLatest && count > previousCount && !userAdjustedViewRef.current) {
        chart.timeScale().scrollToRealTime()
      }
    } catch (error) {
      console.error("[v0] Chart candle update failed; retrying with a clean series:", error)
      renderedSeriesRef.current = null
      return
    }
    if (count > 0 && (timeframeChanged || previousCount === 0)) {
      const visibleBars = Math.min(mobilePresentation ? 38 : 96, count)
      const rightOffset = Math.max(4, Math.round(visibleBars * 0.06))
      userAdjustedViewRef.current = false
      autoFitRequestedRef.current = true
      chart.timeScale().setVisibleLogicalRange({ from: count - visibleBars, to: count + rightOffset })
    }
  }, [candleData, volData, tf, mobilePresentation])

  // ── Update EMA ──────���────────────────────────��───��────���──────────────────────
  useEffect(() => {
    if (!ema9Ref.current) return
    ema9Ref.current.setData(ema9d ? toLineData(ema9d) : [])
    ema9Ref.current.applyOptions({ visible: !!ema9d })
  }, [ema9d]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!ema21Ref.current) return
    ema21Ref.current.setData(ema21d ? toLineData(ema21d) : [])
    ema21Ref.current.applyOptions({ visible: !!ema21d })
  }, [ema21d]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!ema50Ref.current) return
    ema50Ref.current.setData(ema50d ? toLineData(ema50d) : [])
    ema50Ref.current.applyOptions({ visible: !!ema50d })
  }, [ema50d]) // eslint-disable-line react-hooks/exhaustive-deps

  // ── Update BB ───��────────────────────────────────────────────��───────────────
  useEffect(() => {
    if (!bbUpperRef.current || !bbMidRef.current || !bbLowerRef.current) return
    bbUpperRef.current.setData(bbd ? toLineData(bbd.upper) : []); bbUpperRef.current.applyOptions({ visible: !!bbd })
    bbMidRef.current.setData(bbd ? toLineData(bbd.mid) : []);     bbMidRef.current.applyOptions({ visible: !!bbd })
    bbLowerRef.current.setData(bbd ? toLineData(bbd.lower) : []); bbLowerRef.current.applyOptions({ visible: !!bbd })
  }, [bbd]) // eslint-disable-line react-hooks/exhaustive-deps

  // ── Update RSI ───────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!rsiSerRef.current || !rsiOb70Ref.current || !rsiOs30Ref.current) return
    const active = chartPane === "rsi" ? rsid : null
    const show = !!active
    rsiSerRef.current.setData(active ? toLineData(active) : [])
    rsiSerRef.current.applyOptions({ visible: show })
    rsiOb70Ref.current.setData(show ? times.map(time => ({ time, value: 70 })) : [])
    rsiOb70Ref.current.applyOptions({ visible: show })
    rsiOs30Ref.current.setData(show ? times.map(time => ({ time, value: 30 })) : [])
    rsiOs30Ref.current.applyOptions({ visible: show })
    chartRef.current?.priceScale("rsi").applyOptions({
      scaleMargins: show ? { top: 0.70, bottom: 0.02 } : { top: 0.99, bottom: 0 },
    })
  }, [rsid, chartPane, mobilePresentation]) // eslint-disable-line react-hooks/exhaustive-deps

  // ── Update MACD ─────────────────────────────────────────────────────���───���────
  useEffect(() => {
    if (!macdSerRef.current || !macdSigRef.current || !macdHistRef.current) return
    const active = chartPane === "macd" ? macdd : null
    const show = !!active
    macdSerRef.current.setData(active ? toLineData(active.macd) : [])
    macdSigRef.current.setData(active ? toLineData(active.signal) : [])
    macdHistRef.current.setData(active ? toHistData(active.hist, "rgba(38,166,154,0.6)", "rgba(239,83,80,0.6)") : [])
    macdSerRef.current.applyOptions({ visible: show })
    macdSigRef.current.applyOptions({ visible: show })
    macdHistRef.current.applyOptions({ visible: show })
    chartRef.current?.priceScale("macd").applyOptions({
      scaleMargins: show ? { top: 0.70, bottom: 0.02 } : { top: 0.99, bottom: 0 },
    })
  }, [macdd, chartPane, mobilePresentation]) // eslint-disable-line react-hooks/exhaustive-deps

  // ── Volume visibility ─────────────────────�����──────────────────────────────────
  useEffect(() => {
    if (!volSerRef.current) return
    volSerRef.current.applyOptions({ visible: indicators.volume })
    chartRef.current?.priceScale("vol").applyOptions({
      scaleMargins: indicators.volume ? { top: 0.84, bottom: 0 } : { top: 0.99, bottom: 0 },
    })
  }, [indicators.volume, mobilePresentation])

  // ── Adaptive market scale and live bid/ask overlays ─────────────────────────
  useEffect(() => {
    const series = candleSerRef.current
    if (!series) return
    // Fit the price axis to recent candles without moving the time viewport on quote updates.
    const autoscaleInfoProvider: AutoscaleInfoProvider = (original) => userAdjustedViewRef.current || !priceEnvelope
      ? original()
      : { priceRange: { minValue: priceEnvelope.min, maxValue: priceEnvelope.max } }
    series.applyOptions({ autoscaleInfoProvider })
  }, [priceEnvelope])

  useEffect(() => {
    chartRef.current?.applyOptions({
      grid: {
        vertLines: { visible: gridVisible },
        horzLines: { visible: gridVisible },
      },
      crosshair: { mode: crosshairVisible ? CrosshairMode.Magnet : CrosshairMode.Hidden },
      rightPriceScale: {
        visible: priceAxisVisible,
        scaleMargins: { top: 0.08, bottom: indicators.volume ? 0.16 : 0.06 },
      },
    })
  }, [darkTheme, priceAxisVisible, indicators.volume, gridVisible, crosshairVisible])

  const zoomPriceAxis = (factor: number) => {
    const scale = chartRef.current?.priceScale("right")
    const range = scale?.getVisibleRange()
    if (scale && range) zoomPriceRange(scale, range, factor, 10 ** -dec)
  }

  const autoFitPriceAxis = () => chartRef.current?.priceScale("right").setAutoScale(true)
  const priceScaleControls = (
    <TradingChartPriceScale
      visible={priceAxisVisible}
      hasData={candleData.length > 0}
      onToggleVisible={() => setPriceAxisVisible((visible) => !visible)}
      onZoom={zoomPriceAxis}
      onAutoFit={autoFitPriceAxis}
    />
  )

  // Live BID/ASK remains visible in the terminal header and order panel.
  // The price pane stays clean: no quote or open-trade labels are drawn over candles.

  const toggle = useCallback((key: IndicatorKey) => setIndicators((p) => ({ ...p, [key]: !p[key] })), [])
  const toggleStudy = (key: "rsi" | "macd") => {
    const isActive = chartPane === key && indicators[key]
    setChartPane(isActive ? "none" : key)
    setIndicators((previous) => ({
      ...previous,
      rsi: key === "rsi" && !isActive,
      macd: key === "macd" && !isActive,
    }))
  }
  const isLoading = candleData.length === 0
  const latestCandle = candleData[candleData.length - 1]
  const latestVolume = volData[volData.length - 1]?.value
  const latestCandleChange = latestCandle ? latestCandle.close - latestCandle.open : 0
  const latestCandleChangePercent = latestCandle?.open
    ? (latestCandleChange / latestCandle.open) * 100
    : 0

  // Sync alertMode to DOM so the subscribeClick handler can read it without stale closure
  useEffect(() => {
    if (!containerRef.current) return
    if (alertMode) containerRef.current.dataset.alertmode = "1"
    else delete containerRef.current.dataset.alertmode
  }, [alertMode])

  // Render alert price lines on the chart
  useEffect(() => {
    if (!candleSerRef.current) return
    // Remove all existing alert lines by rebuilding — lightweight-charts price lines
    // don't have a direct "remove all" API so we track via series re-render.
    // We use a separate approach: store IPriceLine refs.
  }, [alerts])

  // Draw alert price lines (stored refs for later removal)
  const alertLineRefs = useRef<Map<number, ReturnType<ISeriesApi<"Candlestick">["createPriceLine"]>>>(new Map())

  useEffect(() => {
    if (!candleSerRef.current) return
    const ser = candleSerRef.current
    // Remove lines that no longer exist
    alertLineRefs.current.forEach((line, id) => {
      if (!alerts.find(a => a.id === id)) {
        try { ser.removePriceLine(line) } catch {}
        alertLineRefs.current.delete(id)
      }
    })
    // Add new lines
    alerts.forEach(a => {
      if (alertLineRefs.current.has(a.id) || !Number.isFinite(a.price) || a.price <= 0) return
      const line = ser.createPriceLine({
        price:              a.price,
        color:              a.hit ? "rgba(245,158,11,0.4)" : "#f59e0b",
        lineWidth:          1,
        lineStyle:          LineStyle.LargeDashed,
        axisLabelVisible:   true,
        title:              a.label,
      })
      alertLineRefs.current.set(a.id, line)
    })
  }, [alerts])

  // Check if current candle close crosses any alert
  useEffect(() => {
    if (alerts.length === 0) return
    const last = safeCandles[safeCandles.length - 1]
    if (!last) return
    setAlerts(prev => prev.map(a => {
      if (a.hit) return a
      // Triggered when close is within 0.05% of alert price
      const dist = Math.abs(last.close - a.price) / a.price
      if (dist < 0.0005) return { ...a, hit: true }
      return a
    }))
  }, [candles]) // eslint-disable-line react-hooks/exhaustive-deps

  // ── Last candle stats for header ───────────────────────��─────────────────────
  const fmtP = (v: number) => v.toFixed(dec)

  // Sub-pane config helpers
  const subPaneColor = chartPane === "rsi" ? palette.emerald : palette.orange
  const subPaneLabel = !mobilePresentation && chartPane !== "none" && indicators[chartPane] ? chartPane.toUpperCase() : null

  return (
    <div className="apple-trading-chart terminal-chart-surface relative flex min-h-0 min-w-0 w-full h-full flex-col overflow-hidden select-none" style={{ background: chartBackground }}>

      {actionsHost && createPortal(
        <>
          <MobileChartIndicators
            indicators={indicators}
            onToggle={(key) => key === "rsi" || key === "macd" ? toggleStudy(key) : toggle(key)}
            displayOptions={{ grid: gridVisible, crosshair: crosshairVisible, priceAxis: priceAxisVisible }}
            onToggleDisplay={(key) => {
              if (key === "grid") setGridVisible(value => !value)
              if (key === "crosshair") setCrosshairVisible(value => !value)
              if (key === "priceAxis") setPriceAxisVisible(value => !value)
            }}
          />
          <div
            className={`${mobileControlsStyles.desktopMarketStatus} flex items-center gap-1.5 shrink-0`}
            role="status"
            aria-live="polite"
            aria-label={`Market feed ${marketStatus}`}
            title={marketStatus === "live" ? "Live market quotes are updating the active candle" : "Waiting for live market quotes to reconnect"}
          >
            <span
              aria-hidden="true"
              className={marketStatus === "live" ? "size-2 rounded-full animate-pulse" : "size-2 rounded-full"}
              style={{ background: marketStatus === "live" ? "#39bfa7" : "#e9b75a" }}
            />
            <span className="text-[9px] font-bold tracking-widest" style={{ color: marketStatus === "live" ? "#39bfa7" : "#e9b75a" }}>
              {marketStatus === "live" ? "LIVE" : marketStatus === "reconnecting" ? "RECONNECTING" : "CONNECTING"}
            </span>
          </div>
          <button
            type="button"
            onClick={() => { setAlertMode(m => !m); if (!alertMode) setShowAlertPanel(true) }}
            aria-pressed={alertMode}
            className="flex items-center gap-1 px-2 py-1 rounded shrink-0 transition-all active:scale-95"
            style={alertMode
              ? { background: `${palette.amber}20`, border: `1px solid ${palette.amber}60`, color: palette.amber }
              : { background: "transparent", border: "1px solid rgba(38,59,79,0.6)", color: "#8296ab" }
            }
            title="Click on chart to set a price alert"
          >
            <svg aria-hidden="true" width="9" height="9" viewBox="0 0 10 10" fill="none">
              <path d="M5 1v1M5 8v1M1 5h1M8 5h1" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
              <circle cx="5" cy="5" r="2.5" stroke="currentColor" strokeWidth="1.3" />
            </svg>
            <span className="text-[9px] font-black tracking-wide">ALERT</span>
            {alerts.length > 0 && (
              <span
                className="flex items-center justify-center w-3.5 h-3.5 rounded-full text-[8px] font-black ml-0.5"
                style={{ background: palette.amber, color: "#000" }}
              >
                {alerts.length}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => {
              if (!chartRef.current || candleData.length === 0) return
              userAdjustedViewRef.current = false
              autoFitRequestedRef.current = true
              autoFitPriceAxis()
              const from = Math.max(0, candleData.length - 90)
              chartRef.current.timeScale().setVisibleLogicalRange({ from, to: candleData.length + 2 })
            }}
            className="flex items-center justify-center w-6 h-6 rounded shrink-0 transition-all hover:opacity-90 active:scale-95"
            style={{ background: "#122234", border: "1px solid rgba(38,59,79,0.8)", color: "#91a4b8" }}
            aria-label="Reset zoom and fit selected instrument"
            title="Reset zoom and fit selected instrument"
          >
            <svg aria-hidden="true" width="10" height="10" viewBox="0 0 10 10" fill="none">
              <path d="M1 3V1h2M9 3V1H7M1 7v2h2M9 7v2H7" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
              <circle cx="5" cy="5" r="1.5" stroke="currentColor" strokeWidth="1.3" />
            </svg>
          </button>
          {priceScaleControls}
          {onExpand && (
            <button
              type="button"
              onClick={onExpand}
              aria-label={isExpanded ? "Collapse chart" : "Expand chart"}
              aria-pressed={isExpanded}
              className="flex items-center gap-1.5 px-2.5 py-1 rounded-md shrink-0 font-black text-[9px] tracking-widest transition-all active:scale-95"
              style={isExpanded
                ? { background: "rgba(57,191,167,0.12)", border: "1px solid rgba(57,191,167,0.42)", color: "#39bfa7" }
                : { background: "#122234", border: "1px solid rgba(38,59,79,0.8)", color: "#91a4b8" }
              }
              title={isExpanded ? "Collapse chart" : "Expand chart"}
            >
              <svg aria-hidden="true" width="10" height="10" viewBox="0 0 10 10" fill="none">
                {isExpanded
                  ? <path d="M3 1H1v2M7 1h2v2M3 9H1V7M7 9h2V7" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
                  : <path d="M1 3V1h2M9 3V1H7M1 7v2h2M9 7v2H7" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />}
              </svg>
              {isExpanded ? "COLLAPSE" : "EXPAND"}
            </button>
          )}
        </>,
        actionsHost,
      )}

      {latestCandle && (
        <div
          className="grid shrink-0 grid-cols-3 gap-x-3 gap-y-2 border-b border-[#1b2b3d] bg-[#0a1421] px-3 py-2 sm:grid-cols-6"
          role="group"
          aria-label={`${safeSymbol} latest ${tf} candle details`}
        >
          <div className="min-w-0">
            <p className="text-[8px] font-bold uppercase tracking-[0.12em] text-slate-500">Latest bar</p>
            <p className="truncate font-mono text-[10px] font-bold text-slate-300">{tf} · {safeSymbol}</p>
          </div>
          {([
            ["Open", latestCandle.open],
            ["High", latestCandle.high],
            ["Low", latestCandle.low],
            ["Close", latestCandle.close],
          ] as const).map(([label, value]) => (
            <div key={label} className="min-w-0">
              <p className="text-[8px] font-bold uppercase tracking-[0.12em] text-slate-500">{label}</p>
              <p className="truncate font-mono text-[10px] font-bold text-slate-200">{fmtP(value)}</p>
            </div>
          ))}
          <div className="min-w-0">
            <p className="text-[8px] font-bold uppercase tracking-[0.12em] text-slate-500">Bar change</p>
            <p className={`truncate font-mono text-[10px] font-bold ${latestCandleChange >= 0 ? "text-emerald-300" : "text-rose-300"}`}>
              {latestCandleChange >= 0 ? "+" : ""}{fmtP(latestCandleChange)} ({latestCandleChangePercent >= 0 ? "+" : ""}{latestCandleChangePercent.toFixed(2)}%)
            </p>
          </div>
          {latestVolume !== undefined && (
            <div className="col-span-3 flex items-center justify-between border-t border-[#1b2b3d] pt-1.5 sm:col-span-6 sm:hidden">
              <span className="text-[8px] font-bold uppercase tracking-[0.12em] text-slate-500">Bar volume</span>
              <span className="font-mono text-[10px] font-bold text-slate-300">{latestVolume.toLocaleString("en-US", { maximumFractionDigits: 2 })}</span>
            </div>
          )}
        </div>
      )}

      {/* ── Indicator Toolbar ───────────────────────────────────��───────────────── */}
      <div
        className={`${mobileControlsStyles.desktopToolbar} terminal-chart-toolbar terminal-indicator-toolbar flex flex-wrap items-center justify-between gap-x-2 gap-y-1 px-2 py-1 shrink-0 text-[9px] font-bold`}
        data-hosted={Boolean(actionsHost)}
        style={{ minHeight: 32, background: "#0d1724", flexShrink: 0 }}
      >
        <div className="indicator-overlay-controls flex min-w-0 flex-wrap items-center gap-1.5" role="group" aria-label="Chart indicators">
          <button
            type="button"
            aria-label="Toggle chart indicators"
            aria-pressed={(["ema9", "ema21", "ema50", "bb", "volume"] as IndicatorKey[]).some((key) => indicators[key])}
            title="Toggle all chart indicators"
            onClick={() => {
              const overlayKeys = ["ema9", "ema21", "ema50", "bb", "volume"] as IndicatorKey[]
              const shouldEnable = !overlayKeys.some((key) => indicators[key])
              setIndicators((previous) => ({
                ...previous,
                ...Object.fromEntries(overlayKeys.map((key) => [key, shouldEnable])),
              }))
            }}
            className="indicator-master-button group flex h-7 items-center gap-1.5 rounded-md px-2.5 shrink-0 transition-all active:scale-95"
            style={{
              background: "rgba(98,169,232,.14)",
              border: "1px solid rgba(98,169,232,.38)",
              color: "#d8edff",
              boxShadow: "inset 0 1px rgba(255,255,255,.06)",
            }}
          >
            <svg aria-hidden="true" width="13" height="13" viewBox="0 0 16 16" fill="none">
              <path d="M2.5 12.5 6 8.8l2.3 2.1L13.5 4.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
              <path d="M2.5 13.5h11" stroke="currentColor" strokeOpacity=".45" strokeWidth="1" strokeLinecap="round" />
              <circle cx="6" cy="8.8" r="1" fill="currentColor" />
              <circle cx="8.3" cy="10.9" r="1" fill="currentColor" />
              <circle cx="13.5" cy="4.5" r="1" fill="currentColor" />
            </svg>
            <span className="text-[9px] font-black tracking-[0.12em]">INDICATORS</span>
            <span className="rounded-full bg-black/20 px-1.5 py-0.5 text-[8px] font-black leading-none text-[#b9fff0]">
              {["ema9", "ema21", "ema50", "bb", "volume"].filter((key) => indicators[key as IndicatorKey]).length}
            </span>
          </button>
          <span className="shrink-0 text-[8px] font-black tracking-[0.16em]" style={{ color: "#8296ab" }}>OVERLAYS</span>
          <span aria-hidden="true" className="h-3 w-px shrink-0" style={{ background: "rgba(38,59,79,0.9)" }} />
          {([
            { key: "ema9" as IndicatorKey, label: "EMA 9", title: "9-period exponential moving average", color: palette.amber },
            { key: "ema21" as IndicatorKey, label: "EMA 21", title: "21-period exponential moving average", color: palette.blue },
            { key: "ema50" as IndicatorKey, label: "EMA 50", title: "50-period exponential moving average", color: palette.pink },
            { key: "bb" as IndicatorKey, label: "BB 20", title: "20-period Bollinger Bands", color: palette.purple },
            { key: "volume" as IndicatorKey, label: "VOL", title: "Volume bars", color: palette.cyan },
          ]).map(({ key, label, title, color }) => {
            const isActive = indicators[key]
            return (
              <button
                key={key}
                type="button"
                onClick={() => toggle(key)}
                aria-pressed={isActive}
                title={title}
                className="flex items-center gap-1.5 px-2 py-1 rounded shrink-0 transition-all active:scale-95"
                style={isActive
                  ? { background: `${color}20`, border: `1px solid ${color}50`, color }
                  : { background: "transparent", border: "1px solid rgba(38,59,79,0.6)", color: "#8296ab" }
                }
              >
                <span
                  aria-hidden="true"
                  className="h-0.5 w-2.5 rounded-full"
                  style={{ background: color, opacity: isActive ? 1 : 0.45, boxShadow: isActive ? `0 0 5px ${color}` : "none" }}
                />
                <span className="text-[9px] font-black tracking-wide">{label}</span>
              </button>
            )
          })}
        </div>

        <div className="indicator-pane-controls flex shrink-0 items-center gap-1.5" role="group" aria-label="Chart studies">
          {!actionsHost && priceScaleControls}
          <span className="text-[8px] font-black tracking-[0.16em]" style={{ color: "#8296ab" }}>PANE</span>
          <span aria-hidden="true" className="h-3 w-px shrink-0" style={{ background: "rgba(38,59,79,0.9)" }} />
          {([
            { id: "rsi" as const, label: "RSI", title: "Relative Strength Index", color: palette.emerald },
            { id: "macd" as const, label: "MACD", title: "Moving Average Convergence Divergence", color: palette.orange },
          ]).map(({ id, label, title, color }) => {
            const isActive = chartPane === id && indicators[id]
            return (
              <button
                key={id}
                type="button"
                onClick={() => toggleStudy(id)}
                aria-pressed={isActive}
                title={title}
                className="flex items-center gap-1.5 px-2 py-1 rounded shrink-0 transition-all active:scale-95"
                style={isActive
                  ? { background: `${color}20`, border: `1px solid ${color}50`, color }
                  : { background: "transparent", border: "1px solid rgba(38,59,79,0.6)", color: "#8296ab" }
                }
              >
                <span
                  aria-hidden="true"
                  className="h-0.5 w-2.5 rounded-full"
                  style={{ background: color, opacity: isActive ? 1 : 0.45, boxShadow: isActive ? `0 0 5px ${color}` : "none" }}
                />
                <span className="text-[9px] font-black tracking-wide">{label}</span>
              </button>
            )
          })}
        </div>


      </div>

      {/* ── Chart canvas ───────────────────────────���──���──────────────���──────────── */}
  <div ref={containerRef} className="apple-trading-chart-canvas native-chart-gesture-surface relative flex-1 min-h-0 min-w-0 w-full" aria-label={`${safeSymbol} interactive native candlestick chart`} role="img" style={{ background: chartBackground, contain: "size layout" }}>

  {/* Sub-pane label overlay in bottom-left of chart */}

        {subPaneLabel && (
          <div
            className="absolute bottom-2 left-3 z-10 px-2 py-0.5 rounded pointer-events-none"
            style={{
              background: `${subPaneColor}10`,
              border: `1px solid ${subPaneColor}30`,
            }}
          >
            <span className="text-[8px] font-black tracking-[0.2em]" style={{ color: subPaneColor }}>{subPaneLabel}</span>
          </div>
        )}

        {/* Alert mode banner */}
        {alertMode && (
          <div
            className="absolute top-2 left-1/2 z-20 flex items-center gap-2 px-3 py-1.5 rounded-lg pointer-events-none"
            style={{
              transform: "translateX(-50%)",
              background: `${palette.amber}20`,
              border: `1px solid ${palette.amber}55`,
              backdropFilter: "blur(6px)",
            }}
          >
            <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
              <path d="M5 1v1M5 8v1M1 5h1M8 5h1" stroke={palette.amber} strokeWidth="1.3" strokeLinecap="round"/>
              <circle cx="5" cy="5" r="2.5" stroke={palette.amber} strokeWidth="1.3"/>
            </svg>
            <span className="text-[9px] font-black tracking-widest" style={{ color: palette.amber }}>
              CLICK TO SET PRICE ALERT
            </span>
          </div>
        )}

        {/* Alert management panel */}
        {showAlertPanel && alerts.length > 0 && (
          <div
            className="absolute top-2 right-2 z-20 flex flex-col gap-1 rounded-xl p-2.5"
            style={{
              background: "rgba(4,8,15,0.94)",
              border: "1px solid rgba(255,255,255,0.07)",
              backdropFilter: "blur(12px)",
              minWidth: 190,
              maxWidth: 230,
              boxShadow: "0 8px 32px rgba(0,0,0,0.6)",
            }}
          >
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[9px] font-black tracking-widest" style={{ color: palette.amber }}>PRICE ALERTS</span>
              <button
                onClick={() => setShowAlertPanel(false)}
                className="text-[8px] font-bold transition-opacity hover:opacity-60 px-1"
                style={{ color: "#91a4b8" }}
              >
                hide
              </button>
            </div>
            {alerts.map(a => (
              <div key={a.id} className="flex items-center gap-2 px-1.5 py-1 rounded-lg" style={{ background: "rgba(255,255,255,0.02)" }}>
                <span
                  className="w-1.5 h-1.5 rounded-full shrink-0"
                  style={{ background: a.hit ? "#32c99a" : palette.amber, boxShadow: a.hit ? "0 0 6px #26c97e" : `0 0 4px ${palette.amber}` }}
                />
                <span className="flex-1 text-[10px] font-black price-mono" style={{ color: a.hit ? "#32c99a" : "#8ba3be" }}>
                  {fmtP(a.price)}
                  {a.hit && <span className="ml-1.5 text-[8px] font-black tracking-widest" style={{ color: "#32c99a" }}>HIT</span>}
                </span>
                <button
                  onClick={() => {
                    const line = alertLineRefs.current.get(a.id)
                    if (line && candleSerRef.current) {
                      try { candleSerRef.current.removePriceLine(line) } catch {}
                      alertLineRefs.current.delete(a.id)
                    }
                    setAlerts(prev => prev.filter(x => x.id !== a.id))
                  }}
                  className="text-[11px] leading-none transition-opacity hover:opacity-60 shrink-0 w-4 h-4 flex items-center justify-center rounded"
                  style={{ color: palette.red }}
                >
                  &times;
                </button>
              </div>
            ))}
            {alerts.length > 1 && (
              <button
                onClick={() => {
                  alertLineRefs.current.forEach((line) => {
                    if (candleSerRef.current) try { candleSerRef.current.removePriceLine(line) } catch {}
                  })
                  alertLineRefs.current.clear()
                  setAlerts([])
                }}
                className="mt-1 text-[8px] font-black tracking-widest uppercase transition-opacity hover:opacity-70 text-center py-1 rounded-lg"
                style={{ color: palette.red, background: "rgba(239,83,80,0.06)", border: "1px solid rgba(239,83,80,0.15)" }}
              >
                Clear all
              </button>
            )}
          </div>
        )}

        {/* Crosshair active badge */}
        {crosshairActive && !alertMode && (
          <div
            className="absolute top-2 right-2 z-10 flex items-center gap-1.5 px-2 py-0.5 rounded-md"
            style={{ background: "rgba(4,8,15,0.85)", border: "1px solid rgba(34,211,238,0.15)", backdropFilter: "blur(4px)" }}
          >
            <div className="w-1.5 h-1.5 rounded-full animate-pulse" style={{ background: palette.cyan, boxShadow: `0 0 4px ${palette.cyan}` }} />
            <span className="text-[8px] font-black tracking-widest" style={{ color: "#4a6580" }}>CROSSHAIR</span>
          </div>
        )}
        <div
          ref={gestureLayerRef}
          aria-hidden="true"
          className="mobile-chart-scroll-layer absolute inset-0 pointer-fine:pointer-events-none md:hidden"
          style={{ zIndex: 5, background: "transparent", touchAction: "pan-y" }}
        />
      </div>

      {isLoading ? (
        <div className={`${mobileControlsStyles.historyOverlay} absolute inset-0 z-10 flex flex-col items-center justify-center px-4 text-center`}>
          <div role="status" className="flex flex-col items-center gap-2">
            <CandlestickChart aria-hidden="true" className={`size-6 ${mobileControlsStyles.historyIcon}`} />
            <p className="text-base font-semibold">
              {historyStatus === "unavailable" ? "Chart history unavailable" : "Loading chart history"}
            </p>
            <p className={`${mobileControlsStyles.historyHint} text-sm leading-normal`}>
              {safeSymbol} · {tf}
            </p>
          </div>
          {historyStatus === "unavailable" && onRetryHistory && (
            <button type="button" onClick={onRetryHistory} disabled={isRefreshingHistory} className={`${mobileControlsStyles.historyRetry} mt-3 inline-flex min-h-11 items-center gap-2 rounded-md px-3 text-sm font-semibold disabled:opacity-60`}>
              <RefreshCw aria-hidden="true" className="size-4" />
              {isRefreshingHistory ? "Retrying…" : "Retry chart"}
            </button>
          )}
        </div>
      ) : historyStatus === "cached" && (
        <div role="status" className={`${mobileControlsStyles.historyOverlay} pointer-events-none absolute top-2 left-3 z-10 rounded-md px-2 py-1 text-sm`}>
          Cached chart history
        </div>
      )}

      {isExpanded && onQuickTrade && !isLoading && (
        <div
          role="group"
          aria-label="Quick trade"
          className={`${mobileControlsStyles.expandedQuickTradeDock} absolute bottom-3 left-1/2 z-30 flex w-[min(280px,calc(100%-20px))] ${isExpanded ? "lg:-translate-x-1/2" : "-translate-x-1/2"} items-stretch gap-1.5 rounded-lg p-1.5`}
          style={{
            background: "rgba(4,8,15,0.92)",
            border: "1px solid rgba(148,163,184,0.2)",
            backdropFilter: "blur(14px)",
            boxShadow: "0 12px 32px rgba(0,0,0,0.42)",
          }}
        >
          <button
            type="button"
            onClick={() => onQuickTrade("SELL")}
            className={`${mobileControlsStyles.expandedQuickTradeSell} reference-quick-trade reference-quick-trade-sell btn-3d-execute-sell flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-md px-2 py-2 transition-transform hover:-translate-y-0.5 active:translate-y-0`}
            aria-label={`Sell ${safeSymbol} at ${sellPrice !== undefined ? fmtP(sellPrice) : "market price"}`}
          >
            <span className="relative z-10 flex items-center gap-1.5 text-[10px] font-black tracking-[0.12em]">SELL</span>
            {sellPrice !== undefined && <span className="relative z-10 price-mono text-[9px] opacity-80">{fmtP(sellPrice)}</span>}
          </button>
          <button
            type="button"
            onClick={() => onQuickTrade("BUY")}
            className={`${mobileControlsStyles.expandedQuickTradeBuy} reference-quick-trade reference-quick-trade-buy btn-3d-execute-buy flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-md px-2 py-2 transition-transform hover:-translate-y-0.5 active:translate-y-0`}
            aria-label={`Buy ${safeSymbol} at ${buyPrice !== undefined ? fmtP(buyPrice) : "market price"}`}
          >
            <span className="relative z-10 flex items-center gap-1.5 text-[10px] font-black tracking-[0.12em]">BUY</span>
            {buyPrice !== undefined && <span className="relative z-10 price-mono text-[9px] opacity-80">{fmtP(buyPrice)}</span>}
          </button>
        </div>
      )}
    </div>
  )
}
