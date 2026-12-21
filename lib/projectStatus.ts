// Closing a project: shared labels and helpers.

export type CloseOutcome = "filled_us" | "filled_elsewhere" | "cancelled"

export interface ClosableProject {
  status?: string | null
  closed_at?: string | null
  closed_outcome?: string | null
  closed_note?: string | null
  closed_candidate_name?: string | null
}

// A missing status (older projects) counts as open.
export function isClosed(p: ClosableProject | null | undefined): boolean {
  return (p?.status || "open") === "closed"
}

export const OUTCOMES: { id: CloseOutcome; label: string; sub: string; tag: string; color: string; bg: string; border: string }[] = [
  { id: "filled_us",        label: "Filled by us",        sub: "We placed someone",                                      tag: "FILLED BY US",        color: "#3dd47a", bg: "rgba(61,212,122,0.10)",  border: "rgba(61,212,122,0.30)" },
  { id: "filled_elsewhere", label: "Filled elsewhere",    sub: "The client hired another way or through another agency", tag: "FILLED ELSEWHERE",    color: "#94a3b8", bg: "rgba(148,163,184,0.10)", border: "rgba(148,163,184,0.25)" },
  { id: "cancelled",        label: "Cancelled or on hold", sub: "The client paused or withdrew the role",                 tag: "CANCELLED / ON HOLD", color: "#f59e0b", bg: "rgba(245,158,11,0.10)",  border: "rgba(245,158,11,0.30)" },
]

export function outcomeOf(p: ClosableProject | null | undefined) {
  return OUTCOMES.find(o => o.id === p?.closed_outcome) ?? OUTCOMES[1]
}
