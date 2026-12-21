// Plans and the names people see. The internal ids (solo, team, agency, inhouse_solo) never change,
// because existing subscribers and Stripe hold them. Only the labels do.
import { LEGAL } from "@/lib/legal"

export type AccountType = "agency" | "inhouse"

export interface Plan {
  id: string
  label: string
  price: number     // US dollars a month
  credits: number   // monthly allowance
  line: string
  badge?: string
}

// Agency recruiters buy volume, so these are named for size.
export const AGENCY_PLANS: Plan[] = [
  { id: "solo",   label: "Starter", price: 49,  credits: 500,  line: "Chrome extension, unlimited projects, AI candidate chat" },
  { id: "team",   label: "Growth",  price: 99,  credits: 1500, line: "Everything in Starter, priority screening, team sharing", badge: "Popular" },
  { id: "agency", label: "Scale",   price: 249, credits: 5000, line: "Everything in Growth, bulk screening, dedicated support" },
]

// In-house talent teams buy seats, so these are named for seats. Several seats on one account is not built yet.
export const INHOUSE_PLANS: Plan[] = [
  { id: "inhouse_solo", label: "Solo", price: 99, credits: 300, line: "Chrome extension, unlimited projects, free sharing with hiring managers" },
]

const ALL_PLANS = [...AGENCY_PLANS, ...INHOUSE_PLANS]

export function plansFor(type: AccountType): Plan[] {
  return type === "inhouse" ? INHOUSE_PLANS : AGENCY_PLANS
}

export function isPlanId(id: string | null | undefined): boolean {
  return ALL_PLANS.some(p => p.id === id)
}

// "" when the account has no plan
export function planLabel(id: string | null | undefined): string {
  return ALL_PLANS.find(p => p.id === (id || "").toLowerCase())?.label ?? ""
}

export function allowanceFor(id: string | null | undefined): number {
  return ALL_PLANS.find(p => p.id === (id || "").toLowerCase())?.credits ?? 0
}

// In-house teams think in CVs screened, agencies in credits. The balance is the same number underneath.
export function unitFor(type: AccountType): "credits" | "CVs" {
  return type === "inhouse" ? "CVs" : "credits"
}

export const TEAM_PLAN_MAILTO = `mailto:${LEGAL.contactEmail}?subject=${encodeURIComponent("El Jefe AI plan for my team")}`
