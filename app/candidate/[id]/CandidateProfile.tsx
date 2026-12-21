"use client"
import { useEffect, useState, useRef, Fragment } from "react"
import { useRouter } from "next/navigation"
import {
  getCandidate, CandidateDetail, startMarketMap, pollMarketMap, MarketJob,
  updateCandidateName, updateCandidateContactInfo,
  getCrossProjects, CrossProject, generatePitch,
  appendCandidateNote, parseNotes, NoteEntry,
  shareMarketMap, draftCandidateMarketEmail, PlanRequiredError,
} from "@/lib/api"
import FormatCV from "./FormatCV"
import { useAccountType, useFeatureAccess } from "@/lib/accountType"
import UpgradeModal from "@/components/UpgradeModal"
import { ArrowLeft, Mail, Phone, ExternalLink, FileText, X, Pencil, Check, Briefcase, Zap, Link2, RefreshCw } from "lucide-react"

// ── Design tokens ──────────────────────────────────────────────────────────
const C = {
  bg:        "#0a0a0a",
  surface:   "#131313",
  surfaceUp: "#1a1a1a",
  border:    "#202020",
  borderUp:  "#2a2a2a",
  white:     "#ffffff",
  hi:        "#e2e8f0",
  mid:       "#94a3b8",
  lo:        "#64748b",
  mute:      "#566478",
  teal:      "#81e4c4",
  tealDim:   "#0d2e22",
  tealBd:    "#1a5c40",
  green:     "#3dd47a",
  greenDim:  "#0f2a1b",
  greenBd:   "#1f6b3f",
  amber:     "#f59e0b",
  amberDim:  "#2d2200",
  amberBd:   "#5c4400",
  red:       "#f87171",
  redDim:    "#2d0a0a",
  redBd:     "#5c1515",
}

const STAGES = ["screening","contacted","interview","offer","placed"]
const STAGE_LABEL: Record<string,string> = {
  screening:"Screening", contacted:"Contacted", interview:"Interview", offer:"Offer", placed:"Placed"
}

// ── Helpers ─────────────────────────────────────────────────────────────────
function scoreColor(s: number | null | undefined) {
  if (s == null) return C.lo
  return s >= 75 ? C.green : s >= 55 ? C.amber : C.red
}

function gradeColors(g: string) {
  if (g === "A") return { bg: C.greenDim, text: C.green, border: C.greenBd }
  if (g === "B") return { bg: C.amberDim, text: C.amber, border: C.amberBd }
  return { bg: C.redDim, text: C.red, border: C.redBd }
}

function timeAgo(iso?: string | null) {
  if (!iso) return null
  const d = Date.now() - new Date(iso).getTime()
  const m = Math.floor(d / 60000)
  if (m < 1) return "just now"
  if (m < 60) return `${m}m ago`
  const h = Math.floor(m / 60)
  if (h < 24) return `${h}h ago`
  const days = Math.floor(h / 24)
  if (days < 30) return `${days}d ago`
  return `${Math.floor(days / 30)}mo ago`
}

function initials(name: string) {
  return name.split(" ").slice(0, 2).map(w => w[0]?.toUpperCase() || "").join("")
}

function scrubPII(text: string) {
  return text
    .replace(/(date\s*of\s*birth|d\.?o\.?b\.?|birth\s*date|born\s*(on)?)\s*:?\s*[\d/\-\.\s,A-Za-z]{0,30}/gi, "[DOB REDACTED]")
    .replace(/\b\d{13}\b/g, "[ID REDACTED]")
    .replace(/(passport\s*(no\.?|num(?:ber)?|#)?)\s*:?\s*[A-Z]{1,2}\d{5,9}/gi, "[PASSPORT REDACTED]")
    .replace(/(tax\s*file\s*(no\.?|num(?:ber)?)?|tfn)\s*:?\s*[\d\s]{9,11}/gi, "[TFN REDACTED]")
    .replace(/(home\s*address|residential\s*address|physical\s*address|postal\s*address|address)\s*:?\s*[^\n]+/gi, "[ADDRESS REDACTED]")
}

// ── Sub-components ───────────────────────────────────────────────────────────
function ScoreRing({ score, size = 72, stroke = 5, fontSize = 24 }:
  { score: number; size?: number; stroke?: number; fontSize?: number }) {
  const r = (size - stroke) / 2
  const circ = 2 * Math.PI * r
  const pct = Math.max(0, Math.min(100, score))
  const col = scoreColor(score)
  return (
    <div className="relative flex-shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} style={{ transform: "rotate(-90deg)" }} aria-hidden="true">
        <circle cx={size/2} cy={size/2} r={r} fill="none" stroke={C.borderUp} strokeWidth={stroke} />
        <circle cx={size/2} cy={size/2} r={r} fill="none" stroke={col} strokeWidth={stroke}
          strokeLinecap="round" strokeDasharray={circ} strokeDashoffset={circ * (1 - pct / 100)} />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center font-medium tabular-nums"
        style={{ color: col, fontSize }}>{Math.round(score)}</span>
    </div>
  )
}

function StageTracker({ stage }: { stage: string }) {
  const idx = STAGES.indexOf(stage?.toLowerCase())
  return (
    <div>
      <div className="flex gap-1">
        {STAGES.map((s, i) => (
          <div key={s} className="flex-1 h-1 rounded-full transition-colors"
            style={{ background: i === idx ? C.teal : i < idx ? C.tealBd : C.borderUp }} />
        ))}
      </div>
      <div className="flex gap-1 mt-2">
        {STAGES.map((s, i) => (
          <div key={s} className="flex-1 min-w-0 truncate text-[11px] uppercase tracking-[0.05em]"
            style={{ color: i === idx ? C.teal : C.lo, fontWeight: i === idx ? 600 : 400 }}>
            {STAGE_LABEL[s]}
          </div>
        ))}
      </div>
    </div>
  )
}

function EditableField({ value, placeholder, onSave, className = "" }:
  { value: string; placeholder: string; onSave: (v: string) => Promise<void>; className?: string }) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(value)
  const [saving, setSaving] = useState(false)
  const ref = useRef<HTMLInputElement>(null)
  useEffect(() => { if (editing) ref.current?.focus() }, [editing])
  useEffect(() => { setDraft(value) }, [value])
  const save = async () => {
    if (draft.trim() === value) { setEditing(false); return }
    setSaving(true)
    try { await onSave(draft.trim()); setEditing(false) } finally { setSaving(false) }
  }
  if (editing) return (
    <span className="inline-flex items-center gap-1.5">
      <input ref={ref} value={draft} onChange={e => setDraft(e.target.value)}
        onKeyDown={e => { if (e.key==="Enter") save(); if (e.key==="Escape") { setDraft(value); setEditing(false) } }}
        className={`bg-transparent border-b outline-none ${className}`}
        style={{ borderColor: `${C.teal}50` }} />
      <button onClick={save} disabled={saving} style={{ color: C.teal }}><Check size={11} /></button>
      <button onClick={() => { setDraft(value); setEditing(false) }} style={{ color: C.lo }}><X size={11} /></button>
    </span>
  )
  return (
    <span className="group inline-flex items-center gap-1.5 cursor-pointer" onClick={() => setEditing(true)}>
      <span className={className}>{value || <span style={{ opacity: 0.3, fontStyle: "italic" }}>{placeholder}</span>}</span>
      <Pencil size={9} className="opacity-0 group-hover:opacity-30 transition-opacity flex-shrink-0"
        style={{ color: C.teal }} />
    </span>
  )
}

function Card({ children, accentColor, className = "" }:
  { children: React.ReactNode; accentColor?: string; className?: string }) {
  return (
    <div className={`rounded-xl ${className}`}
      style={{
        background: C.surface,
        border: `1px solid ${C.border}`,
        borderLeft: accentColor ? `3px solid ${accentColor}` : `1px solid ${C.border}`,
      }}>
      {children}
    </div>
  )
}

function Label({ children, color = C.teal }: { children: React.ReactNode; color?: string }) {
  return (
    <p className="text-[11px] font-semibold uppercase mb-2.5"
      style={{ color, letterSpacing: "0.08em" }}>{children}</p>
  )
}

// ── Main component ────────────────────────────────────────────────────────────
export default function CandidateProfile({ id }: { id: string }) {
  const router = useRouter()
  const access = useFeatureAccess()
  const [showUpgrade, setShowUpgrade] = useState(false)
  const inhouse = useAccountType() === "inhouse"   // in-house teams do not see Market Map or the agency CV format
  const [candidate, setCandidate]       = useState<CandidateDetail | null>(null)
  const [crossProjects, setCrossProjects] = useState<CrossProject[]>([])
  const [loading, setLoading]           = useState(true)
  const [error, setError]               = useState("")
  const [tab, setTab]                   = useState<"overview"|"market">("overview")
  const [cvOpen, setCvOpen]             = useState(false)
  const [noteEntries, setNoteEntries]   = useState<NoteEntry[]>([])
  const [newNote, setNewNote]           = useState("")
  const [noteSaving, setNoteSaving]     = useState(false)
  const [noteError, setNoteError]       = useState("")
  const [noteFocus, setNoteFocus]       = useState(false)
  const [mmRunning, setMmRunning]       = useState(false)
  const [mmLog, setMmLog]               = useState<string[]>([])
  const [mmResults, setMmResults]       = useState<MarketJob[]>([])
  const [mmDone, setMmDone]             = useState(false)
  const [mmError, setMmError]           = useState("")
  const [pitchBullets, setPitchBullets] = useState<string[]>([])
  const [genPitch, setGenPitch]         = useState(false)
  const [mmEmailIdx, setMmEmailIdx]     = useState<number | null>(null)
  const [mmEmail, setMmEmail]           = useState("")
  const [mmEmailLoading, setMmEmailLoading] = useState(false)
  const [mmEmailCopied, setMmEmailCopied]   = useState(false)
  const [mmShareUrl, setMmShareUrl]     = useState("")
  const [mmSharing, setMmSharing]       = useState(false)
  const [mmShareCopied, setMmShareCopied]   = useState(false)
  const [mmShareError, setMmShareError] = useState("")

  useEffect(() => {
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id||"")) {
      setError("Invalid candidate ID."); setLoading(false); return
    }
    getCandidate(id).then(c => {
      setCandidate(c)
      setNoteEntries(parseNotes(c.candidate_notes ?? c.notes))
      setPitchBullets(Array.isArray(c.pitch_bullets) ? c.pitch_bullets : [])
      if (c.market_map_results?.length) { setMmResults(c.market_map_results); setMmDone(true) }
      if (new URLSearchParams(window.location.search).get("tab") === "market") setTab("market")
    }).catch((e: Error) => setError(e.message)).finally(() => setLoading(false))
    getCrossProjects(id).then(setCrossProjects).catch(()=>{})
  }, [id])

  const handleGenPitch = async () => {
    setGenPitch(true)
    try {
      const bullets = await generatePitch(id, candidate?.cv_text || "")
      setPitchBullets(bullets)
      setCandidate(c => c ? { ...c, pitch_bullets: bullets } : c)
    } catch { /* silent */ } finally { setGenPitch(false) }
  }

  const submitNote = async () => {
    if (!newNote.trim()) return
    setNoteSaving(true)
    setNoteError("")
    try {
      const entries = await appendCandidateNote(id, newNote.trim())
      setNoteEntries(entries)
      setNewNote("")
    } catch (err: unknown) {
      setNoteError(err instanceof Error ? err.message : "Failed to save note")
    } finally { setNoteSaving(false) }
  }

  const draftEmail = async (idx: number) => {
    setMmEmailIdx(idx); setMmEmailLoading(true); setMmEmail(""); setMmEmailCopied(false)
    try { setMmEmail((await draftCandidateMarketEmail(id, idx)).email) }
    catch { setMmEmail("Could not draft the email. Please try again.") }
    finally { setMmEmailLoading(false) }
  }

  const shareResults = async () => {
    setMmSharing(true); setMmShareError("")
    try { setMmShareUrl((await shareMarketMap(id)).share_url) }
    catch (err: unknown) { setMmShareError(err instanceof Error ? err.message : "Could not create the link.") }
    finally { setMmSharing(false) }
  }

  const runMarketMap = async () => {
    if (!candidate) return
    if (access.locked("market_map")) { setShowUpgrade(true); return }
    setMmRunning(true); setMmLog(["Starting scan…"]); setMmResults([]); setMmDone(false); setMmError(""); setTab("market")
    try {
      const { job_id } = await startMarketMap(id, candidate.linkedin_url)
      let misses = 0
      const poll = async () => {
        try {
          const s = await pollMarketMap(job_id)
          misses = 0
          setMmLog(s.log)
          if (s.status==="done") { setMmResults(s.results); setMmDone(true); setMmRunning(false) }
          else if (s.status==="error") { setMmError(s.error || "The scan failed."); setMmRunning(false) }
          else setTimeout(poll, 3000)
        } catch {
          if (++misses < 20) setTimeout(poll, 3000)
          else { setMmError("Lost contact with the server. Refresh the page in a few minutes to check for results."); setMmRunning(false) }
        }
      }
      setTimeout(poll, 3000)
    } catch (err: unknown) {
      if (err instanceof PlanRequiredError) { setShowUpgrade(true); setMmLog([]) }
      else setMmError(err instanceof Error ? err.message : "The scan could not start.")
      setMmRunning(false)
    }
  }

  if (loading) return (
    <div className="min-h-screen flex items-center justify-center" style={{ background: C.bg }}>
      <span className="w-1.5 h-1.5 rounded-full animate-pulse" style={{ background: C.teal }} />
    </div>
  )
  if (error || !candidate) return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-3" style={{ background: C.bg }}>
      <p className="text-sm" style={{ color: C.lo }}>{error || "Candidate not found."}</p>
      <button onClick={() => router.back()} className="text-xs transition-colors hover:opacity-70"
        style={{ color: C.mute }}>← Go back</button>
    </div>
  )

  const score   = candidate.score ?? null
  const grade   = candidate.grade || ""
  const gc      = gradeColors(grade)
  const notesNewestFirst = [...noteEntries].reverse()
  const lastNoteAt = [...noteEntries].reverse().find(n => n.created_at)?.created_at || ""

  return (
    <div className="min-h-screen" style={{ background: C.bg, color: C.hi }}>
      <UpgradeModal feature={showUpgrade ? "market_map" : null} onClose={() => setShowUpgrade(false)} />

      {/* ═══ TOP BAR ═══ */}
      <div className="sticky top-0 z-20 flex items-center gap-3 px-6 py-3"
        style={{ background: `${C.bg}f0`, backdropFilter:"blur(12px)", borderBottom:`1px solid ${C.border}` }}>
        <button onClick={() => router.back()} aria-label="Back"
          className="w-8 h-8 flex items-center justify-center rounded-lg transition-all hover:bg-white/5 flex-shrink-0">
          <ArrowLeft size={16} style={{ color: C.mid }} />
        </button>
        <div className="flex-1" />
        {candidate.cv_text && (
          <button onClick={() => setCvOpen(true)}
            className="flex items-center gap-1.5 text-[12px] font-medium px-3 py-1.5 rounded-lg transition-all hover:bg-white/5"
            style={{ color: C.mid, border: `1px solid ${C.borderUp}` }}>
            <FileText size={13} /> View CV
          </button>
        )}
      </div>

      <div className="mx-auto w-full max-w-[1180px]">

      {/* ═══ HERO ═══ */}
      <div className="px-6 pt-7 pb-5">
        <div className="flex items-center gap-4 mb-6">
          <div className="w-14 h-14 rounded-full flex items-center justify-center flex-shrink-0 text-[16px] font-semibold"
            style={{ background: C.tealDim, border: `1px solid ${C.tealBd}`, color: C.teal }}>
            {initials(candidate.name)}
          </div>
          <div className="flex-1 min-w-0">
            <EditableField value={candidate.name} placeholder="Candidate name"
              className="text-[24px] font-medium text-white leading-tight"
              onSave={async v => { await updateCandidateName(id, v); setCandidate(c => c ? {...c, name:v} : c) }}
            />
            <div className="flex flex-wrap items-center gap-2 mt-3">
              <span className="inline-flex items-center gap-1.5 text-[12px] rounded-full px-3 py-1"
                style={{ color: C.hi, background: C.surface, border: `1px solid ${C.borderUp}` }}>
                <Mail size={12} style={{ color: C.teal }} />
                <EditableField value={candidate.email||""} placeholder="Add email" className="text-[12px]"
                  onSave={async v => { await updateCandidateContactInfo(id, v||null, candidate.phone||null); setCandidate(c => c?{...c,email:v||null}:c) }} />
              </span>
              <span className="inline-flex items-center gap-1.5 text-[12px] rounded-full px-3 py-1"
                style={{ color: C.hi, background: C.surface, border: `1px solid ${C.borderUp}` }}>
                <Phone size={12} style={{ color: C.teal }} />
                <EditableField value={candidate.phone||""} placeholder="Add phone" className="text-[12px]"
                  onSave={async v => { await updateCandidateContactInfo(id, candidate.email||null, v||null); setCandidate(c => c?{...c,phone:v||null}:c) }} />
              </span>
              {candidate.linkedin_url && (
                <a href={candidate.linkedin_url} target="_blank" rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-[12px] rounded-full px-3 py-1 transition-colors hover:text-white"
                  style={{ color: C.mid, background: C.surface, border: `1px solid ${C.borderUp}` }}>
                  <ExternalLink size={11} /> LinkedIn
                </a>
              )}
              {candidate.last_activity_at && (
                <span className="inline-flex items-center gap-1.5 text-[12px] rounded-full px-3 py-1"
                  style={{ color: C.mid, background: C.surface, border: `1px solid ${C.borderUp}` }}>
                  <span className="w-1.5 h-1.5 rounded-full" style={{ background: C.teal }} />
                  {candidate.last_activity_label || "Last activity"} · {timeAgo(candidate.last_activity_at)}
                </span>
              )}
            </div>
          </div>
          {(score !== null || grade) && (
            <div className="flex items-center gap-3 flex-shrink-0">
              {score !== null && <ScoreRing score={score} size={76} stroke={5} fontSize={26} />}
              <div className="flex flex-col items-start gap-1.5">
                {grade && (
                  <span className="text-[16px] font-semibold rounded-md px-2.5 py-0.5"
                    style={{ color: gc.text, background: gc.bg, border: `1px solid ${gc.border}` }}>{grade}</span>
                )}
                <span className="text-[11px]" style={{ color: C.mid, letterSpacing: "0.08em" }}>FIT SCORE</span>
              </div>
            </div>
          )}
        </div>
        <StageTracker stage={candidate.pipeline_stage || "screening"} />
      </div>

      {/* ═══ TABS ═══ */}
      {!inhouse && <div className="flex gap-6 px-6" style={{ borderBottom: `1px solid ${C.border}` }}>
        {(["overview","market"] as const).map(t => (
          <button key={t} onClick={() => setTab(t)}
            className="py-3 text-[13px] font-medium outline-none transition-colors focus-visible:text-white"
            style={{
              color: tab===t ? C.white : C.lo,
              borderBottom: tab===t ? `2px solid ${C.teal}` : "2px solid transparent",
              marginBottom: -1,
            }}>
            {t==="market" ? "Market map" : "Overview"}
          </button>
        ))}
      </div>}

      {/* ═══ CONTENT ═══ */}
      <div className="px-6 pt-5 pb-12">
        {tab === "overview" && (
          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)] gap-3 items-start">

            {/* ── Left: the read ── */}
            <div className="flex flex-col gap-3 min-w-0">

              {/* Why they fit + watch-out */}
              <div className="rounded-xl overflow-hidden" style={{ background: C.surface, border: `1px solid ${C.border}` }}>
                <div className="px-[18px] py-4">
                  <Label>Why they fit</Label>
                  <p className="text-[15px] leading-relaxed" style={{ color: C.hi }}>
                    {candidate.assessment || <span style={{ color: C.lo }}>No assessment yet.</span>}
                  </p>
                </div>
                {candidate.gap_note && (
                  <div className="px-[18px] py-3"
                    style={{ background: "#1a1500", borderTop: `1px solid ${C.amberBd}`, borderLeft: `3px solid ${C.amber}` }}>
                    <Label color={C.amber}>Watch-out</Label>
                    <p className="text-[13px] leading-relaxed" style={{ color: "#e8d9b0" }}>{candidate.gap_note}</p>
                  </div>
                )}
              </div>

              {/* Notes */}
              <Card className="px-[18px] py-4">
                <div className="flex items-center justify-between mb-3">
                  <p className="text-[11px] font-semibold uppercase" style={{ color: C.teal, letterSpacing: "0.08em" }}>Notes</p>
                  {noteEntries.length > 0 && (
                    <span className="text-[12px]" style={{ color: C.mid }}>
                      {noteEntries.length} {noteEntries.length === 1 ? "entry" : "entries"}
                      {lastNoteAt
                        ? ` · last added ${timeAgo(lastNoteAt)}`
                        : " · no dates recorded yet"}
                    </span>
                  )}
                </div>

                {/* Composer */}
                <div className="flex items-end gap-2 rounded-[10px] p-1.5 pl-3 transition-colors"
                  style={{ background: C.bg, border: `1px solid ${noteFocus || newNote ? C.tealBd : C.borderUp}` }}>
                  <textarea
                    value={newNote}
                    onChange={e => setNewNote(e.target.value)}
                    onFocus={() => setNoteFocus(true)}
                    onBlur={() => setNoteFocus(false)}
                    onKeyDown={e => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) submitNote() }}
                    rows={noteFocus || newNote ? 3 : 1}
                    placeholder={noteEntries.length ? "Add another note…" : "Add a note…"}
                    className="flex-1 min-w-0 text-[13px] leading-relaxed bg-transparent outline-none resize-none py-1.5"
                    style={{ color: C.hi }} />
                  <button onClick={submitNote} disabled={noteSaving || !newNote.trim()}
                    className="text-[12px] px-3.5 py-1.5 rounded-lg font-semibold transition-all hover:opacity-80 disabled:opacity-40 flex-shrink-0"
                    style={{ background: C.tealDim, color: C.teal, border: `1px solid ${C.tealBd}` }}>
                    {noteSaving ? "Saving…" : "Add"}
                  </button>
                </div>
                {(noteError || noteFocus) && (
                  <p className="text-[11px] mt-1.5" style={{ color: noteError ? C.red : C.lo }}>
                    {noteError || "⌘ + Enter to save"}
                  </p>
                )}

                {/* Timeline — newest first */}
                {notesNewestFirst.length > 0 && (
                  <div className="mt-5">
                    {notesNewestFirst.map((entry, i) => {
                      const dt = entry.created_at ? new Date(entry.created_at) : null
                      const dateStr = dt ? dt.toLocaleDateString("en-GB", { day:"numeric", month:"short", year:"numeric" }) : ""
                      const timeStr = dt ? dt.toLocaleTimeString("en-GB", { hour:"2-digit", minute:"2-digit" }) : ""
                      const last = i === notesNewestFirst.length - 1
                      return (
                        <div key={i} className="flex gap-3">
                          <div className="flex flex-col items-center pt-[5px] flex-shrink-0">
                            <span className="w-2 h-2 rounded-full" style={{ background: i === 0 ? C.teal : C.tealBd }} />
                            {!last && <span className="w-px flex-1 mt-1.5" style={{ background: C.borderUp }} />}
                          </div>
                          <div className={`min-w-0 ${last ? "" : "pb-5"}`}>
                            <p className="text-[11px] mb-1" style={{ color: C.mid }}>
                              {dateStr
                                ? <>{dateStr} · {timeStr} <span style={{ color: C.lo }}>· {timeAgo(entry.created_at)}</span></>
                                : <span style={{ color: C.lo }}>Earlier note · saved before dates were recorded</span>}
                            </p>
                            <p className="text-[14px] leading-relaxed whitespace-pre-wrap" style={{ color: C.hi }}>{entry.text}</p>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}
              </Card>
            </div>

            {/* ── Right: actions ── */}
            <div className="flex flex-col gap-3 min-w-0">

              {/* Client CV */}
              <Card className="p-4">
                <Label>{inhouse ? "Hiring manager CV" : "Client CV"}</Label>
                <FormatCV candidateId={id}
                  hasCV={(candidate.cv_text || "").trim().length >= 50}
                  projectId={candidate.project_id} />
              </Card>

              {/* Pitch bullets */}
              <Card className="p-4">
                <div className="flex items-center justify-between">
                  <p className="text-[11px] font-semibold uppercase" style={{ color: C.teal, letterSpacing: "0.08em" }}>Pitch bullets</p>
                  <button onClick={handleGenPitch} disabled={genPitch}
                    className="flex items-center gap-1 text-[12px] font-medium transition-opacity hover:opacity-70 disabled:opacity-50"
                    style={{ color: C.teal }}>
                    <Zap size={12} />
                    {genPitch ? "Generating…" : pitchBullets.length ? "Regenerate" : "Generate"}
                  </button>
                </div>
                {pitchBullets.length > 0 ? (
                  <ul className="space-y-3 mt-3">
                    {pitchBullets.map((b,i) => (
                      <li key={i} className="flex gap-2.5 text-[13px] leading-relaxed" style={{ color: C.hi }}>
                        <span className="flex-shrink-0 w-[5px] h-[5px] rounded-full mt-[8px]" style={{ background: C.teal }} />
                        {b}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-[12px] mt-1.5 leading-relaxed" style={{ color: C.mid }}>Three tailored bullets from the CV.</p>
                )}
              </Card>

              {/* Other projects */}
              <Card className="p-4">
                <div className="flex items-center justify-between">
                  <p className="text-[11px] font-semibold uppercase" style={{ color: C.teal, letterSpacing: "0.08em" }}>Other projects</p>
                  {crossProjects.length === 0 && <span className="text-[12px]" style={{ color: C.mid }}>Only this one</span>}
                </div>
                {crossProjects.length > 0 && (
                  <div className="space-y-1 mt-2.5">
                    {crossProjects.map(cp => {
                      const cpStageColors = { screening:"#7dd3fc", contacted:"#a5b4fc", interview:"#fcd34d", offer:"#86efac", placed:C.teal }
                      const stColor = cpStageColors[cp.pipeline_stage as keyof typeof cpStageColors] || C.mid
                      return (
                        <a key={cp.project_id} href={`/project/${cp.project_id}`}
                          className="flex items-center gap-2 group py-1.5 px-2 rounded-lg transition-colors hover:bg-white/4"
                          style={{ marginLeft: -8, marginRight: -8 }}>
                          <Briefcase size={12} style={{ color: C.lo, flexShrink: 0 }} />
                          <span className="flex-1 min-w-0 text-[13px] truncate transition-colors group-hover:text-white"
                            style={{ color: C.hi }}>{cp.project_title}</span>
                          <div className="flex items-center gap-1.5 flex-shrink-0">
                            {cp.score != null && (
                              <span className="text-[12px] font-semibold tabular-nums"
                                style={{ color: scoreColor(cp.score) }}>{cp.score}</span>
                            )}
                            <span className="text-[10px] font-semibold uppercase tracking-wide px-1.5 py-0.5 rounded-full"
                              style={{ color: stColor, background: `${stColor}18` }}>
                              {cp.pipeline_stage}
                            </span>
                          </div>
                        </a>
                      )
                    })}
                  </div>
                )}
              </Card>
            </div>
          </div>
        )}

        {tab === "market" && !inhouse && (
          <div className="max-w-3xl">
            {mmError && <p className="text-[12px] mb-3" style={{ color: C.red }}>{mmError}</p>}

            {!mmDone && !mmRunning && (
              <Card className="p-8 text-center">
                <p className="text-[11px] font-semibold uppercase mb-2" style={{ color: C.teal, letterSpacing: "0.08em" }}>Market map</p>
                <p className="text-[18px] font-medium text-white">See which live roles fit this candidate</p>
                <p className="text-[13px] mt-1.5 mb-5" style={{ color: C.mid }}>Scans job boards and scores each role against their CV.</p>
                <button onClick={runMarketMap}
                  className="text-[13px] font-semibold px-5 py-2.5 rounded-lg transition-all hover:opacity-80"
                  style={{ background: C.tealDim, color: C.teal, border: `1px solid ${C.tealBd}` }}>
                  Run market map scan
                </button>
                {!access.hasPlan && access.triesLeft("market_map") !== null && (
                  <p className="text-[11px] mt-3" style={{ color: C.lo }}>
                    {access.locked("market_map")
                      ? "Part of the monthly plans."
                      : `${access.triesLeft("market_map")} free ${access.triesLeft("market_map") === 1 ? "try" : "tries"} left, then a monthly plan.`}
                  </p>
                )}
              </Card>
            )}

            {mmRunning && (
              <Card className="p-5">
                <p className="text-[11px] font-semibold uppercase mb-3" style={{ color: C.teal, letterSpacing: "0.08em" }}>Scanning</p>
                {mmLog.map((l, i) => <p key={i} className="text-[12px] mb-1.5 leading-snug" style={{ color: C.mid }}>{l}</p>)}
                <div className="flex items-center gap-2 mt-3">
                  <span className="w-1.5 h-1.5 rounded-full animate-pulse" style={{ background: C.teal }} />
                  <span className="text-[12px]" style={{ color: C.lo }}>This can take a few minutes. You&apos;ll get a notification when it&apos;s ready.</span>
                </div>
              </Card>
            )}

            {mmDone && mmResults.length === 0 && (
              <Card className="p-6">
                <p className="text-[14px] text-white font-medium">No matching roles found</p>
                <p className="text-[12px] mt-1" style={{ color: C.mid }}>Try running the scan again.</p>
              </Card>
            )}

            {mmResults.length > 0 && (() => {
              const ranked = mmResults.map((job, i) => ({ job, i })).sort((a, b) => (b.job.fit_score ?? 0) - (a.job.fit_score ?? 0))
              const strong = mmResults.filter(j => (j.fit_score ?? 0) >= 75).length
              const good   = mmResults.filter(j => (j.fit_score ?? 0) >= 55 && (j.fit_score ?? 0) < 75).length
              const companies = new Set(mmResults.map(j => (j.company || "").trim().toLowerCase()).filter(Boolean)).size
              const scanned = candidate.market_map_updated_at
                ? new Date(candidate.market_map_updated_at).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })
                : ""
              return (
                <>
                  {/* Summary header */}
                  <div className="flex items-end justify-between gap-4 mb-4 flex-wrap">
                    <div>
                      <p className="text-[11px] font-semibold uppercase mb-1.5" style={{ color: C.teal, letterSpacing: "0.08em" }}>Market map</p>
                      <p className="text-[20px] font-medium text-white leading-tight">
                        {mmResults.length} live {mmResults.length === 1 ? "role matches" : "roles match"} this candidate
                      </p>
                      {scanned && <p className="text-[12px] mt-1" style={{ color: C.mid }}>Scanned {scanned}</p>}
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0">
                      {mmShareUrl ? (
                        <>
                          <span className="text-[12px] truncate max-w-[180px] rounded-lg px-3 py-1.5"
                            style={{ color: C.mid, background: C.surface, border: `1px solid ${C.borderUp}` }}>{mmShareUrl}</span>
                          <button onClick={() => { navigator.clipboard.writeText(mmShareUrl); setMmShareCopied(true); setTimeout(() => setMmShareCopied(false), 2000) }}
                            className="text-[12px] font-medium px-3 py-1.5 rounded-lg"
                            style={{ background: C.tealDim, color: C.teal, border: `1px solid ${C.tealBd}` }}>
                            {mmShareCopied ? "Copied" : "Copy link"}
                          </button>
                        </>
                      ) : (
                        <button onClick={shareResults} disabled={mmSharing}
                          className="flex items-center gap-1.5 text-[12px] font-medium px-3 py-1.5 rounded-lg transition-all hover:opacity-80 disabled:opacity-50"
                          style={{ background: C.tealDim, color: C.teal, border: `1px solid ${C.tealBd}` }}>
                          <Link2 size={13} /> {mmSharing ? "Creating link…" : "Share results"}
                        </button>
                      )}
                      <button onClick={runMarketMap} disabled={mmRunning}
                        className="flex items-center gap-1.5 text-[12px] font-medium px-3 py-1.5 rounded-lg transition-all hover:bg-white/5"
                        style={{ color: C.hi, border: `1px solid ${C.borderUp}` }}>
                        <RefreshCw size={13} /> Re-run
                      </button>
                    </div>
                  </div>
                  {mmShareError && <p className="text-[12px] mb-3" style={{ color: C.red }}>{mmShareError}</p>}
                  {mmShareUrl && <p className="text-[11px] mb-3" style={{ color: C.lo }}>A copy of this link was emailed to you.</p>}

                  {/* Counts */}
                  <div className="grid grid-cols-3 gap-2.5 mb-4">
                    {[
                      { label: "STRONG MATCHES", value: strong, note: "Score 75 and above", color: C.green },
                      { label: "GOOD MATCHES", value: good, note: "Score 55 to 74", color: C.hi },
                      { label: "COMPANIES", value: companies, note: "Hiring right now", color: C.hi },
                    ].map(s => (
                      <div key={s.label} className="rounded-xl px-3.5 py-3" style={{ background: C.surface, border: `1px solid ${C.border}` }}>
                        <p className="text-[11px]" style={{ color: C.mid, letterSpacing: "0.06em" }}>{s.label}</p>
                        <p className="text-[26px] font-medium leading-tight mt-0.5 tabular-nums" style={{ color: s.color }}>{s.value}</p>
                        <p className="text-[11px]" style={{ color: C.lo }}>{s.note}</p>
                      </div>
                    ))}
                  </div>

                  {/* Ranked roles */}
                  <div className="flex flex-col gap-2.5">
                    {ranked.map(({ job, i }, rank) => {
                      const top = rank === 0 && (job.fit_score ?? 0) >= 75
                      return (
                        <div key={i} className="rounded-xl overflow-hidden"
                          style={{ background: C.surface, border: `1px solid ${top ? C.greenBd : C.border}` }}>
                          <div className="flex gap-4 px-4 py-3.5">
                            <ScoreRing score={job.fit_score ?? 0} size={52} stroke={4} fontSize={16} />
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="text-[15px] font-medium text-white">{job.role}</span>
                                {top && (
                                  <span className="text-[10px] rounded-full px-2 py-0.5"
                                    style={{ color: C.green, background: C.greenDim, border: `1px solid ${C.greenBd}`, letterSpacing: "0.06em" }}>TOP MATCH</span>
                                )}
                              </div>
                              <p className="text-[12px] mt-0.5" style={{ color: C.mid }}>
                                {job.company}
                                {job.salary && <span className="ml-2" style={{ color: C.teal }}>{job.salary}</span>}
                              </p>
                              {job.reason && <p className="text-[13px] leading-relaxed mt-2" style={{ color: "#cbd5e1" }}>{job.reason}</p>}
                              <div className="flex items-center gap-4 mt-2.5 text-[12px]">
                                <a href={job.url} target="_blank" rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 transition-colors hover:text-white" style={{ color: C.mid }}>
                                  <ExternalLink size={12} /> View job
                                </a>
                                <button onClick={() => draftEmail(i)}
                                  className="inline-flex items-center gap-1 transition-opacity hover:opacity-70" style={{ color: C.teal }}>
                                  <Mail size={12} /> Draft email
                                </button>
                              </div>
                            </div>
                          </div>
                          {mmEmailIdx === i && (
                            <div className="px-4 py-3" style={{ background: C.bg, borderTop: `1px solid ${C.border}` }}>
                              <p className="text-[11px] mb-1.5" style={{ color: C.mid, letterSpacing: "0.06em" }}>EMAIL DRAFT</p>
                              {mmEmailLoading
                                ? <span className="text-[12px]" style={{ color: C.lo }}>Drafting…</span>
                                : <>
                                    <p className="text-[13px] whitespace-pre-wrap leading-relaxed" style={{ color: "#cbd5e1" }}>{mmEmail}</p>
                                    <div className="mt-3 flex gap-2">
                                      <button onClick={() => { navigator.clipboard.writeText(mmEmail); setMmEmailCopied(true); setTimeout(() => setMmEmailCopied(false), 2000) }}
                                        className="text-[12px] px-3 py-1.5 rounded-lg"
                                        style={{ background: C.tealDim, color: C.teal, border: `1px solid ${C.tealBd}` }}>
                                        {mmEmailCopied ? "Copied" : "Copy"}
                                      </button>
                                      <a href={`mailto:${encodeURIComponent(candidate.email || "")}?subject=${encodeURIComponent(`${job.role || "Opportunity"} at ${job.company || ""}`)}&body=${encodeURIComponent(mmEmail)}`}
                                        className="text-[12px] px-3 py-1.5 rounded-lg"
                                        style={{ background: C.surfaceUp, color: C.hi, border: `1px solid ${C.borderUp}`, textDecoration: "none" }}>
                                        Open in mail
                                      </a>
                                    </div>
                                  </>}
                            </div>
                          )}
                        </div>
                      )
                    })}
                  </div>
                </>
              )
            })()}
          </div>
        )}
      </div>
      </div>

      {/* ═══ CV OVERLAY ═══ */}
      {cvOpen && candidate.cv_text && (
        <div className="fixed inset-0 z-50 flex flex-col" style={{ background: "#080808" }}>
          <div className="flex items-center justify-between px-6 py-4 flex-shrink-0"
            style={{ borderBottom: `1px solid ${C.border}` }}>
            <div>
              <p className="text-[14px] font-semibold" style={{color:C.white}}>{candidate.name} — CV</p>
              <p className="text-[10px] mt-0.5" style={{color:C.mute}}>Sensitive data hidden: DOB, ID numbers, home address</p>
            </div>
            <button onClick={() => setCvOpen(false)}
              className="w-8 h-8 flex items-center justify-center rounded-lg transition-all hover:bg-white/5">
              <X size={15} style={{color:C.lo}} />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto p-6">
            <pre className="text-[12px] whitespace-pre-wrap leading-[1.7] max-w-2xl mx-auto rounded-xl p-6"
              style={{ color: C.mid, background: C.surface, border: `1px solid ${C.border}` }}>
              {scrubPII(candidate.cv_text)}
            </pre>
          </div>
        </div>
      )}

    </div>
  )
}
