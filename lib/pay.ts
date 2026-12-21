// Shared helpers for the pay section of a project.

export const CURRENCIES = ["USD", "AUD", "SGD", "NZD", "CAD", "HKD", "GBP", "EUR", "AED", "INR", "JPY"]

export type Period = "year" | "month" | "day" | "hour"
export const PERIODS: { id: Period; label: string; word: string }[] = [
  { id: "year",  label: "Per year",  word: "per year" },
  { id: "month", label: "Per month", word: "per month" },
  { id: "day",   label: "Per day",   word: "per day" },
  { id: "hour",  label: "Per hour",  word: "per hour" },
]

export const EXTRAS = ["Bonus", "Commission", "Equity", "Allowances"]
export const EMPLOYMENT_TYPES = ["Permanent", "Contract", "Temp"]
export const WORK_ARRANGEMENTS = ["On-site", "Hybrid", "Remote"]
export const SENIORITIES = ["Junior", "Mid-level", "Senior", "Manager", "Senior Manager", "Director", "VP / Head of", "C-level"]

// Rough rates, used only to size the quick-pick chips for each currency (not for conversion of real figures).
const RATE: Record<string, number> = { USD: 1, AUD: 1.5, SGD: 1.35, NZD: 1.65, CAD: 1.4, HKD: 7.8, GBP: 0.8, EUR: 0.92, AED: 3.7, INR: 83, JPY: 150 }
const DIVISOR: Record<Period, number> = { year: 1, month: 12, day: 260, hour: 2080 }
const BASE_USD_YEAR = [40000, 60000, 80000, 120000, 160000, 200000]

function nice(v: number) {
  // round to a friendly figure: 2-3 significant digits, coarser as the number grows
  const mag = Math.pow(10, Math.floor(Math.log10(v)))
  const lead = v / mag
  const step = lead < 2 ? mag / 4 : lead < 5 ? mag / 2 : mag
  return Math.round(v / step) * step
}

function short(v: number) {
  if (v >= 1_000_000) return `${parseFloat((v / 1_000_000).toFixed(2))}M`
  if (v >= 1000) return `${parseFloat((v / 1000).toFixed(1))}k`
  return String(v)
}

export interface QuickBand { label: string; min: number | null; max: number | null }

export function quickBands(currency: string, period: Period): QuickBand[] {
  const rate = RATE[currency] ?? 1
  const bounds: number[] = []
  for (const b of BASE_USD_YEAR) {
    const raw = (b * rate) / DIVISOR[period]
    const v = rate === 1 && period === "year" ? raw : nice(raw)
    if (bounds.length === 0 || v > bounds[bounds.length - 1]) bounds.push(v)
  }
  const out: QuickBand[] = [{ label: `Under ${short(bounds[0])}`, min: null, max: bounds[0] }]
  for (let i = 0; i < bounds.length - 1; i++) {
    out.push({ label: `${short(bounds[i])} to ${short(bounds[i + 1])}`, min: bounds[i], max: bounds[i + 1] })
  }
  out.push({ label: `${short(bounds[bounds.length - 1])}+`, min: bounds[bounds.length - 1], max: null })
  return out
}

export function digitsOnly(s: string) { return s.replace(/[^\d]/g, "") }
export function withCommas(s: string) { return s ? Number(s).toLocaleString("en-US") : "" }

// A readable one-line summary, saved in the existing salary_band column so the project page keeps working.
export function salaryLabel(p: { currency: string; period: Period; min: string; max: string; negotiable: boolean; extras: string[] }) {
  const extras = p.extras.length ? ` + ${p.extras.join(", ")}` : ""
  if (p.negotiable) return `Negotiable${extras}`
  const word = PERIODS.find(x => x.id === p.period)?.word ?? ""
  const lo = p.min ? Number(p.min) : null
  const hi = p.max ? Number(p.max) : null
  if (lo === null && hi === null) return ""
  let range: string
  if (lo !== null && hi !== null) range = `${p.currency} ${lo.toLocaleString("en-US")}–${hi.toLocaleString("en-US")}`
  else if (lo !== null) range = `${p.currency} ${lo.toLocaleString("en-US")}+`
  else range = `Up to ${p.currency} ${hi!.toLocaleString("en-US")}`
  return `${range} ${word}${extras}`
}
