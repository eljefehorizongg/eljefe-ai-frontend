"use client"
// Whether this account is an agency recruiter or an in-house talent team.
// The API is the source of truth; the last answer is kept in the browser so pages draw the right
// features straight away and don't flash the wrong ones while the answer loads.
import { useEffect, useMemo, useSyncExternalStore } from "react"
import { getCredits } from "@/lib/api"
import type { AccountType } from "@/lib/plans"

const KEY = "eljefe_account_type"
const ACCESS_KEY = "eljefe_plan_access"
const listeners = new Set<() => void>()
let refreshing: Promise<void> | null = null

function subscribe(cb: () => void) {
  listeners.add(cb)
  return () => { listeners.delete(cb) }
}

function read(): AccountType | null {
  try {
    const v = localStorage.getItem(KEY)
    return v === "agency" || v === "inhouse" ? v : null
  } catch { return null }
}

function write(v: AccountType) {
  try { localStorage.setItem(KEY, v) } catch { /* private mode: fine */ }
  listeners.forEach(l => l())
}

function writeAccess(hasPlan: boolean, left: Record<string, number> | undefined) {
  try { localStorage.setItem(ACCESS_KEY, JSON.stringify({ hasPlan, left: left ?? null })) } catch { /* private mode: fine */ }
  listeners.forEach(l => l())
}

function refresh() {
  if (!refreshing) {
    refreshing = getCredits()
      .then(c => {
        if (c?.account_type === "agency" || c?.account_type === "inhouse") write(c.account_type)
        if (typeof c?.has_plan === "boolean") writeAccess(c.has_plan, c.free_tries_left)
      })
      .catch(() => {})
      .finally(() => { refreshing = null })
  }
  return refreshing
}

// null until known. Treat null like agency for anything that must show by default.
export function useAccountType(): AccountType | null {
  const type = useSyncExternalStore(subscribe, read, () => null)
  useEffect(() => { refresh() }, [])
  return type
}

export type Feature = "format_cv" | "market_map"

// Whether Format CV and Market Map are open to this account: on a monthly plan, or free tries left.
// While the answer is unknown nothing is locked; the server has the final say.
export function useFeatureAccess() {
  const raw = useSyncExternalStore(subscribe, () => { try { return localStorage.getItem(ACCESS_KEY) } catch { return null } }, () => null)
  useEffect(() => { refresh() }, [])
  return useMemo(() => {
    let parsed: { hasPlan?: boolean; left?: Record<string, number> | null } = {}
    try { parsed = raw ? JSON.parse(raw) : {} } catch { /* treat as unknown */ }
    const hasPlan = parsed.hasPlan === true
    const triesLeft = (f: Feature): number | null => (hasPlan || !parsed.left ? null : parsed.left[f] ?? null)
    return {
      hasPlan,
      triesLeft,                                   // null = not limited (or not known yet)
      locked: (f: Feature) => triesLeft(f) === 0,
    }
  }, [raw])
}
