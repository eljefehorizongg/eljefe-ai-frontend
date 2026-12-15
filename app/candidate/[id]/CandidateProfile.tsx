"use client"
import { useEffect, useState, useRef } from "react"
import { useRouter } from "next/navigation"
import {
  getCandidate, CandidateDetail, startMarketMap, pollMarketMap, MarketJob,
  updateCandidateName, updateCandidateContactInfo, updateCandidateNotes,
  getCrossProjects, CrossProject,
} from "@/lib/api"
import { ArrowLeft, Mail, Phone, ExternalLink, FileText, X, Pencil, Check, Briefcase } from "lucide-react"

const GRADE_COLORS: Record<string, { bg: string; text: string; border: string }> = {
  A: { bg: "#0d2e22", text: "#81e4c4", border: "#1a5c40" },
  B: { bg: "#2d2200", text: "#f59e0b", border: "#5c4400" },
  C: { bg: "#2d0a0a", text: "#f87171", border: "#5c1515" },
}

const STAGE_COLORS: Record<string, { bg: string; text: string }> = {
  screening:  { bg: "#1a2535", text: "#7dd3fc" },
  contacted:  { bg: "#1a2535", text: "#a5b4fc" },
  interview:  { bg: "#2d2200", text: "#fcd34d" },
  offer:      { bg: "#1a2d1a", text: "#86efac" },
  placed:     { bg: "#0d2e22", text: "#81e4c4" },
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
    .replace(/(date\s*of\s*birth|d\.?o\.?b\.?|birth\s*date|born\s*(on)?)\s*:?\s*[\d/\-\.\s,A-Za-z]{0,30}/gi, "[DOB REDACTED]")
    .replace(/\b\d{13}\b/g, "[ID REDACTED]")
    .replace(/(passport\s*(no\.?|num(?:ber)?|#)?)\s*:?\s*[A-Z]{1,2}\d{5,9}/gi, "[PASSPORT REDACTED]")
    .replace(/(tax\s*file\s*(no\.?|num(?:ber)?)?|tfn)\s*:?\s*[\d\s]{9,11}/gi, "[TFN REDACTED]")
    .replace(/(home\s*address|residential\s*address|physical\s*address|postal\s*address|address)\s*:?\s*[^\n]+/gi, "[ADDRESS REDACTED]")
    .replace(/\b\d{1,4}[A-Za-z]?\s+[A-Z][a-z]+(\s+[A-Z][a-z]+)?\s+(Street|St|Road|Rd|Avenue|Ave|Drive|Dr|Lane|Ln|Place|Pl|Court|Ct|Crescent|Cres|Boulevard|Blvd|Way|Close|Cl|Circuit|Cct)\b[^\n]*/g, "[ADDRESS REDACTED]")
}

function StagePill({ stage }: { stage: string }) {
  const s = STAGE_COLORS[stage?.toLowerCase()] || { bg: "#1e293b", text: "#94a3b8" }
  return (
    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full capitalize"
      style={{ background: s.bg, color: s.text }}>
      {stage || "screening"}
    </span>
  )
}

function EditableField({
  value, placeholder, onSave, className = "",
}: { value: string; placeholder: string; onSave: (v: string) => Promise<void>; className?: string }) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(value)
  const [saving, setSaving] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => { if (editing) inputRef.current?.focus() }, [editing])
  useEffect(() => { setDraft(value) }, [value])

  const save = async () => {
    if (draft.trim() === value) { setEditing(false); return }
    setSaving(true)
    try { await onSave(draft.trim()); setEditing(false) } finally { setSaving(false) }
  }

  if (editing) {
    return (
      <span className="inline-flex items-center gap-1.5">
        <input ref={inputRef} value={draft} onChange={e => setDraft(e.target.value)}
          onKeyDown={e => { if (e.key === "Enter") save(); if (e.key === "Escape") { setDraft(value); setEditing(false) } }}
          className={`bg-transparent border-b border-[#81e4c4]/50 outline-none ${className}`} />
        <button onClick={save} disabled={saving} className="text-[#81e4c4]/70 hover:text-[#81e4c4]"><Check size={12} /></button>
        <button onClick={() => { setDraft(value); setEditing(false) }} className="text-[#475569] hover:text-[#64748b]"><X size={12} /></button>
      </span>
    )
  }
  return (
    <span className="group inline-flex items-center gap-1.5 cursor-pointer" onClick={() => setEditing(true)}>
      <span className={className}>{value || <span className="opacity-30 italic">{placeholder}</span>}</span>
      <Pencil size={10} className="opacity-0 group-hover:opacity-30 text-[#81e4c4] flex-shrink-0 transition-opacity" />
    </span>
  )
}

function Card({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={`rounded-xl p-4 ${className}`}
      style={{ background: "#161616", border: "1px solid #232323" }}>
      {children}
    </div>
  )
}

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <p className="text-[10px] font-bold tracking-widest uppercase mb-2.5" style={{ color: "#81e4c4" }}>
      {children}
    </p>
  )
}

export default function CandidateProfile({ id }: { id: string }) {
  const router = useRouter()
  const [candidate, setCandidate] = useState<CandidateDetail | null>(null)
  const [crossProjects, setCrossProjects] = useState<CrossProject[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [tab, setTab] = useState<"overview" | "market">("overview")
  const [cvOpen, setCvOpen] = useState(false)

  const [editingNotes, setEditingNotes] = useState(false)
  const [notesDraft, setNotesDraft] = useState("")
  const [notesSaving, setNotesSaving] = useState(false)

  const [mmRunning, setMmRunning] = useState(false)
  const [mmLog, setMmLog] = useState<string[]>([])
  const [mmResults, setMmResults] = useState<MarketJob[]>([])
  const [mmDone, setMmDone] = useState(false)

  useEffect(() => {
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id || "")
    if (!isUuid) { setError(`Invalid candidate ID.`); setLoading(false); return }
    getCandidate(id)
      .then(c => {
        setCandidate(c)
        setNotesDraft(c.notes || "")
        if (c.market_map_results?.length) {
          setMmResults(c.market_map_results)
          setMmDone(true)
        }
      })
      .catch((e: Error) => setError(e.message || "Could not load candidate."))
      .finally(() => setLoading(false))
    getCrossProjects(id).then(setCrossProjects).catch(() => {})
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
    <div className="min-h-screen flex items-center justify-center" style={{ background: "#0e0e0e" }}>
      <span className="w-1.5 h-1.5 rounded-full bg-[#81e4c4] animate-pulse" />
    </div>
  )

  if (error || !candidate) return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-3" style={{ background: "#0e0e0e" }}>
      <p className="text-sm text-[#64748b]">{error || "Candidate not found."}</p>
      <button onClick={() => router.back()} className="text-xs text-[#334155] hover:text-[#475569] transition-colors">← Go back</button>
    </div>
  )

  const grade = candidate.grade || ""
  const gradeStyle = GRADE_COLORS[grade] || { bg: "#1e293b", text: "#64748b", border: "#2a3a4a" }
  const score = candidate.score ?? null
  const scoreColor = score === null ? "#64748b" : score >= 75 ? "#81e4c4" : score >= 55 ? "#f59e0b" : "#f87171"
  const pitchBullets: string[] = Array.isArray(candidate.pitch_bullets) ? candidate.pitch_bullets : []

  return (
    <div className="min-h-screen text-[#e2e8f0]" style={{ background: "#0e0e0e", fontFamily: "system-ui, sans-serif" }}>

      {/* ── Top bar ── */}
      <div className="sticky top-0 z-10 px-5 py-3.5 flex items-center gap-3"
        style={{ background: "#0e0e0eee", backdropFilter: "blur(10px)", borderBottom: "1px solid #1f1f1f" }}>
        <button onClick={() => router.back()}
          className="w-7 h-7 flex items-center justify-center rounded-lg transition-colors hover:bg-white/5 flex-shrink-0">
          <ArrowLeft size={15} className="text-[#475569]" />
        </button>
        <div className="flex-1 min-w-0">
          <EditableField
            value={candidate.name}
            placeholder="Candidate name"
            className="text-[15px] font-semibold text-white"
            onSave={async (v) => {
              await updateCandidateName(id, v)
              setCandidate(c => c ? { ...c, name: v } : c)
            }}
          />
        </div>
        <div className="flex items-center gap-2 flex-shrink-0">
          {candidate.cv_text && (
            <button onClick={() => setCvOpen(true)} title="Preview CV"
              className="w-7 h-7 flex items-center justify-center rounded-lg transition-colors hover:bg-white/5">
              <FileText size={14} className="text-[#475569] hover:text-[#81e4c4] transition-colors" />
            </button>
          )}
          {score !== null && (
            <span className="text-[13px] font-bold tabular-nums" style={{ color: scoreColor }}>{score}</span>
          )}
          {grade && (
            <span className="text-[11px] font-bold px-2 py-0.5 rounded-full"
              style={{ background: gradeStyle.bg, color: gradeStyle.text, border: `1px solid ${gradeStyle.border}` }}>
              {grade}
            </span>
          )}
        </div>
      </div>

      {/* ── Sub-header: stage + contact + activity ── */}
      <div className="px-5 pt-4 pb-3" style={{ borderBottom: "1px solid #1a1a1a" }}>
        <div className="flex flex-wrap items-center gap-3 mb-3">
          <StagePill stage={candidate.pipeline_stage || "screening"} />
          <span className="flex items-center gap-1.5 text-[12px]" style={{ color: "#94a3b8" }}>
            <Mail size={11} className="flex-shrink-0" />
            <EditableField
              value={candidate.email || ""}
              placeholder="Add email"
              className="text-[12px]"
              onSave={async (v) => {
                await updateCandidateContactInfo(id, v || null, candidate.phone || null)
                setCandidate(c => c ? { ...c, email: v || null } : c)
              }}
            />
          </span>
          <span className="flex items-center gap-1.5 text-[12px]" style={{ color: "#94a3b8" }}>
            <Phone size={11} className="flex-shrink-0" />
            <EditableField
              value={candidate.phone || ""}
              placeholder="Add phone"
              className="text-[12px]"
              onSave={async (v) => {
                await updateCandidateContactInfo(id, candidate.email || null, v || null)
                setCandidate(c => c ? { ...c, phone: v || null } : c)
              }}
            />
          </span>
          {candidate.linkedin_url && (
            <a href={candidate.linkedin_url} target="_blank" rel="noopener noreferrer"
              className="flex items-center gap-1 text-[12px] transition-colors hover:text-[#81e4c4]"
              style={{ color: "#475569" }}>
              <ExternalLink size={10} /> LinkedIn
            </a>
          )}
        </div>
        {candidate.last_activity_at && (
          <div className="flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full" style={{ background: "#1a4a30" }} />
            <span className="text-[11px]" style={{ color: "#4a6650" }}>
              {candidate.last_activity_label || "Last activity"} · {timeAgo(candidate.last_activity_at)}
            </span>
          </div>
        )}
      </div>

      {/* ── Tabs ── */}
      <div className="px-5 flex gap-0.5 mt-1" style={{ borderBottom: "1px solid #1a1a1a" }}>
        {(["overview", "market"] as const).map(t => (
          <button key={t} onClick={() => setTab(t)}
            className="px-4 py-2.5 text-[12px] font-medium capitalize transition-colors"
            style={{
              color: tab === t ? "#e2e8f0" : "#475569",
              borderBottom: tab === t ? "2px solid #81e4c4" : "2px solid transparent",
            }}>
            {t === "market" ? "Market Map" : "Overview"}
          </button>
        ))}
      </div>

      {/* ── Content ── */}
      <div className="p-5">
        {tab === "overview" && (
          <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">

            {/* Left — 3/5 */}
            <div className="lg:col-span-3 space-y-4">

              {candidate.assessment && (
                <Card>
                  <SectionLabel>Assessment</SectionLabel>
                  <p className="text-[13px] leading-relaxed" style={{ color: "#cbd5e1" }}>{candidate.assessment}</p>
                </Card>
              )}

              {candidate.gap_note && (
                <Card>
                  <SectionLabel>Gaps</SectionLabel>
                  <p className="text-[13px] leading-relaxed" style={{ color: "#94a3b8" }}>{candidate.gap_note}</p>
                </Card>
              )}

              <Card>
                <div className="flex items-center justify-between mb-2.5">
                  <SectionLabel>Notes</SectionLabel>
                  {!editingNotes && (
                    <button onClick={() => setEditingNotes(true)}
                      className="flex items-center gap-1 text-[10px] transition-colors hover:text-[#81e4c4]"
                      style={{ color: "#334155" }}>
                      <Pencil size={9} /> Edit
                    </button>
                  )}
                </div>
                {editingNotes ? (
                  <div className="space-y-2">
                    <textarea value={notesDraft} onChange={e => setNotesDraft(e.target.value)}
                      rows={4} placeholder="Add notes…"
                      className="w-full text-[13px] leading-relaxed bg-transparent outline-none resize-none rounded-lg p-2.5"
                      style={{ color: "#cbd5e1", border: "1px solid #2a2a2a", background: "#0e0e0e" }} />
                    <div className="flex gap-2">
                      <button onClick={saveNotes} disabled={notesSaving}
                        className="text-[11px] px-3 py-1 rounded-lg font-medium transition-colors"
                        style={{ background: "#0d2e22", color: "#81e4c4", border: "1px solid #1a5c40" }}>
                        {notesSaving ? "Saving…" : "Save"}
                      </button>
                      <button onClick={() => { setNotesDraft(candidate.notes || ""); setEditingNotes(false) }}
                        className="text-[11px] px-3 py-1 rounded-lg transition-colors"
                        style={{ color: "#475569" }}>
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <p className="text-[13px] leading-relaxed whitespace-pre-wrap cursor-pointer transition-colors"
                    style={{ color: candidate.notes ? "#94a3b8" : "#2a3a4a" }}
                    onClick={() => setEditingNotes(true)}>
                    {candidate.notes || "No notes yet — click to add"}
                  </p>
                )}
              </Card>

            </div>

            {/* Right — 2/5 */}
            <div className="lg:col-span-2 space-y-4">

              {pitchBullets.length > 0 && (
                <Card>
                  <SectionLabel>Pitch</SectionLabel>
                  <ul className="space-y-2.5">
                    {pitchBullets.map((b, i) => (
                      <li key={i} className="flex gap-2.5 text-[12px] leading-relaxed" style={{ color: "#cbd5e1" }}>
                        <span className="flex-shrink-0 w-1 h-1 rounded-full mt-[7px]" style={{ background: "#81e4c4" }} />
                        {b}
                      </li>
                    ))}
                  </ul>
                </Card>
              )}

              <Card>
                <SectionLabel>Also In Projects</SectionLabel>
                {crossProjects.length === 0 ? (
                  <p className="text-[12px]" style={{ color: "#2a3a4a" }}>Only in this project</p>
                ) : (
                  <div className="space-y-2.5">
                    {crossProjects.map((cp) => (
                      <a key={cp.project_id} href={`/project/${cp.project_id}`}
                        className="flex items-center justify-between gap-2 group">
                        <div className="flex items-center gap-2 min-w-0">
                          <Briefcase size={11} className="flex-shrink-0" style={{ color: "#334155" }} />
                          <span className="text-[12px] truncate transition-colors group-hover:text-white"
                            style={{ color: "#94a3b8" }}>
                            {cp.project_title}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 flex-shrink-0">
                          {cp.score != null && (
                            <span className="text-[11px] font-bold tabular-nums"
                              style={{ color: (cp.score ?? 0) >= 75 ? "#81e4c4" : (cp.score ?? 0) >= 55 ? "#f59e0b" : "#f87171" }}>
                              {cp.score}
                            </span>
                          )}
                          <StagePill stage={cp.pipeline_stage} />
                        </div>
                      </a>
                    ))}
                  </div>
                )}
              </Card>

            </div>
          </div>
        )}

        {tab === "market" && (
          <div className="max-w-2xl space-y-3">
            {!mmDone && !mmRunning && (
              <button onClick={runMarketMap}
                className="w-full py-2.5 rounded-xl text-[13px] font-semibold transition-all"
                style={{ background: "#0d2e22", color: "#81e4c4", border: "1px solid #1a5c40" }}>
                🗺 Run market map scan
              </button>
            )}
            {mmRunning && (
              <Card>
                {mmLog.map((l, i) => (
                  <p key={i} className="text-[11px] leading-snug mb-1" style={{ color: "#475569" }}>{l}</p>
                ))}
                <div className="flex items-center gap-2 mt-2">
                  <span className="w-1 h-1 rounded-full bg-[#81e4c4] animate-pulse" />
                  <span className="text-[10px]" style={{ color: "#334155" }}>Scanning…</span>
                </div>
              </Card>
            )}
            {mmDone && mmResults.length === 0 && (
              <p className="text-[12px]" style={{ color: "#475569" }}>No matching roles found.</p>
            )}
            {mmResults.map((job, i) => (
              <Card key={i} className="flex gap-3">
                <span className="flex-shrink-0 text-[13px] font-bold tabular-nums mt-0.5"
                  style={{ color: job.fit_score >= 75 ? "#81e4c4" : job.fit_score >= 55 ? "#f59e0b" : "#f87171" }}>
                  {job.fit_score}
                </span>
                <div className="flex-1 min-w-0">
                  <p className="text-[13px] font-semibold text-white">{job.role}</p>
                  <p className="text-[11px] mt-0.5" style={{ color: "#64748b" }}>
                    {job.company}
                    {job.salary && <span className="ml-1.5" style={{ color: "#81e4c4" }}>{job.salary}</span>}
                  </p>
                  {job.reason && <p className="text-[11px] mt-1 leading-snug" style={{ color: "#64748b" }}>{job.reason}</p>}
                  <a href={job.url} target="_blank" rel="noopener noreferrer"
                    className="mt-1.5 inline-flex items-center gap-1 text-[11px] transition-colors hover:text-[#81e4c4]"
                    style={{ color: "#334155" }}>
                    View job <ExternalLink size={9} />
                  </a>
                </div>
              </Card>
            ))}
            {mmDone && (
              <button onClick={runMarketMap} className="text-[11px] transition-colors hover:text-[#475569]"
                style={{ color: "#2a3a4a" }}>
                Re-run scan
              </button>
            )}
          </div>
        )}
      </div>

      {/* ── CV overlay ── */}
      {cvOpen && candidate.cv_text && (
        <div className="fixed inset-0 z-50 flex flex-col" style={{ background: "#0a0a0a" }}>
          <div className="flex items-center justify-between px-5 py-3.5 flex-shrink-0"
            style={{ borderBottom: "1px solid #1f1f1f" }}>
            <div>
              <p className="text-[14px] font-semibold text-white">{candidate.name} — CV</p>
              <p className="text-[10px] mt-0.5" style={{ color: "#334155" }}>DOB, ID numbers and home address are hidden</p>
            </div>
            <button onClick={() => setCvOpen(false)}
              className="w-8 h-8 flex items-center justify-center rounded-lg transition-colors hover:bg-white/5">
              <X size={15} className="text-[#475569]" />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto p-5">
            <pre className="text-[12px] whitespace-pre-wrap leading-relaxed font-mono max-w-2xl mx-auto rounded-xl p-5"
              style={{ color: "#94a3b8", background: "#111111", border: "1px solid #1f1f1f" }}>
              {scrubPII(candidate.cv_text)}
            </pre>
          </div>
        </div>
      )}

    </div>
  )
}
