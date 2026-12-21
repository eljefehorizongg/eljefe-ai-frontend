"use client"
import { useEffect, useState, useRef, Fragment } from "react"
import { useRouter } from "next/navigation"
import {
  getCandidate, CandidateDetail, startMarketMap, pollMarketMap, MarketJob,
  updateCandidateName, updateCandidateContactInfo,
  getCrossProjects, CrossProject, generatePitch,
  appendCandidateNote, parseNotes, NoteEntry,
  shareMarketMap, draftCandidateMarketEmail,
} from "@/lib/api"
import FormatCV from "./FormatCV"
import { ArrowLeft, Mail, Phone, ExternalLink, FileText, X, Pencil, Check, Briefcase, Zap } from "lucide-react"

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
  lo:        "#475569",
  mute:      "#2a3a4a",
  teal:      "#81e4c4",
  tealDim:   "#0d2e22",
  tealBd:    "#1a5c40",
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
  return s >= 75 ? C.teal : s >= 55 ? C.amber : C.red
}

function gradeColors(g: string) {
  if (g === "A") return { bg: C.tealDim, text: C.teal, border: C.tealBd }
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
function ScoreRing({ score }: { score: number }) {
  const size = 52, stroke = 5, r = (size - stroke) / 2
  const circ = 2 * Math.PI * r
  const pct  = Math.min(100, Math.max(0, score)) / 100
  const col  = scoreColor(score)
  return (
    <div className="relative flex-shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} style={{ transform: "rotate(-90deg)" }}>
        <circle cx={size/2} cy={size/2} r={r} fill="none" stroke={C.border} strokeWidth={stroke} />
        <circle cx={size/2} cy={size/2} r={r} fill="none" stroke={col} strokeWidth={stroke}
          strokeDasharray={circ} strokeDashoffset={circ * (1 - pct)} strokeLinecap="round" />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center text-[13px] font-bold tabular-nums"
        style={{ color: col }}>{score}</span>
    </div>
  )
}

function PipelineStepper({ stage }: { stage: string }) {
  const idx = STAGES.indexOf(stage?.toLowerCase())
  return (
    <div className="flex w-full" style={{ gap: 2 }}>
      {STAGES.map((s, i) => {
        const isActive = i === idx
        const isPast   = i < idx
        const arrow    = "12px"
        const clipPath = i === 0
          ? `polygon(0 0, calc(100% - ${arrow}) 0, 100% 50%, calc(100% - ${arrow}) 100%, 0 100%)`
          : `polygon(0 0, calc(100% - ${arrow}) 0, 100% 50%, calc(100% - ${arrow}) 100%, 0 100%, ${arrow} 50%)`
        const bg    = isActive ? C.teal : isPast ? "#0d2e22" : C.surface
        const color = isActive ? "#0a0a0a" : isPast ? C.teal : C.lo
        const border = isActive ? "none" : `1px solid ${isPast ? C.tealBd : C.border}`
        return (
          <div key={s} className="flex-1 flex items-center justify-center transition-all"
            style={{ clipPath, background: bg, border, height: 32, minWidth: 0 }}>
            <span className="text-[10px] font-bold tracking-wide capitalize truncate px-2"
              style={{ color }}>
              {STAGE_LABEL[s]}
            </span>
          </div>
        )
      })}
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

function Label({ children }: { children: React.ReactNode }) {
  return (
    <p className="text-[9px] font-black tracking-[0.2em] uppercase mb-3"
      style={{ color: C.teal, letterSpacing: "0.18em" }}>{children}</p>
  )
}

function Body({ children, secondary = false }: { children: React.ReactNode; secondary?: boolean }) {
  return <p className="text-[13px] leading-relaxed" style={{ color: secondary ? C.mid : C.hi }}>{children}</p>
}

// ── Main component ────────────────────────────────────────────────────────────
export default function CandidateProfile({ id }: { id: string }) {
  const router = useRouter()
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
      setMmError(err instanceof Error ? err.message : "The scan could not start.")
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
  const stageIdx = STAGES.indexOf((candidate.pipeline_stage||"screening").toLowerCase())

  return (
    <div className="min-h-screen" style={{ background: C.bg, color: C.hi, fontFamily: "system-ui,-apple-system,sans-serif" }}>

      {/* ═══ TOP NAV ═══ */}
      <div className="sticky top-0 z-20 flex items-center gap-3 px-6 py-3"
        style={{ background: `${C.bg}f0`, backdropFilter:"blur(12px)", borderBottom:`1px solid ${C.border}` }}>
        <button onClick={() => router.back()}
          className="w-8 h-8 flex items-center justify-center rounded-lg transition-all hover:bg-white/5 flex-shrink-0">
          <ArrowLeft size={15} style={{ color: C.lo }} />
        </button>
        <div className="flex-1 min-w-0 flex items-center gap-3">
          {/* Avatar */}
          <div className="w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0 text-[12px] font-bold"
            style={{ background: `linear-gradient(135deg, ${C.tealDim}, #0a1f30)`,
              border: `1px solid ${C.tealBd}`, color: C.teal }}>
            {initials(candidate.name)}
          </div>
          <div className="min-w-0">
            <EditableField value={candidate.name} placeholder="Candidate name"
              className="text-[16px] font-semibold text-white"
              onSave={async v => { await updateCandidateName(id, v); setCandidate(c => c ? {...c, name:v} : c) }}
            />
          </div>
        </div>
        {/* Score ring + grade + CV */}
        <div className="flex items-center gap-3 flex-shrink-0">
          {candidate.cv_text && (
            <button onClick={() => setCvOpen(true)} title="Preview CV"
              className="w-8 h-8 flex items-center justify-center rounded-lg transition-all hover:bg-white/5">
              <FileText size={14} style={{ color: C.lo }} />
            </button>
          )}
          {score !== null && <ScoreRing score={score} />}
          {grade && (
            <div className="text-center">
              <span className="text-[20px] font-black leading-none" style={{ color: gc.text }}>{grade}</span>
            </div>
          )}
        </div>
      </div>

      {/* ═══ IDENTITY STRIP ═══ */}
      <div className="px-6 py-4" style={{ borderBottom: `1px solid ${C.border}` }}>
        {/* Contact row */}
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 mb-4">
          <span className="flex items-center gap-1.5 text-[12px]" style={{ color: C.mid }}>
            <Mail size={11} style={{ color: C.lo }} />
            <EditableField value={candidate.email||""} placeholder="Add email" className="text-[12px]"
              onSave={async v => { await updateCandidateContactInfo(id, v||null, candidate.phone||null); setCandidate(c => c?{...c,email:v||null}:c) }} />
          </span>
          <span className="flex items-center gap-1.5 text-[12px]" style={{ color: C.mid }}>
            <Phone size={11} style={{ color: C.lo }} />
            <EditableField value={candidate.phone||""} placeholder="Add phone" className="text-[12px]"
              onSave={async v => { await updateCandidateContactInfo(id, candidate.email||null, v||null); setCandidate(c => c?{...c,phone:v||null}:c) }} />
          </span>
          {candidate.linkedin_url && (
            <a href={candidate.linkedin_url} target="_blank" rel="noopener noreferrer"
              className="flex items-center gap-1 text-[12px] transition-colors hover:opacity-80"
              style={{ color: C.lo }}>
              <ExternalLink size={10} /> LinkedIn
            </a>
          )}
          {candidate.last_activity_at && (
            <span className="flex items-center gap-1.5 text-[11px]" style={{ color: C.mute }}>
              <span className="w-1.5 h-1.5 rounded-full" style={{ background: C.tealBd }} />
              {candidate.last_activity_label || "Last activity"} · {timeAgo(candidate.last_activity_at)}
            </span>
          )}
        </div>
        {/* Pipeline stepper */}
        <PipelineStepper stage={candidate.pipeline_stage || "screening"} />
      </div>

      {/* ═══ TABS ═══ */}
      <div className="flex px-6 mt-0.5" style={{ borderBottom: `1px solid ${C.border}` }}>
        {(["overview","market"] as const).map(t => (
          <button key={t} onClick={() => setTab(t)}
            className="px-4 py-3 text-[12px] font-semibold capitalize transition-colors"
            style={{
              color: tab===t ? C.white : C.lo,
              borderBottom: tab===t ? `2px solid ${C.teal}` : "2px solid transparent",
            }}>
            {t==="market" ? "Market Map" : "Overview"}
          </button>
        ))}
      </div>

      {/* ═══ CONTENT ═══ */}
      <div className="p-6">
        {tab === "overview" && (
          <div className="grid gap-4" style={{ gridTemplateColumns: "1fr 1fr", gridTemplateRows: "auto auto auto" }}>

            {/* Row 1 left: Assessment */}
            <Card accentColor={C.teal} className="p-4">
              <Label>Assessment</Label>
              <Body>{candidate.assessment || <span style={{color:C.mute}}>No assessment yet.</span>}</Body>
            </Card>

            {/* Row 1 right: Pitch */}
            <Card accentColor={pitchBullets.length ? C.teal : C.border} className="p-4 flex flex-col">
              <Label>Pitch Bullets</Label>
              {pitchBullets.length > 0 ? (
                <ul className="space-y-3 flex-1">
                  {pitchBullets.map((b,i) => (
                    <li key={i} className="flex gap-2.5 text-[12px] leading-relaxed" style={{ color: C.hi }}>
                      <span className="flex-shrink-0 w-[5px] h-[5px] rounded-full mt-[7px]"
                        style={{ background: C.teal }} />
                      {b}
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="flex-1 flex flex-col items-center justify-center gap-3 py-6"
                  style={{ border: `1px dashed ${C.border}`, borderRadius: 8 }}>
                  <p className="text-[11px] text-center" style={{ color: C.lo }}>
                    Generate 3 tailored pitch bullets<br />from this candidate&apos;s CV
                  </p>
                  <button onClick={handleGenPitch} disabled={genPitch}
                    className="flex items-center gap-1.5 text-[11px] font-semibold px-3 py-1.5 rounded-lg transition-all hover:opacity-80"
                    style={{ background: C.tealDim, color: C.teal, border: `1px solid ${C.tealBd}` }}>
                    <Zap size={11} />
                    {genPitch ? "Generating…" : "Generate pitch"}
                  </button>
                </div>
              )}
            </Card>

            {/* Row 2 left: Gaps */}
            <Card accentColor={C.amber} className="p-4">
              <Label>Gaps</Label>
              <Body secondary>{candidate.gap_note || <span style={{color:C.mute}}>No gaps noted.</span>}</Body>
            </Card>

            {/* Row 2 right: In Other Projects */}
            <Card className="p-4">
              <Label>Also In Projects</Label>
              {crossProjects.length === 0 ? (
                <p className="text-[12px]" style={{ color: C.mute }}>Only in this project</p>
              ) : (
                <div className="space-y-2.5">
                  {crossProjects.map(cp => {
                    const cpStageColors = { screening:"#7dd3fc", contacted:"#a5b4fc", interview:"#fcd34d", offer:"#86efac", placed:C.teal }
                    const stColor = cpStageColors[cp.pipeline_stage as keyof typeof cpStageColors] || C.mid
                    return (
                      <a key={cp.project_id} href={`/project/${cp.project_id}`}
                        className="flex items-center gap-2 group py-1.5 px-2 rounded-lg transition-colors hover:bg-white/4"
                        style={{ marginLeft: -8, marginRight: -8 }}>
                        <Briefcase size={11} style={{ color: C.lo, flexShrink: 0 }} />
                        <span className="flex-1 min-w-0 text-[12px] truncate transition-colors group-hover:text-white"
                          style={{ color: C.mid }}>{cp.project_title}</span>
                        <div className="flex items-center gap-1.5 flex-shrink-0">
                          {cp.score != null && (
                            <span className="text-[11px] font-bold tabular-nums"
                              style={{ color: scoreColor(cp.score) }}>{cp.score}</span>
                          )}
                          <span className="text-[9px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded-full"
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

            {/* Client CV: Sell-in / Full */}
            <Card className="p-4 col-span-2">
              <Label>Client CV</Label>
              <FormatCV candidateId={id} candidateName={candidate.name}
                hasCV={(candidate.cv_text || "").trim().length >= 50}
                projectId={candidate.project_id} />
            </Card>

            {/* Row 3: Notes full width */}
            <Card className="p-4 col-span-2">
              <Label>Notes</Label>

              {/* Feed of existing notes — newest first */}
              {noteEntries.length > 0 && (
                <div className="mb-4 space-y-0">
                  {[...noteEntries].reverse().map((entry, i) => {
                    const dt = entry.created_at ? new Date(entry.created_at) : null
                    const dateStr = dt ? dt.toLocaleDateString("en-GB", { day:"numeric", month:"short", year:"numeric" }) : ""
                    const timeStr = dt ? dt.toLocaleTimeString("en-GB", { hour:"2-digit", minute:"2-digit" }) : ""
                    return (
                      <div key={i} className={i < noteEntries.length - 1 ? "pb-3 mb-3" : ""}
                        style={{ borderBottom: i < noteEntries.length - 1 ? `1px solid ${C.border}` : "none" }}>
                        {dateStr && (
                          <p className="text-[10px] font-semibold mb-1" style={{ color: C.lo }}>
                            {dateStr} · {timeStr}
                          </p>
                        )}
                        <p className="text-[13px] leading-relaxed whitespace-pre-wrap" style={{ color: C.hi }}>
                          {entry.text}
                        </p>
                      </div>
                    )
                  })}
                </div>
              )}

              {/* Add new note */}
              <div className="rounded-lg overflow-hidden" style={{ border: `1px solid ${C.borderUp}` }}>
                <textarea
                  value={newNote}
                  onChange={e => setNewNote(e.target.value)}
                  onKeyDown={e => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) submitNote() }}
                  rows={3}
                  placeholder={noteEntries.length ? "Add another note…" : "Add a note…"}
                  className="w-full text-[13px] leading-relaxed bg-transparent outline-none resize-none p-3"
                  style={{ color: C.hi, background: C.bg }} />
                <div className="flex items-center justify-between px-3 py-2"
                  style={{ borderTop: `1px solid ${C.border}`, background: C.surface }}>
                  <span className="text-[10px]" style={{ color: noteError ? C.red : C.mute }}>
                    {noteError || "⌘ + Enter to save"}
                  </span>
                  <button onClick={submitNote} disabled={noteSaving || !newNote.trim()}
                    className="text-[11px] px-3 py-1 rounded-lg font-semibold transition-all hover:opacity-80 disabled:opacity-30"
                    style={{ background: C.tealDim, color: C.teal, border: `1px solid ${C.tealBd}` }}>
                    {noteSaving ? "Saving…" : "Add note"}
                  </button>
                </div>
              </div>
            </Card>

          </div>
        )}

        {tab === "market" && (
          <div className="max-w-2xl space-y-3">
            {mmError && <p className="text-[12px]" style={{color:C.red}}>{mmError}</p>}
            {!mmDone && !mmRunning && (
              <button onClick={runMarketMap}
                className="w-full py-3 rounded-xl text-[13px] font-semibold transition-all hover:opacity-80"
                style={{ background: C.tealDim, color: C.teal, border: `1px solid ${C.tealBd}` }}>
                🗺 Run market map scan
              </button>
            )}
            {mmRunning && (
              <Card className="p-4">
                {mmLog.map((l,i) => <p key={i} className="text-[11px] mb-1 leading-snug" style={{color:C.lo}}>{l}</p>)}
                <div className="flex items-center gap-2 mt-2">
                  <span className="w-1 h-1 rounded-full animate-pulse" style={{background:C.teal}} />
                  <span className="text-[10px]" style={{color:C.mute}}>Scanning…</span>
                </div>
              </Card>
            )}
            {mmDone && mmResults.length===0 && <p className="text-[12px]" style={{color:C.lo}}>No matching roles found.</p>}
            {mmResults.map((job,i) => (
              <Card key={i} className="p-4 flex gap-3">
                <span className="flex-shrink-0 text-[14px] font-black tabular-nums mt-0.5"
                  style={{ color: scoreColor(job.fit_score) }}>{job.fit_score}</span>
                <div className="flex-1 min-w-0">
                  <p className="text-[13px] font-semibold" style={{color:C.white}}>{job.role}</p>
                  <p className="text-[11px] mt-0.5" style={{color:C.lo}}>
                    {job.company}
                    {job.salary && <span className="ml-1.5" style={{color:C.teal}}>{job.salary}</span>}
                  </p>
                  {job.reason && <p className="text-[11px] mt-1 leading-snug" style={{color:C.lo}}>{job.reason}</p>}
                  <a href={job.url} target="_blank" rel="noopener noreferrer"
                    className="mt-1.5 inline-flex items-center gap-1 text-[10px] transition-colors hover:opacity-80"
                    style={{color:C.mute}}>
                    View job <ExternalLink size={9} />
                  </a>
                  <button onClick={() => draftEmail(i)}
                    className="mt-1.5 ml-3 inline-flex items-center text-[10px] transition-colors hover:opacity-80"
                    style={{color:C.teal}}>
                    Draft email
                  </button>
                  {mmEmailIdx === i && (
                    <div className="mt-2 rounded-lg p-3" style={{ background: C.bg, border: `1px solid ${C.borderUp}` }}>
                      {mmEmailLoading
                        ? <span className="text-[10px]" style={{color:C.lo}}>Drafting…</span>
                        : <>
                            <p className="text-[11px] whitespace-pre-wrap leading-relaxed" style={{color:C.mid}}>{mmEmail}</p>
                            <div className="mt-2 flex gap-2">
                              <button onClick={() => { navigator.clipboard.writeText(mmEmail); setMmEmailCopied(true); setTimeout(() => setMmEmailCopied(false), 2000) }}
                                className="text-[10px] px-2 py-1 rounded-lg"
                                style={{ background: C.tealDim, color: mmEmailCopied ? C.teal : C.mid, border: `1px solid ${C.tealBd}` }}>
                                {mmEmailCopied ? "Copied!" : "Copy"}
                              </button>
                              <a href={`mailto:${encodeURIComponent(candidate.email || "")}?subject=${encodeURIComponent(`${job.role || "Opportunity"} at ${job.company || ""}`)}&body=${encodeURIComponent(mmEmail)}`}
                                className="text-[10px] px-2 py-1 rounded-lg"
                                style={{ background: C.tealDim, color: C.teal, border: `1px solid ${C.tealBd}`, textDecoration: "none" }}>
                                Send ↗
                              </a>
                            </div>
                          </>}
                    </div>
                  )}
                </div>
              </Card>
            ))}
            {mmResults.length > 0 && (
              <Card className="p-3">
                {mmShareUrl ? (
                  <div className="flex items-center gap-2">
                    <input readOnly value={mmShareUrl} className="flex-1 text-[11px] bg-transparent truncate outline-none" style={{color:C.lo}} />
                    <button onClick={() => { navigator.clipboard.writeText(mmShareUrl); setMmShareCopied(true); setTimeout(() => setMmShareCopied(false), 2000) }}
                      className="text-[10px] px-2 py-1 rounded-lg flex-shrink-0"
                      style={{ background: C.tealDim, color: mmShareCopied ? C.teal : C.mid, border: `1px solid ${C.tealBd}` }}>
                      {mmShareCopied ? "Copied!" : "Copy link"}
                    </button>
                  </div>
                ) : (
                  <button onClick={shareResults} disabled={mmSharing}
                    className="w-full text-[11px] py-1.5 rounded-lg font-semibold transition-all hover:opacity-80 disabled:opacity-50"
                    style={{ background: C.tealDim, color: C.teal, border: `1px solid ${C.tealBd}` }}>
                    {mmSharing ? "Creating link…" : "🔗 Share results (emails you a link)"}
                  </button>
                )}
                {mmShareError && <p className="text-[10px] mt-1.5" style={{color:C.red}}>{mmShareError}</p>}
              </Card>
            )}
            {mmDone && (
              <button onClick={runMarketMap} className="text-[11px] transition-colors hover:opacity-70"
                style={{color:C.mute}}>Re-run scan</button>
            )}
          </div>
        )}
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
            <pre className="text-[12px] whitespace-pre-wrap leading-[1.7] font-mono max-w-2xl mx-auto rounded-xl p-6"
              style={{ color: C.mid, background: C.surface, border: `1px solid ${C.border}` }}>
              {scrubPII(candidate.cv_text)}
            </pre>
          </div>
        </div>
      )}

    </div>
  )
}
