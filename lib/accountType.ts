"use client"
// Whether this account is an agency recruiter or an in-house talent team.
// The API is the source of truth; the last answer is kept in the browser so pages draw the right
// features straight away and don't flash the wrong ones while the answer loads.
import { useEffect, useSyncExternalStore } from "react"
import { getCredits } from "@/lib/api"
import type { AccountType } from "@/lib/plans"

const KEY = "eljefe_account_type"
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

function refresh() {
  if (!refreshing) {
    refreshing = getCredits()
      .then(c => { if (c?.account_type === "agency" || c?.account_type === "inhouse") write(c.account_type) })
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
