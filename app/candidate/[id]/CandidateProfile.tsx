"use client"
import { useEffect, useState, useRef } from "react"
import { useRouter } from "next/navigation"
import {
  getCandidate, CandidateDetail, startMarketMap, pollMarketMap, MarketJob,
  updateCandidateName, updateCandidateContactInfo, updateCandidateNotes,
} from "@/lib/api"
import { ArrowLeft, Mail, Phone, ExternalLink, FileText, X, Pencil, Check } from "lucide-react"

const GRADE_COLORS: Record<string, string> = {
  A: "#81e4c4",
  B: "#f59e0b",
  C: "#f87171",
}

function timeAgo(iso: string | null | undefined): string | null {
  if (!iso) return null
  const diff = Date.now() - new Date(iso).getTime()
  const mins = Math.floor(diff / 60000)
  if (mins < 1) return "just now"
  if (mins < 60) return `${mins}m ago`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `${hrs}h ago`
  const days = Math.floor(hrs / 24)
  if (days < 30) return `${days}d ago`
  return `${Math.floor(days / 30)}mo ago`
}

function scrubPII(text: string): string {
  return text
    // DOB lines (label + value)
    .replace(/(date\s*of\s*birth|d\.?o\.?b\.?|birth\s*date|born\s*(on)?)\s*:?\s*[\d/\-\.\s,A-Za-z]{0,30}/gi, "[DOB REDACTED]")
    // South African ID numbers (13 consecutive digits)
    .replace(/\b\d{13}\b/g, "[ID REDACTED]")
    // Passport references
    .replace(/(passport\s*(no\.?|num(?:ber)?|#)?)\s*:?\s*[A-Z]{1,2}\d{5,9}/gi, "[PASSPORT REDACTED]")
    // Australian TFN
    .replace(/(tax\s*file\s*(no\.?|num(?:ber)?)?|tfn)\s*:?\s*[\d\s]{9,11}/gi, "[TFN REDACTED]")
    // Address labels with value
    .replace(/(home\s*address|residential\s*address|physical\s*address|postal\s*address|address)\s*:?\s*[^\n]+/gi, "[ADDRESS REDACTED]")
    // Street addresses (number + street name + type)
    .replace(/\b\d{1,4}[A-Za-z]?\s+[A-Z][a-z]+(\s+[A-Z][a-z]+)?\s+(Street|St|Road|Rd|Avenue|Ave|Drive|Dr|Lane|Ln|Place|Pl|Court|Ct|Crescent|Cres|Boulevard|Blvd|Way|Close|Cl|Circuit|Cct)\b[^\n]*/g, "[ADDRESS REDACTED]")
}

function EditableField({
  value, placeholder, onSave, className = "",
}: { value: string; placeholder: string; onSave: (v: string) => Promise<void>; className?: string }) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(value)
  const [saving, setSaving] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => { if (editing) inputRef.current?.focus() }, [editing])

  const save = async () => {
    if (draft.trim() === value) { setEditing(false); return }
    setSaving(true)
    try { await onSave(draft.trim()); setEditing(false) } finally { setSaving(false) }
  }

  if (editing) {
    return (
      <span className="flex items-center gap-1">
        <input ref={inputRef} value={draft} onChange={e => setDraft(e.target.value)}
          onKeyDown={e => { if (e.key === "Enter") save(); if (e.key === "Escape") { setDraft(value); setEditing(false) } }}
          className={`bg-transparent border-b border-[#81e4c4] outline-none ${className}`} />
        <button onClick={save} disabled={saving} className="text-[#81e4c4] hover:opacity-80"><Check size={12} /></button>
        <button onClick={() => { setDraft(value); setEditing(false) }} className="text-[#475569] hover:opacity-80"><X size={12} /></button>
      </span>
    )
  }
  return (
    <span className="group flex items-center gap-1 cursor-pointer" onClick={() => setEditing(true)}>
      <span className={className}>{value || <span className="opacity-40">{placeholder}</span>}</span>
      <Pencil size={10} className="opacity-0 group-hover:opacity-40 text-[#81e4c4] flex-shrink-0 transition-opacity" />
    </span>
  )
}

export default function CandidateProfile({ id }: { id: string }) {
  const router = useRouter()
  const [candidate, setCandidate] = useState<CandidateDetail | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [tab, setTab] = useState<"overview" | "market">("overview")
  const [cvOpen, setCvOpen] = useState(false)

  // Notes edit state
  const [editingNotes, setEditingNotes] = useState(false)
  const [notesDraft, setNotesDraft] = useState("")
  const [notesSaving, setNotesSaving] = useState(false)

  // Market map state
  const [mmRunning, setMmRunning] = useState(false)
  const [mmLog, setMmLog] = useState<string[]>([])
  const [mmResults, setMmResults] = useState<MarketJob[]>([])
  const [mmDone, setMmDone] = useState(false)

  useEffect(() => {
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id || "")
    if (!isUuid) { setError(`Invalid candidate ID: "${id}". Please go back and try again.`); setLoading(false); return }
    getCandidate(id)
      .then(c => {
        setCandidate(c)
        setNotesDraft(c.notes || "")
        if (c.market_map_results?.length) {
          setMmResults(c.market_map_results)
          setMmDone(true)
          setTab("market")
        }
      })
      .catch((e: Error) => setError(e.message || "Could not load candidate."))
      .finally(() => setLoading(false))
  }, [id])

  const runMarketMap = async () => {
    if (!candidate) return
    setMmRunning(true); setMmLog(["Starting market map scan…"]); setMmResults([]); setMmDone(false)
    setTab("market")
    try {
      const { job_id } = await startMarketMap(id, candidate.linkedin_url)
      const poll = async () => {
        const s = await pollMarketMap(job_id)
        setMmLog(s.log)
        if (s.status === "done") {
          setMmResults(s.results); setMmDone(true); setMmRunning(false)
        } else if (s.status === "error") {
          setMmRunning(false)
        } else {
          setTimeout(poll, 3000)
        }
      }
      setTimeout(poll, 3000)
    } catch {
      setMmRunning(false)
      setMmLog(["Failed to start scan."])
    }
  }

  const saveNotes = async () => {
    if (!candidate) return
    setNotesSaving(true)
    try {
      await updateCandidateNotes(id, notesDraft)
      setCandidate(c => c ? { ...c, notes: notesDraft } : c)
      setEditingNotes(false)
    } finally {
      setNotesSaving(false)
    }
  }

  if (loading) return (
    <div className="min-h-screen bg-[#111111] flex items-center justify-center">
      <span className="w-1.5 h-1.5 rounded-full bg-[#81e4c4] animate-pulse" />
    </div>
  )

  if (error || !candidate) return (
    <div className="min-h-screen bg-[#111111] flex flex-col items-center justify-center gap-3">
      <p className="text-sm text-[#475569]">{error || "Candidate not found."}</p>
      <button onClick={() => router.back()} className="text-xs text-[#334155] hover:text-[#475569] transition-colors">← Go back</button>
    </div>
  )

  const gradeColor = GRADE_COLORS[candidate.grade || ""] || "#64748b"

  return (
    <div className="min-h-screen bg-[#111111] text-[#e2e8f0]" style={{ fontFamily: "system-ui, sans-serif" }}>

      {/* Header */}
      <div className="sticky top-0 z-10 px-4 py-3 flex items-center gap-3" style={{ background: "#111111", borderBottom: "1px solid rgba(255,255,255,0.05)" }}>
        <button onClick={() => router.back()} className="p-1 rounded-lg transition-colors hover:bg-white/5">
          <ArrowLeft size={16} className="text-[#475569]" />
        </button>
        <div className="flex-1 min-w-0">
          <EditableField
            value={candidate.name}
            placeholder="Candidate name"
            className="text-sm font-semibold text-[#e2e8f0]"
            onSave={async (v) => {
              await updateCandidateName(id, v)
              setCandidate(c => c ? { ...c, name: v } : c)
            }}
          />
          {candidate.pipeline_stage && (
            <p className="text-[11px] text-[#475569] mt-0.5">{candidate.pipeline_stage}</p>
          )}
        </div>
        <div className="flex items-center gap-2 flex-shrink-0">
          {candidate.cv_text && (
            <button onClick={() => setCvOpen(true)}
              className="p-1.5 rounded-lg transition-colors hover:bg-white/5"
              title="Preview CV">
              <FileText size={15} className="text-[#475569] hover:text-[#81e4c4] transition-colors" />
            </button>
          )}
          {candidate.grade && (
            <span className="text-xs font-bold px-2 py-0.5 rounded-full" style={{ background: `${gradeColor}18`, color: gradeColor, border: `1px solid ${gradeColor}30` }}>
              {candidate.grade}
            </span>
          )}
          {typeof candidate.score === "number" && (
            <span className="text-xs font-bold" style={{ color: (candidate.score ?? 0) >= 75 ? "#81e4c4" : (candidate.score ?? 0) >= 55 ? "#f59e0b" : "#f87171" }}>
              {candidate.score}
            </span>
          )}
        </div>
      </div>

      {/* Contact strip — editable */}
      <div className="px-4 py-2.5 flex flex-wrap gap-4" style={{ borderBottom: "1px solid rgba(255,255,255,0.05)" }}>
        <span className="flex items-center gap-1.5 text-[11px] text-[#64748b]">
          <Mail size={11} />
          <EditableField
            value={candidate.email || ""}
            placeholder="Add email"
            className="text-[11px] text-[#64748b]"
            onSave={async (v) => {
              await updateCandidateContactInfo(id, v || null, candidate.phone || null)
              setCandidate(c => c ? { ...c, email: v || null } : c)
            }}
          />
        </span>
        <span className="flex items-center gap-1.5 text-[11px] text-[#64748b]">
          <Phone size={11} />
          <EditableField
            value={candidate.phone || ""}
            placeholder="Add phone"
            className="text-[11px] text-[#64748b]"
            onSave={async (v) => {
              await updateCandidateContactInfo(id, candidate.email || null, v || null)
              setCandidate(c => c ? { ...c, phone: v || null } : c)
            }}
          />
        </span>
        {candidate.linkedin_url && (
          <a href={candidate.linkedin_url} target="_blank" rel="noopener noreferrer"
            className="flex items-center gap-1.5 text-[11px] text-[#64748b] hover:text-[#81e4c4] transition-colors">
            <ExternalLink size={11} /> LinkedIn
          </a>
        )}
      </div>

      {/* Last activity */}
      {candidate.last_activity_at && (
        <div className="px-4 py-2 flex items-center gap-1.5" style={{ borderBottom: "1px solid rgba(255,255,255,0.04)" }}>
          <span className="w-1 h-1 rounded-full bg-[#2a4a38]" />
          <span className="text-[10px] text-[#334155]">
            {candidate.last_activity_label || "Last activity"} · {timeAgo(candidate.last_activity_at)}
          </span>
        </div>
      )}

      {/* Tabs */}
      <div className="px-4 flex gap-1 pt-3" style={{ borderBottom: "1px solid rgba(255,255,255,0.05)" }}>
        {(["overview", "market"] as const).map(t => (
          <button key={t} onClick={() => setTab(t)}
            className="px-3 py-1.5 text-xs rounded-t-lg capitalize transition-colors"
            style={{
              background: tab === t ? "rgba(129,228,196,0.08)" : "transparent",
              color: tab === t ? "#81e4c4" : "#475569",
              borderBottom: tab === t ? "2px solid #81e4c4" : "2px solid transparent",
            }}>
            {t === "market" ? "Market Map" : "Overview"}
          </button>
        ))}
      </div>

      {/* Tab content */}
      <div className="p-4">

        {tab === "overview" && (
          <div className="space-y-5 max-w-xl">
            {candidate.assessment && (
              <section>
                <h2 className="text-[10px] uppercase tracking-widest text-[#475569] mb-1.5">Assessment</h2>
                <p className="text-sm text-[#94a3b8] leading-relaxed">{candidate.assessment}</p>
              </section>
            )}
            {candidate.gap_note && (
              <section>
                <h2 className="text-[10px] uppercase tracking-widest text-[#475569] mb-1.5">Gaps</h2>
                <p className="text-sm text-[#94a3b8] leading-relaxed">{candidate.gap_note}</p>
              </section>
            )}
            {candidate.interview_feedback && typeof candidate.interview_feedback === "object" && (
              <section>
                <h2 className="text-[10px] uppercase tracking-widest text-[#475569] mb-1.5">Interview Feedback</h2>
                <p className="text-sm text-[#94a3b8] leading-relaxed whitespace-pre-wrap">
                  {(candidate.interview_feedback as Record<string, string>).notes || JSON.stringify(candidate.interview_feedback)}
                </p>
              </section>
            )}

            {/* Notes — editable */}
            <section>
              <div className="flex items-center justify-between mb-1.5">
                <h2 className="text-[10px] uppercase tracking-widest text-[#475569]">Notes</h2>
                {!editingNotes && (
                  <button onClick={() => setEditingNotes(true)}
                    className="flex items-center gap-1 text-[10px] text-[#334155] hover:text-[#81e4c4] transition-colors">
                    <Pencil size={9} /> Edit
                  </button>
                )}
              </div>
              {editingNotes ? (
                <div className="space-y-2">
                  <textarea value={notesDraft} onChange={e => setNotesDraft(e.target.value)}
                    rows={5}
                    placeholder="Add notes about this candidate…"
                    className="w-full text-sm text-[#94a3b8] leading-relaxed bg-transparent outline-none resize-none rounded-lg p-2"
                    style={{ border: "1px solid rgba(129,228,196,0.2)", background: "rgba(129,228,196,0.03)" }} />
                  <div className="flex gap-2">
                    <button onClick={saveNotes} disabled={notesSaving}
                      className="text-xs px-3 py-1 rounded-lg transition-colors"
                      style={{ background: "rgba(129,228,196,0.12)", color: "#81e4c4" }}>
                      {notesSaving ? "Saving…" : "Save"}
                    </button>
                    <button onClick={() => { setNotesDraft(candidate.notes || ""); setEditingNotes(false) }}
                      className="text-xs px-3 py-1 rounded-lg text-[#475569] hover:text-[#64748b] transition-colors">
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <p className="text-sm text-[#94a3b8] leading-relaxed whitespace-pre-wrap cursor-pointer hover:text-[#64748b] transition-colors"
                  onClick={() => setEditingNotes(true)}>
                  {candidate.notes || <span className="text-[#334155] italic">No notes yet — click to add</span>}
                </p>
              )}
            </section>
          </div>
        )}

        {tab === "market" && (
          <div className="max-w-xl space-y-3">
            {!mmDone && !mmRunning && (
              <button onClick={runMarketMap}
                className="w-full py-2 rounded-xl text-sm font-medium transition-all"
                style={{ background: "rgba(129,228,196,0.08)", color: "#81e4c4", border: "1px solid rgba(129,228,196,0.2)" }}>
                🗺 Run market map scan
              </button>
            )}
            {mmRunning && (
              <div className="rounded-xl p-3 space-y-1" style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.07)" }}>
                {mmLog.map((l, i) => (
                  <p key={i} className="text-[11px] text-[#475569] leading-snug">{l}</p>
                ))}
                <div className="flex items-center gap-2 mt-1">
                  <span className="w-1 h-1 rounded-full bg-[#81e4c4] animate-pulse" />
                  <span className="text-[10px] text-[#334155]">Scanning…</span>
                </div>
              </div>
            )}
            {mmDone && mmResults.length === 0 && (
              <p className="text-xs text-[#475569]">No matching roles found. Try again later.</p>
            )}
            {mmResults.map((job, i) => (
              <div key={i} className="rounded-xl p-3 flex gap-3" style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.06)" }}>
                <span className="flex-shrink-0 text-sm font-bold mt-0.5" style={{ color: job.fit_score >= 75 ? "#81e4c4" : job.fit_score >= 55 ? "#f59e0b" : "#f87171" }}>
                  {job.fit_score}
                </span>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-semibold text-[#e2e8f0]">{job.role}</p>
                  <p className="text-[10px] text-[#475569]">{job.company}{job.salary ? <span className="text-[#81e4c4] ml-1">· {job.salary}</span> : null}</p>
                  {job.reason && <p className="text-[10px] text-[#475569] mt-0.5 leading-snug">{job.reason}</p>}
                  <a href={job.url} target="_blank" rel="noopener noreferrer"
                    className="mt-1.5 inline-flex items-center gap-1 text-[10px] text-[#475569] hover:text-[#81e4c4] transition-colors">
                    View job <ExternalLink size={9} />
                  </a>
                </div>
              </div>
            ))}
            {mmDone && (
              <button onClick={runMarketMap} className="text-[10px] text-[#334155] hover:text-[#475569] transition-colors">
                Re-run scan
              </button>
            )}
          </div>
        )}
      </div>

      {/* CV Preview overlay */}
      {cvOpen && candidate.cv_text && (
        <div className="fixed inset-0 z-50 flex flex-col" style={{ background: "#0d0d0d" }}>
          <div className="flex items-center justify-between px-4 py-3 flex-shrink-0" style={{ borderBottom: "1px solid rgba(255,255,255,0.07)" }}>
            <div>
              <p className="text-sm font-semibold text-[#e2e8f0]">{candidate.name} — CV</p>
              <p className="text-[10px] text-[#334155] mt-0.5">Sensitive data (DOB, ID numbers, home address) is hidden</p>
            </div>
            <button onClick={() => setCvOpen(false)} className="p-1.5 rounded-lg hover:bg-white/5 transition-colors">
              <X size={16} className="text-[#475569]" />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto px-4 py-4">
            <pre className="text-xs text-[#64748b] whitespace-pre-wrap leading-relaxed font-mono max-w-2xl mx-auto"
              style={{ background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.05)", borderRadius: 10, padding: 20 }}>
              {scrubPII(candidate.cv_text)}
            </pre>
          </div>
        </div>
      )}

    </div>
  )
}
