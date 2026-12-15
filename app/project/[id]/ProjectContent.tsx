"use client"
import React, { useEffect, useState, useCallback } from "react"
import { useParams, useRouter } from "next/navigation"
import { useDropzone } from "react-dropzone"
import { supabase } from "@/lib/supabase"
import { getProject, screenCV, getSuggestions, rescreenSuggestion, Suggestion, updateProject, markCandidateStatus, moveCandidateStage, updateCandidateFeedback, updateCandidateNotes, updateCandidateContactInfo, formatCV, CVData, previewSimilarCandidates, PreviewCandidate, screenTalentPoolEntry, createShareLink, getShareComments, ShareComment, ShareLink, startMarketMap, pollMarketMap, draftMarketEmail, shareMarketMap, MarketJob } from "@/lib/api"
import { ArrowLeft, FileText, Share2, Copy, Check, MessageSquare, X as XIcon } from "lucide-react"
import Link from "next/link"

interface InterviewFeedback {
  round?: string; outcome?: string; reason?: string; notes?: string
}
interface Candidate {
  id: string; name: string; score: number; grade: string
  assessment: string; gap_note: string | null; skills: string[]
  pitch_bullets: string[] | null; source: string
  contacted_at?: string | null; contacted_type?: string | null
  linkedin_url?: string | null
  pipeline_stage?: string | null
  email?: string | null; phone?: string | null
  flagged_inactive?: boolean
  interview_feedback?: InterviewFeedback | null
  candidate_notes?: string | null
  last_activity_at?: string | null
  last_activity_label?: string | null
}
interface Project {
  id: string; title: string; jd_text: string; hiring_manager_notes: string
  role_category?: string | null; location?: string | null; industry?: string | null; salary_band?: string | null
}

const GRADE = {
  A: { label: "Strong Fit", color: "#4ade80",  bg: "rgba(74,222,128,0.10)",  border: "rgba(74,222,128,0.28)",  ring: "rgba(74,222,128,0.18)"  },
  B: { label: "Consider",   color: "#fbbf24",  bg: "rgba(251,191,36,0.10)",  border: "rgba(251,191,36,0.28)",  ring: "rgba(251,191,36,0.14)"  },
  C: { label: "Pass",       color: "#64748b",  bg: "rgba(100,116,139,0.10)", border: "rgba(100,116,139,0.26)", ring: "rgba(100,116,139,0.10)" },
} as const
type GradeKey = keyof typeof GRADE
function g(grade: string) { return GRADE[(grade as GradeKey)] ?? GRADE.C }

function timeAgo(iso: string | null | undefined): string | null {
  if (!iso) return null
  const diff = Date.now() - new Date(iso).getTime()
  const mins = Math.floor(diff / 60000)
  if (mins < 60) return `${mins}m ago`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `${hrs}h ago`
  const days = Math.floor(hrs / 24)
  if (days < 30) return `${days}d ago`
  const months = Math.floor(days / 30)
  return `${months}mo ago`
}

type PipelineStage = "screening" | "contacted" | "interview" | "offer" | "placed"
function getStage(c: Candidate): PipelineStage {
  if (c.pipeline_stage && ["screening","contacted","interview","offer","placed"].includes(c.pipeline_stage)) {
    return c.pipeline_stage as PipelineStage
  }
  if (c.contacted_type === "placed") return "placed"
  if (c.contacted_at) return "contacted"
  return "screening"
}

const LinkedInIcon = () => (
  <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" className="text-[#0a66c2]">
    <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 01-2.063-2.065 2.064 2.064 0 112.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/>
  </svg>
)

export default function ProjectContent() {
  const { id }  = useParams<{ id: string }>()
  const router  = useRouter()

  const [project,       setProject]       = useState<Project | null>(null)
  const [candidates,    setCandidates]    = useState<Candidate[]>([])
  const [screening,     setScreening]     = useState(false)
  const [screeningFile, setScreeningFile] = useState("")
  const [error,         setError]         = useState("")
  const [selected,      setSelected]      = useState<Candidate | null>(null)
  const [suggestions,   setSuggestions]   = useState<Suggestion[]>([])
  const [intelDismissed, setIntelDismissed] = useState(false)
  const [rescreeningId,  setRescreeningId]  = useState<string | null>(null)
  const [previewNotif,   setPreviewNotif]   = useState<PreviewCandidate[] | null>(null)
  const [previewRescreening, setPreviewRescreening] = useState(false)

  // Pool + grade filter
  const [pool,       setPool]       = useState<"screening" | "contacted" | "interview" | "offer">("screening")
  const [gradeFilter, setGradeFilter] = useState<"all" | "A" | "B" | "C">("all")

  // Format CV upload (for LinkedIn-only candidates who need a CV first)
  const [showCVUpload, setShowCVUpload] = useState(false)
  const [cvUploadFile, setCVUploadFile] = useState<File | null>(null)

  // Feedback (interview pool)
  const [showFeedback,   setShowFeedback]   = useState(false)
  const [fbRound,        setFbRound]        = useState("")
  const [fbOutcome,      setFbOutcome]      = useState<"passed"|"on_hold"|"rejected"|"">("")
  const [fbReason,       setFbReason]       = useState("")
  const [fbNotes,        setFbNotes]        = useState("")
  const [savingFeedback, setSavingFeedback] = useState(false)
  const [savedFeedback,  setSavedFeedback]  = useState(false)

  // Notes (all pools)
  const [showNotes,   setShowNotes]   = useState(false)
  const [notesText,   setNotesText]   = useState("")
  const [savingNotes, setSavingNotes] = useState(false)
  const [savedNotes,  setSavedNotes]  = useState(false)

  // JD / calibration editing
  const [jdDraft,      setJdDraft]      = useState("")
  const [calibDraft,   setCalibDraft]   = useState("")
  const [editingJd,    setEditingJd]    = useState(false)
  const [editingCalib, setEditingCalib] = useState(false)
  const [saving,       setSaving]       = useState(false)

  // Stage movement
  const [movingStageId, setMovingStageId] = useState<string | null>(null)

  // InMail draft
  const [inmailCandidateId, setInmailCandidateId] = useState<string | null>(null)
  const [inmailDraft,       setInmailDraft]       = useState("")
  const [inmailLoading,     setInmailLoading]     = useState(false)
  const [inmailCopied,      setInmailCopied]      = useState(false)

  // WhatsApp draft
  const [whatsappCandidateId, setWhatsappCandidateId] = useState<string | null>(null)
  const [whatsappDraft,       setWhatsappDraft]       = useState("")
  const [whatsappLoading,     setWhatsappLoading]     = useState(false)
  const [whatsappCopied,      setWhatsappCopied]      = useState(false)
  const [whatsappPhone,       setWhatsappPhone]       = useState("")

  // Email draft
  const [emailCandidateId, setEmailCandidateId] = useState<string | null>(null)
  const [emailSubject,     setEmailSubject]     = useState("")
  const [emailBody,        setEmailBody]        = useState("")
  const [emailLoading,     setEmailLoading]     = useState(false)
  const [emailCopied,      setEmailCopied]      = useState(false)

  // Line draft
  const [lineCandidateId, setLineCandidateId] = useState<string | null>(null)
  const [lineDraft,       setLineDraft]       = useState("")
  const [lineLoading,     setLineLoading]     = useState(false)
  const [lineCopied,      setLineCopied]      = useState(false)

  // Format CV
  const [formatCVLoading,     setFormatCVLoading]     = useState(false)
  const [formatCVData,        setFormatCVData]        = useState<CVData | null>(null)
  const [formatCVCandidateId, setFormatCVCandidateId] = useState<string | null>(null)
  const [formatCVCopied,      setFormatCVCopied]      = useState(false)
  const [formatCVNoTemplate,  setFormatCVNoTemplate]  = useState(false)
  const [formatCVBullets,     setFormatCVBullets]     = useState<string[]>(["", "", ""])
  const [formatCVMode,        setFormatCVMode]        = useState<"sellin" | "full">("sellin")
  const [formatCVHeaderImage, setFormatCVHeaderImage] = useState<string | null>(null)
  const [formatCVFooterImage, setFormatCVFooterImage] = useState<string | null>(null)

  // Market Map
  const [mmJobId,        setMmJobId]        = useState<string | null>(null)
  const [mmStatus,       setMmStatus]       = useState<"idle"|"initiated"|"running"|"done"|"error">("idle")
  const [mmLog,          setMmLog]          = useState<string[]>([])
  const [mmResults,      setMmResults]      = useState<MarketJob[]>([])
  const [mmCandId,       setMmCandId]       = useState<string | null>(null)
  const [mmEmailIdx,     setMmEmailIdx]     = useState<number | null>(null)
  const [mmEmail,        setMmEmail]        = useState("")
  const [mmEmailLoading, setMmEmailLoading] = useState(false)
  const [mmEmailCopied,  setMmEmailCopied]  = useState(false)
  const [mmShareUrl,     setMmShareUrl]     = useState("")
  const [mmSharing,      setMmSharing]      = useState(false)
  const [mmShareCopied,  setMmShareCopied]  = useState(false)

  // Editable contact info
  const [editEmail, setEditEmail] = useState("")
  const [editPhone, setEditPhone] = useState("")

  // Share link
  const [shareLink, setShareLink] = useState<ShareLink | null>(null)
  const [shareLoading, setShareLoading] = useState(false)
  const [shareCopied, setShareCopied] = useState(false)
  const [showShareModal, setShowShareModal] = useState(false)
  const [shareComments, setShareComments] = useState<ShareComment[]>([])

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (!data.session) { router.replace("/login"); return }
      getProject(id).then(({ project, candidates }) => {
        setProject(project)
        setCandidates(candidates)
        setJdDraft(project.jd_text || "")
        setCalibDraft(project.hiring_manager_notes || "")
        getSuggestions(id).then(setSuggestions).catch(() => {})
        previewSimilarCandidates(id).then(cs => { if (cs.length > 0) setPreviewNotif(cs) }).catch(() => {})
        getShareComments(id).then(setShareComments).catch(() => {})
      })
    })
  }, [id, router])

  // Derived
  const gc: Record<string, number> = { A: 0, B: 0, C: 0 }
  const poolCounts = { screening: 0, contacted: 0, interview: 0, offer: 0 }
  // Deduplicate by name per stage for accurate badge counts
  const _countedNames: Record<string, Set<string>> = { screening: new Set(), contacted: new Set(), interview: new Set(), offer: new Set() }
  candidates.forEach(c => {
    const st = getStage(c)
    if (st !== "placed") {
      const key = (c.name || c.id).trim().toLowerCase()
      const bucket = st as keyof typeof poolCounts
      if (!_countedNames[bucket].has(key)) {
        _countedNames[bucket].add(key)
        poolCounts[bucket]++
      }
    }
    if (getStage(c) === "screening" && c.grade in gc) gc[c.grade]++
  })

  const poolCandidates = (() => {
    const all = candidates.filter(c => getStage(c) === pool)
    // Deduplicate by name within the same stage — keep highest score
    const seen = new Map<string, typeof all[0]>()
    for (const c of all) {
      const key = (c.name || "").trim().toLowerCase()
      if (!key) { seen.set(c.id, c); continue }
      const existing = seen.get(key)
      if (!existing || (c.score ?? 0) > (existing.score ?? 0)) seen.set(key, c)
    }
    return [...seen.values()]
  })()
  const rawFiltered = pool === "screening" && gradeFilter !== "all"
    ? poolCandidates.filter(c => c.grade === gradeFilter)
    : poolCandidates
  // Pool-auto candidates always appear after manually added ones
  const filtered = [
    ...rawFiltered.filter(c => c.source !== "pool_auto"),
    ...rawFiltered.filter(c => c.source === "pool_auto"),
  ]

  const stats = {
    total:     candidates.length,
    contacted: candidates.filter(c => !!c.contacted_at).length,
    placed:    candidates.filter(c => c.contacted_type === "placed" || getStage(c) === "placed").length,
  }

  async function handleMoveStage(candidateId: string, stage: PipelineStage) {
    setMovingStageId(candidateId)
    setError("")
    try {
      await moveCandidateStage(candidateId, stage)
      setCandidates(prev => prev.map(c =>
        c.id === candidateId
          ? { ...c, pipeline_stage: stage,
              contacted_at: (stage === "contacted" || stage === "placed") ? new Date().toISOString() : c.contacted_at,
              contacted_type: stage === "placed" ? "placed" : stage === "contacted" ? "inmail" : c.contacted_type,
            }
          : c
      ))
      setSelected(prev => prev?.id === candidateId ? { ...prev, pipeline_stage: stage } : prev)
    } catch (e: unknown) {
      setError(e instanceof Error ? `Move failed: ${e.message}` : "Move failed — check the API server is running")
    }
    setMovingStageId(null)
  }

  async function handleDraftInmail(candidateId: string) {
    setInmailLoading(true)
    setInmailCandidateId(candidateId)
    setInmailDraft("")
    setInmailCopied(false)
    try {
      const { data } = await supabase.auth.getSession()
      const token = data.session?.access_token
      const API = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000"
      const res = await fetch(`${API}/api/candidates/${candidateId}/inmail`, {
        method: "POST",
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      })
      if (!res.ok) throw new Error("Failed to generate InMail")
      const json = await res.json()
      setInmailDraft(json.message || "")
    } catch {
      setInmailDraft("Sorry, couldn't generate the InMail. Please try again.")
    } finally {
      setInmailLoading(false)
    }
  }

  async function handleDraftWhatsapp(candidateId: string) {
    setWhatsappLoading(true)
    setWhatsappCandidateId(candidateId)
    setWhatsappDraft("")
    setWhatsappCopied(false)
    setWhatsappPhone(editPhone)
    try {
      const { data } = await supabase.auth.getSession()
      const token = data.session?.access_token
      const API = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000"
      const res = await fetch(`${API}/api/candidates/${candidateId}/whatsapp`, {
        method: "POST",
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      })
      if (!res.ok) throw new Error("Failed to generate WhatsApp message")
      const json = await res.json()
      setWhatsappDraft(json.message || "")
    } catch {
      setWhatsappDraft("Sorry, couldn't generate the message. Please try again.")
    } finally {
      setWhatsappLoading(false)
    }
  }

  async function handleDraftEmail(candidateId: string) {
    setEmailLoading(true)
    setEmailCandidateId(candidateId)
    setEmailSubject(""); setEmailBody(""); setEmailCopied(false)
    try {
      const { data } = await supabase.auth.getSession()
      const token = data.session?.access_token
      const API = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000"
      const res = await fetch(`${API}/api/candidates/${candidateId}/email`, {
        method: "POST",
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      })
      if (!res.ok) throw new Error()
      const json = await res.json()
      setEmailSubject(json.subject || "")
      setEmailBody(json.body || "")
    } catch {
      setEmailBody("Sorry, couldn't generate the email. Please try again.")
    } finally {
      setEmailLoading(false)
    }
  }

  async function handleDraftLine(candidateId: string) {
    setLineLoading(true)
    setLineCandidateId(candidateId)
    setLineDraft(""); setLineCopied(false)
    try {
      const { data } = await supabase.auth.getSession()
      const token = data.session?.access_token
      const API = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000"
      const res = await fetch(`${API}/api/candidates/${candidateId}/line`, {
        method: "POST",
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      })
      if (!res.ok) throw new Error()
      const json = await res.json()
      setLineDraft(json.message || "")
    } catch {
      setLineDraft("Sorry, couldn't generate the message. Please try again.")
    } finally {
      setLineLoading(false)
    }
  }


  const onDrop = useCallback(async (files: File[]) => {
    if (!project) return
    setError("")
    for (const file of files) {
      setScreening(true)
      setScreeningFile(file.name)
      try {
        const candidate = await screenCV(project.id, file)
        setCandidates(prev => [...prev, candidate].sort((a, b) => (b.score ?? 0) - (a.score ?? 0)))
      } catch (e: unknown) {
        const msg = e instanceof Error ? e.message : "Unknown error"
        setError(msg === "INSUFFICIENT_CREDITS"
          ? "You've run out of credits — top up in the dashboard."
          : `Failed to screen ${file.name}`)
      } finally {
        setScreening(false)
        setScreeningFile("")
      }
    }
  }, [project])

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      "application/pdf": [".pdf"],
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document": [".docx"],
      "text/plain": [".txt"],
    },
    disabled: screening,
  })

  if (!project) return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="flex items-center gap-2 text-[#475569] text-sm">
        <span className="w-1.5 h-1.5 rounded-full bg-[#81e4c4] animate-pulse" />Loading
      </div>
    </div>
  )

  const selectedStage = selected ? getStage(selected) : null

  return (
    <div className="min-h-screen bg-[#0d0d0d]">
      {/* Header */}
      <header className="border-b border-white/[0.05] bg-black/60 backdrop-blur-sm sticky top-0 z-10">
        <div className="max-w-6xl mx-auto px-6 h-14 flex items-center gap-4">
          <Link href="/dashboard"
            className="w-7 h-7 rounded-lg flex items-center justify-center text-[#475569] hover:text-[#94a3b8] hover:bg-white/[0.04] transition-all">
            <ArrowLeft size={14} />
          </Link>
          <div className="flex-1 min-w-0 flex items-center gap-3">
            <h1 className="text-[#e2e8f0] font-semibold text-sm truncate tracking-tight">{project.title}</h1>
            {project.role_category && (
              <span className="text-[10px] text-[#64748b] border border-[#2a2a2a] rounded-full px-2 py-0.5 flex-shrink-0 hidden sm:inline">{project.role_category}</span>
            )}
            {project.location && (
              <span className="text-[10px] text-[#64748b] border border-[#2a2a2a] rounded-full px-2 py-0.5 flex-shrink-0 hidden sm:inline">📍 {project.location}</span>
            )}
            {project.industry && (
              <span className="text-[10px] text-[#64748b] border border-[#2a2a2a] rounded-full px-2 py-0.5 flex-shrink-0 hidden md:inline">{project.industry}</span>
            )}
            {project.salary_band && (
              <span className="text-[10px] text-[#64748b] border border-[#2a2a2a] rounded-full px-2 py-0.5 flex-shrink-0 hidden md:inline">{project.salary_band}</span>
            )}
            {candidates.length > 0 && (
              <span className="text-[10px] font-semibold text-[#81e4c4] bg-[rgba(129,228,196,0.08)] border border-[rgba(129,228,196,0.15)] rounded-full px-2 py-0.5 flex-shrink-0">
                {candidates.length} screened
              </span>
            )}
          </div>
          <div className="hidden md:flex items-center gap-5">
            <div className="flex items-center gap-1.5">
              <span className="text-sm font-bold tabular-nums text-[#e2e8f0]">{stats.contacted}</span>
              <span className="text-xs text-[#94a3b8]">contacted</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-sm font-bold tabular-nums text-[#81e4c4]">{stats.placed}</span>
              <span className="text-xs text-[#94a3b8]">placed</span>
            </div>
          </div>
          <button
            onClick={async () => {
              if (shareLink) { setShowShareModal(true); return }
              setShareLoading(true)
              try {
                const link = await createShareLink(id)
                setShareLink(link)
                setShowShareModal(true)
              } catch (e: unknown) {
                if (e instanceof Error && e.message === "INSUFFICIENT_CREDITS") setError("Not enough credits to share (5 credits).")
              } finally { setShareLoading(false) }
            }}
            disabled={shareLoading}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-[#1a1a1a] border border-[#2a2a2a] text-[#94a3b8] hover:text-[#81e4c4] hover:border-[#81e4c4]/40 transition disabled:opacity-50">
            <Share2 size={12} />
            {shareLoading ? "Generating…" : "Share with hiring manager"}
          </button>
        </div>
      </header>

      {/* Share modal */}
      {showShareModal && shareLink && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="bg-[#161616] border border-[#2a2a2a] rounded-2xl p-6 w-full max-w-md shadow-2xl">
            <div className="flex items-start justify-between mb-4">
              <div>
                <h3 className="text-[#e2e8f0] font-semibold text-sm">Share with hiring manager</h3>
                <p className="text-xs text-[#64748b] mt-0.5">A & B candidates only · fit labels, no scores</p>
              </div>
              <button onClick={() => setShowShareModal(false)} className="text-[#475569] hover:text-[#e2e8f0] transition">
                <XIcon size={16} />
              </button>
            </div>
            <div className="bg-[#0d0d0d] border border-[#2a2a2a] rounded-xl px-4 py-3 flex items-center gap-3">
              <span className="text-xs text-[#64748b] flex-1 truncate font-mono">{shareLink.url}</span>
              <button
                onClick={() => { navigator.clipboard.writeText(shareLink.url); setShareCopied(true); setTimeout(() => setShareCopied(false), 2000) }}
                className="flex items-center gap-1.5 text-xs text-[#81e4c4] hover:text-[#6dd4b2] transition flex-shrink-0">
                {shareCopied ? <><Check size={12} /> Copied</> : <><Copy size={12} /> Copy</>}
              </button>
            </div>
            <p className="text-[10px] text-[#475569] mt-3">
              Expires {new Date(shareLink.expires_at).toLocaleDateString()} · hiring manager can comment without logging in
            </p>
            {shareComments.length > 0 && (
              <div className="mt-4 border-t border-[#2a2a2a] pt-4">
                <p className="text-xs font-medium text-[#64748b] mb-2 flex items-center gap-1.5"><MessageSquare size={11} /> {shareComments.length} comment{shareComments.length !== 1 ? "s" : ""} received</p>
                <div className="space-y-2 max-h-40 overflow-y-auto">
                  {shareComments.map(c => (
                    <div key={c.id} className="bg-[#1a1a1a] rounded-lg px-3 py-2">
                      <span className="text-[10px] font-semibold text-[#81e4c4]">{c.commenter_name}</span>
                      <p className="text-xs text-[#94a3b8] mt-0.5">{c.body}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      <div className="max-w-6xl mx-auto px-6 py-6 grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-6">

        {/* ── Left ── */}
        <div className="space-y-4 min-w-0">

          {/* Intelligence */}
          {suggestions.length > 0 && !intelDismissed && (
            <div className="relative overflow-hidden rounded-2xl border border-[rgba(129,228,196,0.18)]"
              style={{ background: "linear-gradient(135deg, #0c1a15 0%, #111 100%)" }}>
              <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#81e4c4] to-transparent opacity-40" />
              <div className="p-4">
                <div className="flex items-center gap-3 mb-3">
                  <span className="text-base">🧠</span>
                  <div className="flex-1">
                    <p className="text-xs font-semibold text-[#81e4c4]">People you&apos;ve already seen</p>
                    <p className="text-xs text-[#6aaa90] mt-0.5">{suggestions.length} from previous projects · 1 credit to re-screen</p>
                  </div>
                  <button onClick={() => setIntelDismissed(true)} className="text-[10px] text-[#64748b] hover:text-[#94a3b8] transition px-2 py-1">dismiss</button>
                </div>
                <div className="space-y-1.5">
                  {suggestions.map(s => {
                    const gr = g(s.grade)
                    const isR = rescreeningId === s.id
                    return (
                      <div key={s.id} className="flex items-center gap-3 rounded-xl px-3 py-2.5 border"
                        style={{ background: "rgba(255,255,255,0.02)", borderColor: "rgba(255,255,255,0.05)" }}>
                        <div className="w-8 h-8 rounded-lg flex-shrink-0 flex items-center justify-center text-xs font-black tabular-nums"
                          style={{ background: gr.bg, color: gr.color, border: `1px solid ${gr.border}` }}>
                          {s.score}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-semibold text-[#cbd5e1] truncate">{s.name}</p>
                          <p className="text-xs text-[#6aaa90] truncate">from {s.from_project}</p>
                        </div>
                        <button disabled={isR}
                          onClick={async () => {
                            setRescreeningId(s.id)
                            try {
                              const nc = await rescreenSuggestion(id, s.id)
                              setCandidates(prev => [...prev, nc].sort((a,b) => (b.score??0)-(a.score??0)))
                              setSuggestions(prev => prev.filter(x => x.id !== s.id))
                            } catch (e:unknown) {
                              if (e instanceof Error && e.message === "INSUFFICIENT_CREDITS") setError("Not enough credits.")
                            } finally { setRescreeningId(null) }
                          }}
                          className="text-[11px] font-semibold rounded-lg px-3 py-1.5 flex-shrink-0 transition-all disabled:opacity-40"
                          style={{ background: isR ? "rgba(129,228,196,0.15)" : "#81e4c4", color: "#000" }}>
                          {isR ? "…" : "Re-screen"}
                        </button>
                      </div>
                    )
                  })}
                </div>
              </div>
            </div>
          )}

          {/* Drop zone */}
          <div {...getRootProps()} className={`relative rounded-2xl border transition-all cursor-pointer overflow-hidden ${
            isDragActive ? "border-[#81e4c4]/60" : "border-white/[0.06] hover:border-white/[0.1]"
          } ${screening ? "pointer-events-none" : ""}`}
            style={{ background: isDragActive ? "rgba(129,228,196,0.03)" : "rgba(255,255,255,0.015)" }}>
            <input {...getInputProps()} />
            <div className="flex items-center gap-4 px-5 py-4">
              <div className={`w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 transition-all ${
                isDragActive ? "bg-[rgba(129,228,196,0.15)] text-[#81e4c4]" : "bg-white/[0.04] text-[#94a3b8]"
              }`}>
                {screening
                  ? <span className="w-2.5 h-2.5 rounded-full bg-[#81e4c4] animate-pulse" />
                  : <svg width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24"><path d="M4 16v2a2 2 0 002 2h12a2 2 0 002-2v-2M16 8l-4-4-4 4M12 4v12" strokeLinecap="round" strokeLinejoin="round"/></svg>
                }
              </div>
              <div>
                <p className={`text-sm font-medium transition-all ${isDragActive ? "text-[#81e4c4]" : "text-[#64748b]"}`}>
                  {screening ? `Screening ${screeningFile}…` : isDragActive ? "Drop to screen" : "Drop CVs to screen"}
                </p>
                <p className="text-xs text-[#94a3b8] mt-0.5">PDF, DOCX or TXT · 1 credit per candidate</p>
              </div>
            </div>
          </div>

          {error && (
            <div className="rounded-xl border border-[rgba(220,38,38,0.25)] bg-[rgba(220,38,38,0.08)] px-4 py-3 text-[#f87171] text-xs">
              {error}
            </div>
          )}

          {candidates.length > 0 && (
            <>
              {/* Pipeline pool tabs */}
              <div className="flex items-center gap-1 p-1 rounded-xl w-fit" style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.06)" }}>
                {([
                  { key: "screening" as const, label: "Screening Pool" },
                  { key: "contacted" as const, label: "Contacted" },
                  { key: "interview" as const, label: "Interview" },
                  { key: "offer"     as const, label: "Offer" },
                ] as const).map(({ key, label }) => (
                  <button key={key} onClick={() => { setPool(key); setGradeFilter("all") }}
                    className="text-[11px] font-semibold px-3 py-1.5 rounded-lg transition-all flex items-center gap-1.5"
                    style={pool === key ? { background: "#81e4c4", color: "#000" } : { color: "#475569" }}>
                    {label}
                    {poolCounts[key] > 0 && (
                      <span className="text-[10px]" style={{ opacity: pool === key ? 0.5 : 0.4 }}>{poolCounts[key]}</span>
                    )}
                  </button>
                ))}
              </div>

              {/* Grade sub-filter (Screening Pool only) */}
              {pool === "screening" && (
                <div className="flex items-center gap-1.5">
                  {([
                    { key: "all" as const, label: "All", count: poolCounts.screening },
                    { key: "A"   as const, label: "Strong Fit", count: gc.A },
                    { key: "B"   as const, label: "Consider",   count: gc.B },
                    { key: "C"   as const, label: "Pass",       count: gc.C },
                  ]).map(({ key, label, count }) => (
                    <button key={key} onClick={() => setGradeFilter(key)}
                      className="text-[10px] font-medium px-2.5 py-1 rounded-lg transition-all"
                      style={gradeFilter === key
                        ? { background: "rgba(255,255,255,0.08)", color: "#94a3b8", border: "1px solid rgba(255,255,255,0.1)" }
                        : { color: "#3a3a3a", border: "1px solid transparent" }}>
                      {label}
                      {count > 0 && <span className="ml-1 opacity-60">{count}</span>}
                    </button>
                  ))}
                </div>
              )}
            </>
          )}

          {/* Candidate list */}
          {candidates.length === 0 ? (
            <div className="text-center py-20 text-[#64748b] text-sm select-none">Drop some CVs above to get started</div>
          ) : filtered.length === 0 ? (
            <div className="text-center py-14 text-[#64748b] text-sm">
              {pool === "screening" ? "No candidates here yet" : `No candidates in ${pool} yet`}
            </div>
          ) : (
            <div className="space-y-1.5">
              {filtered.map((c, idx) => {
                const gr          = g(c.grade)
                const isSelected  = selected?.id === c.id
                const isLI        = !!c.linkedin_url
                const isCVUpload  = !isLI && !!(c.source && (/\.(pdf|docx|txt)$/i.test(c.source) || ["cv_inbox", "re-screened"].includes(c.source)))
                const isPoolAuto  = c.source === "pool_auto"
                const rank        = idx + 1
                const showPoolSep = pool === "screening" && isPoolAuto && (idx === 0 || filtered[idx - 1].source !== "pool_auto")
                return (
                  <div key={c.id}>
                  {showPoolSep && (
                    <div className="flex items-center gap-3 pt-3 pb-1">
                      <div className="flex-1 h-px" style={{ background: "rgba(129,228,196,0.08)" }} />
                      <span className="text-[9px] font-bold uppercase tracking-widest" style={{ color: "#2a4a38" }}>From your talent pool</span>
                      <div className="flex-1 h-px" style={{ background: "rgba(129,228,196,0.08)" }} />
                    </div>
                  )}
                  <button onClick={() => {
                    const next = isSelected ? null : c
                    setSelected(next)
                    setInmailDraft(""); setInmailCandidateId(null)
                    setShowCVUpload(false); setCVUploadFile(null)
                    setShowFeedback(false); setShowNotes(false)
                    setFbRound(""); setFbOutcome(""); setFbReason(""); setFbNotes("")
                    setNotesText(next?.candidate_notes || "")
                    setEditEmail(next?.email || "")
                    setEditPhone(next?.phone || "")
                    if (next?.interview_feedback) {
                      setFbRound(next.interview_feedback.round || "")
                      setFbOutcome((next.interview_feedback.outcome as typeof fbOutcome) || "")
                      setFbReason(next.interview_feedback.reason || "")
                      setFbNotes(next.interview_feedback.notes || "")
                    }
                  }}
                    className="w-full text-left rounded-xl px-4 py-3 transition-all duration-150 group relative overflow-hidden"
                    style={{
                      background:   isSelected ? "rgba(255,255,255,0.04)" : "rgba(255,255,255,0.02)",
                      border:       isSelected ? `1px solid ${gr.ring}` : "1px solid rgba(255,255,255,0.05)",
                      boxShadow:    isSelected ? `0 0 0 1px ${gr.ring}, 0 4px 20px rgba(0,0,0,0.3)` : "none",
                    }}>
                    {isSelected && <div className="absolute left-0 top-3 bottom-3 w-0.5 rounded-r-full" style={{ background: gr.color }} />}
                    <div className="flex items-center gap-3">
                      {/* Score */}
                      <div className="flex-shrink-0 w-9 text-center">
                        <div className="text-lg font-black tabular-nums leading-none" style={{ color: gr.color }}>{c.score}</div>
                        <div className="text-[8px] font-bold uppercase tracking-widest mt-0.5" style={{ color: gr.color, opacity: 0.4 }}>#{rank}</div>
                      </div>
                      {/* Name + source + grade */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap mb-1.5">
                          {/* Source icon */}
                          {isLI && (
                            <span className="flex-shrink-0" title="LinkedIn profile"><LinkedInIcon /></span>
                          )}
                          {isCVUpload && (
                            <span className="flex-shrink-0" title="CV uploaded">
                              <FileText size={13} className="text-[#81e4c4]" strokeWidth={2.5} />
                            </span>
                          )}
                          {isPoolAuto && (
                            <span className="flex-shrink-0 text-[8px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded-full"
                              style={{ background: "rgba(129,228,196,0.08)", color: "#81e4c4", border: "1px solid rgba(129,228,196,0.15)" }}>
                              Pool
                            </span>
                          )}
                          <span className="text-[#e2e8f0] font-semibold text-sm tracking-tight truncate">{c.name}</span>
                          <span className="text-[8px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded-full flex-shrink-0"
                            style={{ background: gr.bg, color: gr.color, border: `1px solid ${gr.border}` }}>{gr.label}</span>
                        </div>
                        {/* Skills */}
                        {c.skills && c.skills.length > 0 && (
                          <div className="flex flex-wrap gap-1">
                            {c.skills.slice(0, 4).map((s, i) => (
                              <span key={i} className="text-[10px] font-medium rounded-md px-1.5 py-0.5"
                                style={{ color: "#34d399", background: "rgba(52,211,153,0.07)", border: "1px solid rgba(52,211,153,0.12)" }}>{s}</span>
                            ))}
                          </div>
                        )}
                        {/* Last activity */}
                        {c.last_activity_at && timeAgo(c.last_activity_at) && (
                          <div className="text-[9px] mt-1 font-medium" style={{ color: "#81e4c4", opacity: 0.6 }}>
                            {c.last_activity_label ? `${c.last_activity_label} · ${timeAgo(c.last_activity_at)}` : timeAgo(c.last_activity_at)}
                          </div>
                        )}
                      </div>
                      <svg className="flex-shrink-0 text-[#64748b] group-hover:text-[#94a3b8] transition-all"
                        style={{ transform: isSelected ? "rotate(90deg)" : "none" }}
                        width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                        <path d="M9 18l6-6-6-6" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    </div>
                  </button>
                  </div>
                )
              })}
            </div>
          )}
        </div>

        {/* ── Right panel ── */}
        <div className="lg:sticky lg:top-20 lg:self-start">
          {selected ? (
            /* Candidate detail */
            <div className="rounded-2xl overflow-hidden" style={{ border: "1px solid rgba(255,255,255,0.09)", background: "#161616" }}>
              {/* Score header */}
              <div className="relative px-5 pt-5 pb-4" style={{ borderBottom: "1px solid rgba(255,255,255,0.07)" }}>
                <button onClick={() => { setSelected(null); setInmailDraft(""); setInmailCandidateId(null) }}
                  className="absolute top-4 right-4 w-6 h-6 rounded-lg flex items-center justify-center text-[#64748b] hover:text-[#94a3b8] hover:bg-white/[0.04] transition-all text-xs">✕</button>
                <div className="flex items-start gap-4">
                  <div className="flex-shrink-0">
                    <div className="text-4xl font-black tabular-nums leading-none" style={{ color: g(selected.grade).color }}>{selected.score}</div>
                    <div className="text-[9px] font-bold uppercase tracking-widest mt-1 opacity-40" style={{ color: g(selected.grade).color }}>score</div>
                  </div>
                  <div className="flex-1 min-w-0 pt-0.5">
                    <div className="flex items-center gap-2">
                      {selected.id && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(selected.id) ? (
                        <a href={`/candidate/${selected.id}`}
                          className="text-[#e2e8f0] font-bold text-base tracking-tight leading-tight hover:text-[#81e4c4] transition-colors">
                          {selected.name}
                        </a>
                      ) : (
                        <span className="text-[#e2e8f0] font-bold text-base tracking-tight leading-tight">{selected.name}</span>
                      )}
                      {selected.linkedin_url && (
                        <a href={selected.linkedin_url} target="_blank" rel="noopener noreferrer"
                          className="flex-shrink-0 text-[#0a66c2] hover:text-[#1a7fd1] transition-colors"
                          title="View LinkedIn profile">
                          <LinkedInIcon />
                        </a>
                      )}
                    </div>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      <span className="text-[9px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-full"
                        style={{ background: g(selected.grade).bg, color: g(selected.grade).color, border: `1px solid ${g(selected.grade).border}` }}>
                        {g(selected.grade).label}
                      </span>
                      {selectedStage === "placed" && (
                        <span className="text-[9px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-full bg-[rgba(129,228,196,0.12)] text-[#81e4c4] border border-[rgba(129,228,196,0.25)]">Placed ✓</span>
                      )}
                      {selectedStage === "interview" && (
                        <span className="text-[9px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-full bg-[rgba(167,139,250,0.12)] text-[#a78bfa] border border-[rgba(167,139,250,0.25)]">Interview</span>
                      )}
                      {selectedStage === "offer" && (
                        <span className="text-[9px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-full bg-[rgba(251,146,60,0.12)] text-[#fb923c] border border-[rgba(251,146,60,0.25)]">Offer</span>
                      )}
                      {selectedStage === "contacted" && (
                        <span className="text-[9px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-full bg-[rgba(56,189,248,0.1)] text-[#38bdf8] border border-[rgba(56,189,248,0.2)]">Contacted</span>
                      )}
                      {selected.flagged_inactive && (
                        <span className="text-[9px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-full bg-[rgba(251,191,36,0.1)] text-[#fbbf24] border border-[rgba(251,191,36,0.2)]" title="No activity in 12+ months">⚠ Inactive 12m+</span>
                      )}
                    </div>
                    {/* Last activity */}
                    {timeAgo(selected.last_activity_at) && (
                      <span className="text-[10px] font-medium mt-1.5 block" style={{ color: "#81e4c4", opacity: 0.75 }}>
                        {selected.last_activity_label ? `${selected.last_activity_label} · ${timeAgo(selected.last_activity_at)}` : timeAgo(selected.last_activity_at)}
                      </span>
                    )}
                    {/* Editable contact details */}
                    <div className="flex flex-col gap-1 mt-2">
                      <div className="flex items-center gap-1.5">
                        <svg className="flex-shrink-0 text-[#64748b]" width="10" height="10" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/></svg>
                        <input
                          type="text"
                          value={editEmail}
                          onChange={e => setEditEmail(e.target.value)}
                          onBlur={async () => {
                            const val = editEmail.trim() || null
                            if (val !== (selected.email || null)) {
                              await updateCandidateContactInfo(selected.id, val, editPhone.trim() || null).catch(() => {})
                              setCandidates(prev => prev.map(c => c.id === selected.id ? { ...c, email: val } : c))
                              setSelected(prev => prev ? { ...prev, email: val } : prev)
                            }
                          }}
                          placeholder="add email"
                          className="flex-1 min-w-0 text-[10px] bg-transparent text-[#94a3b8] focus:text-[#cbd5e1] placeholder-[#64748b] focus:outline-none border-b border-transparent focus:border-[rgba(129,228,196,0.3)] transition-colors"
                        />
                      </div>
                      <div className="flex items-center gap-1.5">
                        <svg className="flex-shrink-0 text-[#64748b]" width="10" height="10" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24"><path d="M22 16.92v3a2 2 0 01-2.18 2 19.79 19.79 0 01-8.63-3.07A19.5 19.5 0 013.07 9.8 19.79 19.79 0 01.08 1.18 2 2 0 012.07 0h3a2 2 0 012 1.72 12.84 12.84 0 00.7 2.81 2 2 0 01-.45 2.11L6.21 7.54a16 16 0 006.29 6.29l1.42-1.42a2 2 0 012.11-.45 12.84 12.84 0 002.81.7A2 2 0 0122 14.92z" strokeLinecap="round" strokeLinejoin="round"/></svg>
                        <input
                          type="text"
                          value={editPhone}
                          onChange={e => setEditPhone(e.target.value)}
                          onBlur={async () => {
                            const val = editPhone.trim() || null
                            if (val !== (selected.phone || null)) {
                              await updateCandidateContactInfo(selected.id, editEmail.trim() || null, val).catch(() => {})
                              setCandidates(prev => prev.map(c => c.id === selected.id ? { ...c, phone: val } : c))
                              setSelected(prev => prev ? { ...prev, phone: val } : prev)
                            }
                          }}
                          placeholder="add phone"
                          className="flex-1 min-w-0 text-[10px] bg-transparent text-[#94a3b8] focus:text-[#cbd5e1] placeholder-[#64748b] focus:outline-none border-b border-transparent focus:border-[rgba(129,228,196,0.3)] transition-colors"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Sections */}
              <div className="divide-y divide-white/[0.06]">
                <div className="px-5 py-4">
                  <p className="text-[9px] font-bold uppercase tracking-widest text-[#475569] mb-2.5">Assessment</p>
                  <p className="text-sm text-[#94a3b8] leading-relaxed">{selected.assessment}</p>
                </div>

                {selected.skills && selected.skills.length > 0 && (
                  <div className="px-5 py-4">
                    <p className="text-[9px] font-bold uppercase tracking-widest text-[#475569] mb-2.5">Matched Skills</p>
                    <div className="flex flex-wrap gap-1.5">
                      {selected.skills.map((s, i) => (
                        <span key={i} className="text-xs font-medium rounded-md px-2 py-0.5"
                          style={{ color: "#4ade80", background: "rgba(74,222,128,0.08)", border: "1px solid rgba(74,222,128,0.2)" }}>{s}</span>
                      ))}
                    </div>
                  </div>
                )}

                {selected.gap_note && (
                  <div className="px-5 py-4">
                    <p className="text-[9px] font-bold uppercase tracking-widest text-[#475569] mb-2.5">Gap</p>
                    <div className="text-sm rounded-lg px-3 py-2 leading-relaxed"
                      style={{ color: "#fbbf24", background: "rgba(251,191,36,0.07)", border: "1px solid rgba(251,191,36,0.15)" }}>
                      {selected.gap_note}
                    </div>
                  </div>
                )}

                {selected.pitch_bullets && selected.pitch_bullets.length > 0 && (
                  <div className="px-5 py-4">
                    <p className="text-[9px] font-bold uppercase tracking-widest text-[#475569] mb-2.5">Pitch Bullets</p>
                    <div className="space-y-2.5">
                      {selected.pitch_bullets.map((b, i) => (
                        <div key={i} className="flex gap-2">
                          <span className="flex-shrink-0 text-[#81e4c4] opacity-30 text-xs mt-0.5">—</span>
                          <p className="text-sm text-[#94a3b8] leading-relaxed">{b}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              {/* HM Comments */}
              {(() => {
                const candidateComments = shareComments.filter(c => c.candidate_id === selected.id)
                if (!candidateComments.length) return null
                return (
                  <div className="px-5 py-4" style={{ borderTop: "1px solid rgba(255,255,255,0.07)" }}>
                    <p className="text-[9px] font-bold uppercase tracking-widest text-[#475569] mb-2.5 flex items-center gap-1.5">
                      <MessageSquare size={9} /> Client Feedback
                    </p>
                    <div className="space-y-2">
                      {candidateComments.map(c => (
                        <div key={c.id} className="bg-[#1a1a1a] rounded-lg px-3 py-2">
                          <span className="text-[10px] font-semibold text-[#81e4c4]">{c.commenter_name}</span>
                          <p className="text-xs text-[#94a3b8] mt-0.5 leading-relaxed">{c.body}</p>
                          <p className="text-[9px] text-[#475569] mt-1">{new Date(c.created_at).toLocaleDateString()}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )
              })()}
              </div>

              {/* Actions */}
              <div className="p-4 space-y-2" style={{ borderTop: "1px solid rgba(255,255,255,0.07)" }}>
                {/* Context-aware action buttons */}
                {(() => {
                  const selIsLI = !!selected.linkedin_url
                  const selIsCV = !selIsLI && !!(selected.source && (/\.(pdf|docx|txt)$/i.test(selected.source) || ["cv_inbox", "re-screened"].includes(selected.source)))
                  const isInterview = selectedStage === "interview"

                  return (
                    <div className="space-y-2">
                      {/* Top row buttons */}
                      <div className={`grid gap-2 ${isInterview ? "grid-cols-2" : "grid-cols-4"}`}>
                        {isInterview ? (
                          <>
                            {/* Feedback button */}
                            <button onClick={() => { setShowFeedback(v => !v); setShowNotes(false) }}
                              className="text-xs font-semibold rounded-xl py-2.5 transition-all"
                              style={showFeedback
                                ? { background: "rgba(167,139,250,0.12)", color: "#a78bfa", border: "1px solid rgba(167,139,250,0.3)" }
                                : { background: "rgba(255,255,255,0.03)", color: "#475569", border: "1px solid rgba(255,255,255,0.07)" }}
                              onMouseEnter={e => { if (!showFeedback) { e.currentTarget.style.color="#a78bfa"; e.currentTarget.style.borderColor="rgba(167,139,250,0.25)"; e.currentTarget.style.background="rgba(167,139,250,0.08)" }}}
                              onMouseLeave={e => { if (!showFeedback) { e.currentTarget.style.color="#475569"; e.currentTarget.style.borderColor="rgba(255,255,255,0.07)"; e.currentTarget.style.background="rgba(255,255,255,0.03)" }}}>
                              Feedback
                            </button>
                            {/* Notes button */}
                            <button onClick={() => { setShowNotes(v => !v); setShowFeedback(false) }}
                              className="text-xs font-semibold rounded-xl py-2.5 transition-all"
                              style={showNotes
                                ? { background: "rgba(129,228,196,0.12)", color: "#81e4c4", border: "1px solid rgba(129,228,196,0.3)" }
                                : { background: "rgba(255,255,255,0.03)", color: "#475569", border: "1px solid rgba(255,255,255,0.07)" }}
                              onMouseEnter={e => { if (!showNotes) { e.currentTarget.style.color="#81e4c4"; e.currentTarget.style.borderColor="rgba(129,228,196,0.25)"; e.currentTarget.style.background="rgba(129,228,196,0.05)" }}}
                              onMouseLeave={e => { if (!showNotes) { e.currentTarget.style.color="#475569"; e.currentTarget.style.borderColor="rgba(255,255,255,0.07)"; e.currentTarget.style.background="rgba(255,255,255,0.03)" }}}>
                              Notes
                            </button>
                          </>
                        ) : (
                          <>
                            {/* LinkedIn InMail icon button */}
                            <button onClick={() => handleDraftInmail(selected.id)}
                              disabled={inmailLoading && inmailCandidateId === selected.id}
                              title={inmailLoading && inmailCandidateId === selected.id ? "Drafting…" : "Draft LinkedIn InMail"}
                              className="flex flex-col items-center justify-center gap-1.5 rounded-xl py-2.5 transition-all disabled:opacity-50"
                              style={{ background: "rgba(10,102,194,0.08)", color: "#0a66c2", border: "1px solid rgba(10,102,194,0.2)" }}
                              onMouseEnter={e => { const el = e.currentTarget; el.style.background="rgba(10,102,194,0.15)"; el.style.borderColor="rgba(10,102,194,0.4)" }}
                              onMouseLeave={e => { const el = e.currentTarget; el.style.background="rgba(10,102,194,0.08)"; el.style.borderColor="rgba(10,102,194,0.2)" }}>
                              {inmailLoading && inmailCandidateId === selected.id
                                ? <span className="w-1.5 h-1.5 rounded-full bg-current animate-pulse" />
                                : <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor"><path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/></svg>
                              }
                              <span className="text-[9px] font-semibold leading-none">InMail</span>
                            </button>
                            {/* WhatsApp icon button */}
                            <button onClick={() => handleDraftWhatsapp(selected.id)}
                              disabled={whatsappLoading && whatsappCandidateId === selected.id}
                              title="Draft WhatsApp message"
                              className="flex flex-col items-center justify-center gap-1.5 rounded-xl py-2.5 transition-all disabled:opacity-50"
                              style={{ background: "rgba(37,211,102,0.08)", color: "#25D366", border: "1px solid rgba(37,211,102,0.2)" }}
                              onMouseEnter={e => { const el = e.currentTarget; el.style.background="rgba(37,211,102,0.14)"; el.style.borderColor="rgba(37,211,102,0.4)" }}
                              onMouseLeave={e => { const el = e.currentTarget; el.style.background="rgba(37,211,102,0.08)"; el.style.borderColor="rgba(37,211,102,0.2)" }}>
                              {whatsappLoading && whatsappCandidateId === selected.id
                                ? <span className="w-1.5 h-1.5 rounded-full bg-current animate-pulse" />
                                : <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/></svg>
                              }
                              <span className="text-[9px] font-semibold leading-none">WhatsApp</span>
                            </button>
                            {/* Email button */}
                            <button onClick={() => handleDraftEmail(selected.id)}
                              disabled={emailLoading && emailCandidateId === selected.id}
                              title="Draft email"
                              className="flex flex-col items-center justify-center gap-1.5 rounded-xl py-2.5 transition-all disabled:opacity-50"
                              style={{ background: "rgba(99,102,241,0.08)", color: "#818cf8", border: "1px solid rgba(99,102,241,0.2)" }}
                              onMouseEnter={e => { const el = e.currentTarget; el.style.background="rgba(99,102,241,0.15)"; el.style.borderColor="rgba(99,102,241,0.4)" }}
                              onMouseLeave={e => { const el = e.currentTarget; el.style.background="rgba(99,102,241,0.08)"; el.style.borderColor="rgba(99,102,241,0.2)" }}>
                              {emailLoading && emailCandidateId === selected.id
                                ? <span className="w-1.5 h-1.5 rounded-full bg-current animate-pulse" />
                                : <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/></svg>
                              }
                              <span className="text-[9px] font-semibold leading-none">Email</span>
                            </button>
                            {/* Line button */}
                            <button onClick={() => handleDraftLine(selected.id)}
                              disabled={lineLoading && lineCandidateId === selected.id}
                              title="Draft Line message"
                              className="flex flex-col items-center justify-center gap-1.5 rounded-xl py-2.5 transition-all disabled:opacity-50"
                              style={{ background: "rgba(0,185,0,0.08)", color: "#00B900", border: "1px solid rgba(0,185,0,0.2)" }}
                              onMouseEnter={e => { const el = e.currentTarget; el.style.background="rgba(0,185,0,0.15)"; el.style.borderColor="rgba(0,185,0,0.4)" }}
                              onMouseLeave={e => { const el = e.currentTarget; el.style.background="rgba(0,185,0,0.08)"; el.style.borderColor="rgba(0,185,0,0.2)" }}>
                              {lineLoading && lineCandidateId === selected.id
                                ? <span className="w-1.5 h-1.5 rounded-full bg-current animate-pulse" />
                                : <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor"><path d="M19.365 9.863c.349 0 .63.285.63.631 0 .345-.281.63-.63.63H17.61v1.125h1.755c.349 0 .63.283.63.63 0 .344-.281.629-.63.629h-2.386c-.345 0-.627-.285-.627-.629V8.108c0-.345.282-.63.63-.63h2.386c.346 0 .627.285.627.63 0 .349-.281.63-.63.63H17.61v1.125h1.755zm-3.855 3.016c0 .27-.174.51-.432.596-.064.021-.133.031-.199.031-.211 0-.391-.09-.51-.25l-2.443-3.317v2.94c0 .344-.279.629-.631.629-.346 0-.626-.285-.626-.629V8.108c0-.27.173-.51.43-.595.06-.023.136-.033.194-.033.195 0 .375.104.495.254l2.462 3.33V8.108c0-.345.282-.63.63-.63.345 0 .63.285.63.63v4.771zm-5.741 0c0 .344-.282.629-.631.629-.345 0-.627-.285-.627-.629V8.108c0-.345.282-.63.63-.63.346 0 .628.285.628.63v4.771zm-2.466.629H4.917c-.345 0-.63-.285-.63-.629V8.108c0-.345.285-.63.63-.63.348 0 .63.285.63.63v4.141h1.756c.348 0 .629.283.629.63 0 .344-.281.629-.629.629M24 10.314C24 4.943 18.615.572 12 .572S0 4.943 0 10.314c0 4.811 4.27 8.842 10.035 9.608.391.082.923.258 1.058.59.12.301.079.766.038 1.08l-.164 1.02c-.045.301-.24 1.186 1.049.645 1.291-.539 6.916-4.078 9.436-6.975C23.176 14.393 24 12.458 24 10.314"/></svg>
                              }
                              <span className="text-[9px] font-semibold leading-none">Line</span>
                            </button>
                          </>
                        )}
                      </div>
                      {/* Notes button — full width below icon buttons (non-interview) */}
                      {!isInterview && (
                        <button onClick={() => { setShowNotes(v => !v); setShowFeedback(false) }}
                          className="w-full text-xs font-semibold rounded-xl py-2 transition-all"
                          style={showNotes
                            ? { background: "rgba(129,228,196,0.12)", color: "#81e4c4", border: "1px solid rgba(129,228,196,0.3)" }
                            : { background: "rgba(255,255,255,0.03)", color: "#475569", border: "1px solid rgba(255,255,255,0.07)" }}
                          onMouseEnter={e => { if (!showNotes) { e.currentTarget.style.color="#81e4c4"; e.currentTarget.style.borderColor="rgba(129,228,196,0.25)"; e.currentTarget.style.background="rgba(129,228,196,0.05)" }}}
                          onMouseLeave={e => { if (!showNotes) { e.currentTarget.style.color="#475569"; e.currentTarget.style.borderColor="rgba(255,255,255,0.07)"; e.currentTarget.style.background="rgba(255,255,255,0.03)" }}}>
                          Notes
                        </button>
                      )}
                      {/* Format CV row — Sell-in CV / Full CV buttons */}
                      {!isInterview && (selIsCV || selIsLI) && !(formatCVLoading && formatCVCandidateId === selected.id) && !formatCVData && (
                        <div className="flex gap-2">
                          {(["sellin", "full"] as const).map(m => (
                            <button key={m}
                              onClick={async () => {
                                if (selIsLI) { setShowCVUpload(v => !v); setCVUploadFile(null); setFormatCVMode(m); return }
                                setFormatCVLoading(true)
                                setFormatCVCandidateId(selected.id)
                                setFormatCVData(null)
                                setFormatCVCopied(false)
                                setFormatCVMode(m)
                                try {
                                  const res = await formatCV(selected.id, m)
                                  setFormatCVData(res.cv_data)
                                  setFormatCVBullets(res.pitch_bullets?.length ? [...res.pitch_bullets, "", ""].slice(0, 3) : ["", "", ""])
                                  setFormatCVNoTemplate(!res.used_template)
                                  setFormatCVHeaderImage(res.header_image ?? null)
                                  setFormatCVFooterImage(res.footer_image ?? null)
                                } catch (e: unknown) {
                                  setFormatCVData(null)
                                  setFormatCVCandidateId(null)
                                } finally { setFormatCVLoading(false) }
                              }}
                              className="flex-1 text-xs font-semibold rounded-xl py-2.5 transition-all"
                              style={{ background: "rgba(255,255,255,0.03)", color: "#475569", border: "1px solid rgba(255,255,255,0.07)" }}
                              onMouseEnter={e => { const el = e.currentTarget; el.style.color="#81e4c4"; el.style.borderColor="rgba(129,228,196,0.25)"; el.style.background="rgba(129,228,196,0.05)" }}
                              onMouseLeave={e => { const el = e.currentTarget; el.style.color="#475569"; el.style.borderColor="rgba(255,255,255,0.07)"; el.style.background="rgba(255,255,255,0.03)" }}>
                              {m === "sellin" ? "Sell-in CV" : "Full CV"}
                            </button>
                          ))}
                        </div>
                      )}
                      {/* Market Map button */}
                      {!isInterview && (selIsCV || selIsLI) && (mmCandId !== selected.id || mmStatus === "idle") && (
                        <button
                          onClick={async () => {
                            setMmCandId(selected.id)
                            setMmStatus("initiated")
                            setMmResults([])
                            setMmLog([])
                            setMmEmailIdx(null)
                            setMmEmail("")
                            setMmShareUrl("")
                            try {
                              const { job_id } = await startMarketMap(selected.id, selected.linkedin_url)
                              setMmJobId(job_id)
                              setMmStatus("running")
                              const poll = setInterval(async () => {
                                try {
                                  const s = await pollMarketMap(job_id)
                                  setMmLog(s.log)
                                  if (s.status === "done") { clearInterval(poll); setMmStatus("done"); setMmResults(s.results) }
                                  else if (s.status === "error") { clearInterval(poll); setMmStatus("error") }
                                } catch { clearInterval(poll); setMmLog(l => [...l, "Connection lost — the server may have restarted. Please try again."]); setMmStatus("error") }
                              }, 5000)
                            } catch (e: unknown) {
                              setMmStatus("error")
                              setMmLog([(e instanceof Error ? e.message : "Failed to start market map")])
                            }
                          }}
                          className="w-full text-xs font-semibold rounded-xl py-2.5 transition-all"
                          style={{ background: "rgba(255,255,255,0.03)", color: "#475569", border: "1px solid rgba(255,255,255,0.07)" }}
                          onMouseEnter={e => { const el = e.currentTarget; el.style.color="#81e4c4"; el.style.borderColor="rgba(129,228,196,0.25)"; el.style.background="rgba(129,228,196,0.05)" }}
                          onMouseLeave={e => { const el = e.currentTarget; el.style.color="#475569"; el.style.borderColor="rgba(255,255,255,0.07)"; el.style.background="rgba(255,255,255,0.03)" }}>
                          🗺 Market Map
                        </button>
                      )}

                      {/* Market Map panel */}
                      {mmCandId === selected.id && mmStatus !== "idle" && (
                        <div className="rounded-xl overflow-hidden" style={{ border: "1px solid rgba(129,228,196,0.18)", background: "rgba(129,228,196,0.03)" }}>
                          <div className="px-3 py-2.5 flex items-center justify-between" style={{ borderBottom: "1px solid rgba(129,228,196,0.1)" }}>
                            <span className="text-xs font-semibold text-[#81e4c4]">🗺 Market Map</span>
                            <button onClick={() => { setMmStatus("idle"); setMmCandId(null); setMmJobId(null); setMmResults([]); setMmLog([]) }}
                              className="text-[#475569] hover:text-[#81e4c4] text-xs">✕</button>
                          </div>

                          {/* Initiated — non-blocking banner */}
                          {mmStatus === "initiated" && (
                            <div className="px-3 py-3 flex items-start gap-2.5">
                              <span className="w-1.5 h-1.5 rounded-full bg-[#81e4c4] animate-pulse flex-shrink-0 mt-1" />
                              <div>
                                <p className="text-xs text-[#81e4c4] font-medium">Market mapping initiated</p>
                                <p className="text-[10px] text-[#475569] mt-0.5">Scanning the live job market for {selected.name}. You&apos;ll be notified by email when results are ready — you can close this and keep working.</p>
                              </div>
                            </div>
                          )}

                          {/* Running — quiet progress */}
                          {mmStatus === "running" && (
                            <div className="px-3 py-2.5">
                              <div className="flex items-center gap-2 mb-1.5">
                                <span className="w-1.5 h-1.5 rounded-full bg-[#81e4c4] animate-pulse flex-shrink-0" />
                                <span className="text-xs text-[#81e4c4]">Scanning live job market…</span>
                              </div>
                              {mmLog.slice(-2).map((l, i) => (
                                <div key={i} className="text-[10px] text-[#475569]">{l}</div>
                              ))}
                            </div>
                          )}

                          {/* Error */}
                          {mmStatus === "error" && (
                            <div className="px-3 py-2.5 space-y-0.5">
                              {mmLog.map((l, i) => (
                                <div key={i} className={`text-xs ${i === mmLog.length - 1 ? "text-red-400" : "text-[#475569]"}`}>{l}</div>
                              ))}
                              {mmLog.length === 0 && <div className="text-xs text-red-400">Market scan failed — please try again</div>}
                            </div>
                          )}

                          {/* Done — results + share button */}
                          {mmStatus === "done" && (
                            <>
                              {mmResults.length === 0 && (
                                <div className="px-3 py-2.5 text-xs text-[#475569]">No direct employer postings found. Try again later.</div>
                              )}
                              {mmResults.map((job, idx) => (
                                <div key={idx} className="px-3 py-2.5" style={{ borderTop: idx > 0 ? "1px solid rgba(255,255,255,0.05)" : undefined }}>
                                  <div className="flex items-start justify-between gap-2">
                                    <div className="min-w-0">
                                      <div className="text-xs font-semibold text-[#e2e8f0] truncate">{job.role}</div>
                                      <div className="text-[10px] text-[#475569]">{job.company} · {job.source}{job.salary ? <span className="text-[#81e4c4] ml-1">· {job.salary}</span> : null}</div>
                                      {job.reason && <div className="text-[10px] text-[#64748b] mt-0.5 leading-tight">{job.reason}</div>}
                                    </div>
                                    <span className="flex-shrink-0 text-xs font-bold" style={{ color: job.fit_score >= 75 ? "#81e4c4" : job.fit_score >= 55 ? "#f59e0b" : "#f87171" }}>
                                      {job.fit_score}
                                    </span>
                                  </div>
                                  <div className="flex gap-1.5 mt-2 flex-wrap">
                                    <a href={job.url} target="_blank" rel="noopener noreferrer"
                                      className="text-[10px] px-2 py-1 rounded-lg"
                                      style={{ background: "rgba(255,255,255,0.04)", color: "#64748b", border: "1px solid rgba(255,255,255,0.07)" }}>
                                      View job ↗
                                    </a>
                                    <button
                                      onClick={async () => {
                                        if (!mmJobId) return
                                        setMmEmailIdx(idx); setMmEmailLoading(true); setMmEmail(""); setMmEmailCopied(false)
                                        try { const r = await draftMarketEmail(mmJobId, idx); setMmEmail(r.email) }
                                        catch { setMmEmail("Could not draft email.") }
                                        finally { setMmEmailLoading(false) }
                                      }}
                                      className="text-[10px] px-2 py-1 rounded-lg"
                                      style={{ background: "rgba(255,255,255,0.04)", color: "#64748b", border: "1px solid rgba(255,255,255,0.07)" }}>
                                      Draft Email
                                    </button>
                                    <button
                                      onClick={async () => {
                                        setFormatCVLoading(true); setFormatCVCandidateId(selected.id); setFormatCVData(null); setFormatCVCopied(false); setFormatCVMode("sellin")
                                        try {
                                          const res = await formatCV(selected.id, "sellin")
                                          setFormatCVData(res.cv_data)
                                          setFormatCVBullets(res.pitch_bullets?.length ? [...res.pitch_bullets, "", ""].slice(0, 3) : ["", "", ""])
                                          setFormatCVNoTemplate(!res.used_template)
                                          setFormatCVHeaderImage(res.header_image ?? null)
                                          setFormatCVFooterImage(res.footer_image ?? null)
                                        } catch { setFormatCVData(null); setFormatCVCandidateId(null) }
                                        finally { setFormatCVLoading(false) }
                                      }}
                                      className="text-[10px] px-2 py-1 rounded-lg"
                                      style={{ background: "rgba(255,255,255,0.04)", color: "#64748b", border: "1px solid rgba(255,255,255,0.07)" }}>
                                      Sell-in CV
                                    </button>
                                  </div>
                                  {mmEmailIdx === idx && (
                                    <div className="mt-2 rounded-lg p-2.5" style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.07)" }}>
                                      {mmEmailLoading
                                        ? <div className="flex items-center gap-2"><span className="w-1 h-1 rounded-full bg-[#81e4c4] animate-pulse" /><span className="text-[10px] text-[#475569]">Drafting…</span></div>
                                        : <>
                                            <p className="text-[10px] text-[#94a3b8] whitespace-pre-wrap leading-relaxed">{mmEmail}</p>
                                            <div className="mt-1.5 flex gap-1.5">
                                              <button onClick={() => { navigator.clipboard.writeText(mmEmail); setMmEmailCopied(true); setTimeout(() => setMmEmailCopied(false), 2000) }}
                                                className="text-[10px] px-2 py-1 rounded-lg"
                                                style={{ background: "rgba(129,228,196,0.08)", color: mmEmailCopied ? "#81e4c4" : "#64748b", border: "1px solid rgba(129,228,196,0.15)" }}>
                                                {mmEmailCopied ? "Copied!" : "Copy"}
                                              </button>
                                              {(() => {
                                                const j = mmResults[mmEmailIdx ?? 0]
                                                const subj = encodeURIComponent(`${j?.role || "Opportunity"} at ${j?.company || ""}`)
                                                const body = encodeURIComponent(mmEmail)
                                                const to = encodeURIComponent(selected?.email || "")
                                                return (
                                                  <a href={`mailto:${to}?subject=${subj}&body=${body}`}
                                                    className="text-[10px] px-2 py-1 rounded-lg"
                                                    style={{ background: "rgba(129,228,196,0.08)", color: "#81e4c4", border: "1px solid rgba(129,228,196,0.15)", textDecoration: "none" }}>
                                                    Send ↗
                                                  </a>
                                                )
                                              })()}
                                            </div>
                                          </>
                                      }
                                    </div>
                                  )}
                                </div>
                              ))}

                              {/* Share results footer */}
                              {mmResults.length > 0 && (
                                <div className="px-3 py-2.5" style={{ borderTop: "1px solid rgba(255,255,255,0.05)" }}>
                                  {mmShareUrl ? (
                                    <div className="flex items-center gap-2">
                                      <input readOnly value={mmShareUrl}
                                        className="flex-1 text-[10px] bg-transparent text-[#64748b] truncate outline-none" />
                                      <button onClick={() => { navigator.clipboard.writeText(mmShareUrl); setMmShareCopied(true); setTimeout(() => setMmShareCopied(false), 2000) }}
                                        className="text-[10px] px-2 py-1 rounded-lg flex-shrink-0"
                                        style={{ background: "rgba(129,228,196,0.08)", color: mmShareCopied ? "#81e4c4" : "#64748b", border: "1px solid rgba(129,228,196,0.15)" }}>
                                        {mmShareCopied ? "Copied!" : "Copy link"}
                                      </button>
                                    </div>
                                  ) : (
                                    <button
                                      disabled={mmSharing}
                                      onClick={async () => {
                                        setMmSharing(true)
                                        try {
                                          const r = await shareMarketMap(selected.id)
                                          setMmShareUrl(r.share_url)
                                        } catch { /* silently ignore */ }
                                        finally { setMmSharing(false) }
                                      }}
                                      className="w-full text-[10px] py-1.5 rounded-lg font-medium transition-all"
                                      style={{ background: "rgba(129,228,196,0.08)", color: "#81e4c4", border: "1px solid rgba(129,228,196,0.2)" }}>
                                      {mmSharing ? "Creating link…" : "🔗 Share results (emails you a link)"}
                                    </button>
                                  )}
                                </div>
                              )}
                            </>
                          )}
                        </div>
                      )}

                      {/* Loading spinner */}
                      {!isInterview && formatCVLoading && formatCVCandidateId === selected.id && (
                        <div className="rounded-xl px-3 py-3 flex items-center gap-2" style={{ border: "1px solid rgba(129,228,196,0.2)", background: "rgba(129,228,196,0.04)" }}>
                          <span className="w-1.5 h-1.5 rounded-full bg-[#81e4c4] animate-pulse" />
                          <span className="text-xs text-[#81e4c4]">Formatting CV…</span>
                        </div>
                      )}

                      {/* CV upload for LinkedIn candidates */}
                      {selIsLI && showCVUpload && (
                        <div className="rounded-xl overflow-hidden" style={{ border: "1px solid rgba(129,228,196,0.18)", background: "rgba(129,228,196,0.03)" }}>
                          <div className="px-3 py-2.5" style={{ borderBottom: "1px solid rgba(129,228,196,0.1)" }}>
                            <p className="text-[10px] font-semibold text-[#81e4c4]">Upload this candidate&apos;s CV</p>
                            <p className="text-[10px] text-[#475569] mt-0.5">LinkedIn profiles don&apos;t include a CV — drop their latest one to format it.</p>
                          </div>
                          <label className="flex items-center gap-2.5 px-3 py-3 cursor-pointer hover:bg-white/[0.02] transition group">
                            <input type="file" accept=".pdf,.docx,.txt" className="hidden" onChange={e => setCVUploadFile(e.target.files?.[0] ?? null)} />
                            <div className="w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0"
                              style={{ background: "rgba(129,228,196,0.08)", border: "1px solid rgba(129,228,196,0.2)" }}>
                              <svg width="12" height="12" fill="none" stroke="#81e4c4" strokeWidth="1.8" viewBox="0 0 24 24"><path d="M4 16v2a2 2 0 002 2h12a2 2 0 002-2v-2M16 8l-4-4-4 4M12 4v12" strokeLinecap="round" strokeLinejoin="round"/></svg>
                            </div>
                            <div className="flex-1 min-w-0">
                              {cvUploadFile ? <p className="text-xs text-[#81e4c4] font-medium truncate">{cvUploadFile.name}</p>
                                : <p className="text-xs text-[#64748b] group-hover:text-[#94a3b8] transition">PDF, DOCX or TXT</p>}
                            </div>
                            {cvUploadFile && (
                              <button onClick={async e => {
                                e.preventDefault()
                                setShowCVUpload(false)
                                setFormatCVLoading(true)
                                setFormatCVCandidateId(selected.id)
                                setFormatCVData(null)
                                setFormatCVCopied(false)
                                try {
                                  if (project) await screenCV(project.id, cvUploadFile).catch(() => {})
                                  const res = await formatCV(selected.id, formatCVMode)
                                  setFormatCVData(res.cv_data)
                                  setFormatCVBullets(res.pitch_bullets?.length ? [...res.pitch_bullets, "", ""].slice(0, 3) : ["", "", ""])
                                  setFormatCVNoTemplate(!res.used_template)
                                  setFormatCVHeaderImage(res.header_image ?? null)
                                  setFormatCVFooterImage(res.footer_image ?? null)
                                } catch (e: unknown) {
                                  setFormatCVData(null)
                                  setFormatCVCandidateId(null)
                                } finally {
                                  setFormatCVLoading(false)
                                  setCVUploadFile(null)
                                }
                              }}
                                className="text-[10px] font-semibold rounded-lg px-2.5 py-1 flex-shrink-0 transition-all"
                                style={{ background: "#81e4c4", color: "#000" }}>Format →</button>
                            )}
                          </label>
                        </div>
                      )}

                      {/* Format CV result panel */}
                      {!isInterview && formatCVCandidateId === selected.id && formatCVData && (() => {
                        const d = formatCVData
                        const esc = (s: string) => s.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;")
                        const openPDF = () => {
                          const activeBullets = formatCVBullets.filter(b => b.trim())
                          // Summary: bold inline bullet divs (no table)
                          const summaryHtml = activeBullets.map(b =>
                            `<div style="display:flex;align-items:flex-start;gap:8px;margin:5px 0;font-size:10pt;font-weight:700;line-height:1.5;"><span style="flex-shrink:0;">•</span><span>${esc(b)}</span></div>`
                          ).join("")
                          // Experience: company dates LEFT only; role dates inline after title
                          const expHtml = (d.experience||[]).map(job => {
                            const rolesHtml = (job.roles||[]).map(r =>
                              `<tr><td style="border:none;padding:0;"></td><td style="border:none;font-weight:700;font-size:9.5pt;padding:4px 0 1px 0;">${esc(r.title)}${r.dates?`<span style="font-weight:400;font-size:8.5pt;color:#666;margin-left:8px;">${esc(r.dates)}</span>`:""}</td></tr>`+
                              (r.bullets||[]).map(b=>`<tr><td style="border:none;padding:0;"></td><td style="border:none;font-size:9pt;padding:2px 0;line-height:1.5;">• ${esc(b)}</td></tr>`).join("")
                            ).join("")
                            return `<tr><td style="border:none;color:#666;font-size:9pt;padding-top:14px;white-space:nowrap;vertical-align:top;">${esc(job.dates||"")}</td><td style="border:none;font-weight:700;font-size:10pt;padding-top:14px;">${esc(job.company)}</td></tr>${rolesHtml}`
                          }).join("")
                          const eduHtml = (d.education||[]).filter(e=>e.qualification).map(e=>
                            `<tr><td style="border:none;color:#666;font-size:9pt;padding-top:8px;white-space:nowrap;">${esc(e.dates||"")}</td><td style="border:none;padding-top:8px;"><div style="font-weight:700;font-size:9.5pt;">${esc(e.qualification)}</div>${e.institution?`<div style="font-size:9pt;color:#555;">${esc(e.institution)}</div>`:""}</td></tr>`
                          ).join("")
                          const hdr = formatCVHeaderImage
                          const ftr = formatCVFooterImage
                          const topPad = hdr ? "90px" : "16mm"
                          const botPad = ftr ? "80px" : "16mm"
                          const detailRows = [["Candidate Name", d.name||""], ["Position", d.position||""], ["Location", d.location||""], ...(d.availability?[["Availability", d.availability]]:[])].map(([lbl,val])=>`<tr><td style="background:#D4FF85;font-weight:700;font-size:9pt;padding:6px 10px;width:30%;border:1px solid #b8d435;">${esc(lbl)}</td><td style="padding:6px 10px;font-size:9.5pt;border:1px solid #b8d435;">${esc(val)}</td></tr>`).join("")
                          const html=`<!DOCTYPE html><html><head><meta charset="utf-8"><title>${esc(d.name||selected.name)} — CV</title><style>
*{box-sizing:border-box;margin:0;padding:0}
body{font-family:Arial,Helvetica,sans-serif;font-size:10pt;line-height:1.5;color:#111;padding:${topPad} 18mm ${botPad}}
table{width:100%;border-collapse:collapse}
td{vertical-align:top}
td:first-child{width:170px;min-width:170px}
.section-title{font-size:10pt;font-weight:700;text-decoration:underline;margin:16px 0 6px}
.sub-title{font-size:9pt;font-weight:700;margin:8px 0 3px}
${hdr?`.cv-header{position:fixed;top:0;left:0;right:0;width:100%;z-index:100}`:""}
${ftr?`.cv-footer{position:fixed;bottom:0;left:0;right:0;width:100%;z-index:100}`:""}
@media print{@page{margin:0}body{padding:${topPad} 18mm ${botPad}}}
</style></head><body>
${hdr?`<img class="cv-header" src="${hdr}" style="width:100%;display:block;" />`:""}
${ftr?`<img class="cv-footer" src="${ftr}" style="width:100%;display:block;" />`:""}
<table style="margin-bottom:18px;">${detailRows}</table>
${activeBullets.length?`<div class="section-title">Professional Summary</div><div style="margin:0;">${summaryHtml}</div>`:""}
${expHtml?`<div class="section-title">Professional Experience</div><table>${expHtml}</table>`:""}
${eduHtml?`<div class="section-title">Education</div><table>${eduHtml}</table>`:""}
${(d.languages?.length||d.certifications?.length||d.competencies?.length)?`<div class="section-title">Skills</div>${d.languages?.length?`<div class="sub-title">Languages</div><div style="font-size:9pt;line-height:1.7;">${d.languages.map(s=>"• "+esc(s)).join("<br>")}</div>`:""} ${d.certifications?.length?`<div class="sub-title">Certifications</div><div style="font-size:9pt;line-height:1.7;">${d.certifications.map(s=>"• "+esc(s)).join("<br>")}</div>`:""} ${d.competencies?.length?`<div class="sub-title">Competencies</div><div style="font-size:9pt;line-height:1.7;">${d.competencies.map(s=>"• "+esc(s)).join("<br>")}</div>`:""}`:""}
</body></html>`
                          const w = window.open("","_blank","width=820,height=960")
                          if (!w) return
                          w.document.write(html); w.document.close(); w.focus()
                          setTimeout(()=>w.print(), 400)
                        }
                        const copyText = () => {
                          const lines: string[] = []
                          lines.push(`${d.name} | ${d.position} | ${d.location}${d.availability ? " | " + d.availability : ""}`, "")
                          if (formatCVBullets.some(b=>b.trim())) { lines.push("PROFESSIONAL SUMMARY"); formatCVBullets.filter(b=>b.trim()).forEach(b=>lines.push("• " + b)); lines.push("") }
                          if (d.experience?.length) { lines.push("PROFESSIONAL EXPERIENCE"); d.experience.forEach(j=>{ lines.push(j.company + "  " + j.dates); j.roles.forEach(r=>{ lines.push("  " + r.title + "  " + r.dates); r.bullets.forEach(b=>lines.push("    • " + b)) }) }); lines.push("") }
                          if (d.education?.length) { lines.push("EDUCATION"); d.education.filter(e=>e.qualification).forEach(e=>{ lines.push(e.qualification + (e.institution?" — "+e.institution:"") + "  " + e.dates) }); lines.push("") }
                          const skills = [...(d.languages||[]),...(d.certifications||[]),...(d.competencies||[])]
                          if (skills.length) { lines.push("SKILLS"); skills.forEach(s=>lines.push("• " + s)) }
                          navigator.clipboard.writeText(lines.join("\n"))
                          setFormatCVCopied(true); setTimeout(()=>setFormatCVCopied(false), 2000)
                        }
                        return (
                          <div className="rounded-xl overflow-hidden" style={{ border: "1px solid rgba(129,228,196,0.2)", background: "rgba(129,228,196,0.04)" }}>
                            {/* Header */}
                            <div className="flex items-center justify-between px-3 py-2" style={{ borderBottom: "1px solid rgba(129,228,196,0.12)" }}>
                              <span className="text-[9px] font-bold uppercase tracking-widest text-[#81e4c4]">
                                Formatted CV · {formatCVMode === "sellin" ? "Sell-in" : "Full"}
                              </span>
                              <div className="flex items-center gap-2.5">
                                <button onClick={openPDF} className="text-[10px] font-semibold transition-all" style={{ color: "#81e4c4" }}>↓ PDF</button>
                                <button onClick={copyText} className="text-[10px] font-semibold transition-all" style={{ color: formatCVCopied ? "#4ade80" : "#81e4c4" }}>{formatCVCopied ? "✓ Copied!" : "Copy"}</button>
                                <button onClick={() => { setFormatCVCandidateId(null); setFormatCVData(null) }} className="text-[10px] text-[#475569] hover:text-[#94a3b8] transition-all leading-none">✕</button>
                              </div>
                            </div>
                            {/* Details row */}
                            <div className="px-3 pt-3 pb-2 flex gap-4 flex-wrap" style={{ borderBottom: "1px solid rgba(255,255,255,0.05)" }}>
                              {[["Name", d.name], ["Position", d.position], ["Location", d.location], ["Availability", d.availability]].filter(([,v])=>v).map(([k,v])=>(
                                <div key={k as string}>
                                  <p className="text-[8px] font-bold uppercase tracking-widest text-[#334155] mb-0.5">{k}</p>
                                  <p className="text-xs text-[#cbd5e1]">{v}</p>
                                </div>
                              ))}
                            </div>
                            {/* Editable pitch bullets */}
                            <div className="px-3 pt-2.5 pb-2 space-y-1" style={{ borderBottom: "1px solid rgba(255,255,255,0.05)" }}>
                              <p className="text-[9px] font-bold uppercase tracking-widest text-[#475569] mb-1">Professional Summary</p>
                              {formatCVBullets.map((bullet, i) => (
                                <div key={i} className="flex gap-1.5 items-start">
                                  <span className="text-[#81e4c4] opacity-50 text-[10px] mt-1.5 flex-shrink-0">•</span>
                                  <textarea value={bullet} onChange={e => setFormatCVBullets(prev => prev.map((b, j) => j === i ? e.target.value : b))}
                                    placeholder="Edit bullet…" rows={2}
                                    className="w-full text-xs text-[#94a3b8] leading-relaxed resize-none focus:outline-none bg-transparent placeholder-[#334155] font-medium" />
                                </div>
                              ))}
                            </div>
                            {/* Experience */}
                            {d.experience?.length > 0 && (
                              <div className="px-3 pt-2.5 pb-2" style={{ borderBottom: "1px solid rgba(255,255,255,0.05)" }}>
                                <p className="text-[9px] font-bold uppercase tracking-widest text-[#475569] mb-2">Professional Experience</p>
                                <div className="space-y-3">
                                  {d.experience.map((job, ji) => (
                                    <div key={ji}>
                                      <div className="flex items-baseline justify-between gap-2">
                                        <p className="text-xs font-bold text-[#cbd5e1]">{job.company}</p>
                                        <p className="text-[9px] text-[#475569] flex-shrink-0">{job.dates}</p>
                                      </div>
                                      {job.roles.map((r, ri) => (
                                        <div key={ri} className="mt-1">
                                          <div className="flex items-baseline justify-between gap-2">
                                            <p className="text-xs font-semibold text-[#81e4c4]">{r.title}</p>
                                            <p className="text-[9px] text-[#475569] flex-shrink-0">{r.dates}</p>
                                          </div>
                                          {r.bullets.map((b, bi) => (
                                            <p key={bi} className="text-xs text-[#64748b] mt-0.5 pl-2">• {b}</p>
                                          ))}
                                        </div>
                                      ))}
                                    </div>
                                  ))}
                                </div>
                              </div>
                            )}
                            {/* Education */}
                            {d.education?.some(e=>e.qualification) && (
                              <div className="px-3 pt-2.5 pb-2" style={{ borderBottom: "1px solid rgba(255,255,255,0.05)" }}>
                                <p className="text-[9px] font-bold uppercase tracking-widest text-[#475569] mb-1.5">Education</p>
                                {d.education.filter(e=>e.qualification).map((e, ei) => (
                                  <div key={ei} className="flex justify-between items-baseline gap-2">
                                    <div>
                                      <p className="text-xs font-semibold text-[#94a3b8]">{e.qualification}</p>
                                      {e.institution && <p className="text-[10px] text-[#475569]">{e.institution}</p>}
                                    </div>
                                    <p className="text-[9px] text-[#475569] flex-shrink-0">{e.dates}</p>
                                  </div>
                                ))}
                              </div>
                            )}
                            {/* Skills */}
                            {[...(d.languages||[]), ...(d.certifications||[]), ...(d.competencies||[])].length > 0 && (
                              <div className="px-3 pt-2.5 pb-3">
                                <p className="text-[9px] font-bold uppercase tracking-widest text-[#475569] mb-1.5">Skills</p>
                                <div className="flex flex-wrap gap-1">
                                  {[...(d.languages||[]), ...(d.certifications||[]), ...(d.competencies||[])].map((s, si) => (
                                    <span key={si} className="text-[9px] rounded-md px-1.5 py-0.5" style={{ background: "rgba(255,255,255,0.05)", color: "#64748b" }}>{s}</span>
                                  ))}
                                </div>
                              </div>
                            )}
                            {formatCVNoTemplate && (
                              <div className="px-3 pb-2.5 text-[9px] text-[#475569]">
                                No template uploaded — using standard layout. <span className="text-[#81e4c4] cursor-pointer hover:underline" onClick={() => window.open("/settings", "_blank")}>Upload your CV template in Settings →</span>
                              </div>
                            )}
                          </div>
                        )
                      })()}

                      {/* InMail draft (non-interview) */}
                      {!isInterview && inmailCandidateId === selected.id && (inmailLoading || inmailDraft) && (
                        <div className="rounded-xl overflow-hidden" style={{ border: "1px solid rgba(129,228,196,0.2)", background: "rgba(129,228,196,0.04)" }}>
                          <div className="flex items-center justify-between px-3 py-2" style={{ borderBottom: "1px solid rgba(129,228,196,0.12)" }}>
                            <span className="text-[9px] font-bold uppercase tracking-widest text-[#81e4c4]">InMail Draft</span>
                            <div className="flex items-center gap-2">
                              {inmailDraft && (
                                <button onClick={() => { navigator.clipboard.writeText(inmailDraft); setInmailCopied(true); setTimeout(() => setInmailCopied(false), 2000) }}
                                  className="text-[10px] font-semibold transition-all" style={{ color: inmailCopied ? "#4ade80" : "#81e4c4" }}>
                                  {inmailCopied ? "✓ Copied!" : "Copy"}
                                </button>
                              )}
                              <button onClick={() => { setInmailCandidateId(null); setInmailDraft("") }}
                                className="text-[10px] text-[#475569] hover:text-[#94a3b8] transition-all leading-none">✕</button>
                            </div>
                          </div>
                          {inmailLoading ? (
                            <div className="px-3 py-4 flex items-center gap-2">
                              <span className="w-1.5 h-1.5 rounded-full bg-[#81e4c4] animate-pulse" />
                              <span className="text-xs text-[#81e4c4]">Drafting…</span>
                            </div>
                          ) : (
                            <textarea value={inmailDraft} onChange={e => setInmailDraft(e.target.value)}
                              className="w-full text-xs text-[#94a3b8] p-3 leading-relaxed resize-none focus:outline-none bg-transparent" rows={8} />
                          )}
                        </div>
                      )}

                      {/* WhatsApp draft (non-interview) */}
                      {!isInterview && whatsappCandidateId === selected.id && (whatsappLoading || whatsappDraft) && (
                        <div className="rounded-xl overflow-hidden" style={{ border: "1px solid rgba(129,228,196,0.2)", background: "rgba(129,228,196,0.04)" }}>
                          <div className="flex items-center justify-between px-3 py-2" style={{ borderBottom: "1px solid rgba(129,228,196,0.12)" }}>
                            <span className="text-[9px] font-bold uppercase tracking-widest text-[#81e4c4]">WhatsApp Draft</span>
                            <div className="flex items-center gap-2">
                              {whatsappDraft && (
                                <button onClick={() => { navigator.clipboard.writeText(whatsappDraft); setWhatsappCopied(true); setTimeout(() => setWhatsappCopied(false), 2000) }}
                                  className="text-[10px] font-semibold transition-all" style={{ color: whatsappCopied ? "#4ade80" : "#81e4c4" }}>
                                  {whatsappCopied ? "✓ Copied!" : "Copy"}
                                </button>
                              )}
                              <button onClick={() => { setWhatsappCandidateId(null); setWhatsappDraft(""); setWhatsappPhone("") }}
                                className="text-[10px] text-[#475569] hover:text-[#94a3b8] transition-all leading-none">✕</button>
                            </div>
                          </div>
                          {whatsappLoading ? (
                            <div className="px-3 py-4 flex items-center gap-2">
                              <span className="w-1.5 h-1.5 rounded-full bg-[#81e4c4] animate-pulse" />
                              <span className="text-xs text-[#81e4c4]">Drafting…</span>
                            </div>
                          ) : (
                            <>
                              <textarea value={whatsappDraft} onChange={e => setWhatsappDraft(e.target.value)}
                                className="w-full text-xs text-[#94a3b8] p-3 leading-relaxed resize-none focus:outline-none bg-transparent" rows={5} />
                              <div className="px-3 pb-3 flex gap-2 items-center" style={{ borderTop: "1px solid rgba(129,228,196,0.08)" }}>
                                <input
                                  type="tel"
                                  value={whatsappPhone}
                                  onChange={e => setWhatsappPhone(e.target.value)}
                                  placeholder="+44 7700 900000"
                                  className="flex-1 text-xs rounded-lg px-2.5 py-2 focus:outline-none bg-transparent"
                                  style={{ border: "1px solid rgba(129,228,196,0.2)", color: "#94a3b8" }}
                                />
                                <a
                                  href={whatsappPhone ? `https://wa.me/${whatsappPhone.replace(/\D/g, "")}?text=${encodeURIComponent(whatsappDraft)}` : undefined}
                                  target="_blank" rel="noopener noreferrer"
                                  onClick={e => { if (!whatsappPhone) e.preventDefault() }}
                                  className="text-[10px] font-semibold rounded-lg px-2.5 py-2 transition-all whitespace-nowrap flex-shrink-0"
                                  style={whatsappPhone
                                    ? { background: "#81e4c4", color: "#000" }
                                    : { background: "rgba(129,228,196,0.1)", color: "#475569", cursor: "not-allowed" }}>
                                  Open in WhatsApp ↗
                                </a>
                              </div>
                            </>
                          )}
                        </div>
                      )}

                      {/* Email draft (non-interview) */}
                      {!isInterview && emailCandidateId === selected.id && (emailLoading || emailSubject || emailBody) && (
                        <div className="rounded-xl overflow-hidden" style={{ border: "1px solid rgba(99,102,241,0.2)", background: "rgba(99,102,241,0.04)" }}>
                          <div className="flex items-center justify-between px-3 py-2" style={{ borderBottom: "1px solid rgba(99,102,241,0.12)" }}>
                            <span className="text-[9px] font-bold uppercase tracking-widest" style={{ color: "#818cf8" }}>Email Draft</span>
                            <div className="flex items-center gap-2">
                              {(emailSubject || emailBody) && (
                                <button onClick={() => { navigator.clipboard.writeText(`Subject: ${emailSubject}\n\n${emailBody}`); setEmailCopied(true); setTimeout(() => setEmailCopied(false), 2000) }}
                                  className="text-[10px] font-semibold transition-all" style={{ color: emailCopied ? "#4ade80" : "#818cf8" }}>
                                  {emailCopied ? "✓ Copied!" : "Copy all"}
                                </button>
                              )}
                              <button onClick={() => { setEmailCandidateId(null); setEmailSubject(""); setEmailBody("") }}
                                className="text-[10px] text-[#475569] hover:text-[#94a3b8] transition-all leading-none">✕</button>
                            </div>
                          </div>
                          {emailLoading ? (
                            <div className="px-3 py-4 flex items-center gap-2">
                              <span className="w-1.5 h-1.5 rounded-full animate-pulse" style={{ background: "#818cf8" }} />
                              <span className="text-xs" style={{ color: "#818cf8" }}>Drafting…</span>
                            </div>
                          ) : (
                            <>
                              {emailSubject && (
                                <div className="px-3 pt-2.5 pb-1.5" style={{ borderBottom: "1px solid rgba(99,102,241,0.08)" }}>
                                  <span className="text-[9px] font-bold uppercase tracking-widest text-[#475569] mr-2">Subject</span>
                                  <input value={emailSubject} onChange={e => setEmailSubject(e.target.value)}
                                    className="text-xs text-[#cbd5e1] bg-transparent focus:outline-none w-full mt-0.5" />
                                </div>
                              )}
                              <textarea value={emailBody} onChange={e => setEmailBody(e.target.value)}
                                className="w-full text-xs text-[#94a3b8] p-3 leading-relaxed resize-none focus:outline-none bg-transparent" rows={8} />
                            </>
                          )}
                        </div>
                      )}

                      {/* Line draft (non-interview) */}
                      {!isInterview && lineCandidateId === selected.id && (lineLoading || lineDraft) && (
                        <div className="rounded-xl overflow-hidden" style={{ border: "1px solid rgba(0,185,0,0.2)", background: "rgba(0,185,0,0.04)" }}>
                          <div className="flex items-center justify-between px-3 py-2" style={{ borderBottom: "1px solid rgba(0,185,0,0.1)" }}>
                            <span className="text-[9px] font-bold uppercase tracking-widest" style={{ color: "#00B900" }}>Line Draft</span>
                            <div className="flex items-center gap-2">
                              {lineDraft && (
                                <button onClick={() => { navigator.clipboard.writeText(lineDraft); setLineCopied(true); setTimeout(() => setLineCopied(false), 2000) }}
                                  className="text-[10px] font-semibold transition-all" style={{ color: lineCopied ? "#4ade80" : "#00B900" }}>
                                  {lineCopied ? "✓ Copied!" : "Copy"}
                                </button>
                              )}
                              <button onClick={() => { setLineCandidateId(null); setLineDraft("") }}
                                className="text-[10px] text-[#475569] hover:text-[#94a3b8] transition-all leading-none">✕</button>
                            </div>
                          </div>
                          {lineLoading ? (
                            <div className="px-3 py-4 flex items-center gap-2">
                              <span className="w-1.5 h-1.5 rounded-full animate-pulse" style={{ background: "#00B900" }} />
                              <span className="text-xs" style={{ color: "#00B900" }}>Drafting…</span>
                            </div>
                          ) : (
                            <>
                              <textarea value={lineDraft} onChange={e => setLineDraft(e.target.value)}
                                className="w-full text-xs text-[#94a3b8] p-3 leading-relaxed resize-none focus:outline-none bg-transparent" rows={5} />
                              <div className="px-3 pb-3 flex justify-end" style={{ borderTop: "1px solid rgba(0,185,0,0.08)" }}>
                                <a
                                  href={`https://line.me/R/share?text=${encodeURIComponent(lineDraft)}`}
                                  target="_blank" rel="noopener noreferrer"
                                  className="text-[10px] font-semibold rounded-lg px-2.5 py-2 transition-all whitespace-nowrap"
                                  style={{ background: "#00B900", color: "#fff" }}>
                                  Share via Line ↗
                                </a>
                              </div>
                            </>
                          )}
                        </div>
                      )}

                      {/* Feedback form (interview pool) */}
                      {isInterview && showFeedback && (
                        <div className="rounded-xl overflow-hidden" style={{ border: "1px solid rgba(167,139,250,0.2)", background: "rgba(167,139,250,0.04)" }}>
                          <div className="px-3 py-2.5 space-y-3" style={{ borderBottom: "1px solid rgba(167,139,250,0.12)" }}>
                            {/* Round */}
                            <div>
                              <p className="text-[9px] font-bold uppercase tracking-widest text-[#64748b] mb-1.5">Interview Round</p>
                              <div className="flex gap-1.5">
                                {["1st", "2nd", "Final"].map(r => (
                                  <button key={r} onClick={() => setFbRound(r)}
                                    className="text-[10px] font-semibold px-2.5 py-1 rounded-lg transition-all"
                                    style={fbRound === r
                                      ? { background: "rgba(167,139,250,0.2)", color: "#a78bfa", border: "1px solid rgba(167,139,250,0.4)" }
                                      : { background: "rgba(255,255,255,0.03)", color: "#475569", border: "1px solid rgba(255,255,255,0.07)" }}>
                                    {r}
                                  </button>
                                ))}
                              </div>
                            </div>
                            {/* Outcome */}
                            <div>
                              <p className="text-[9px] font-bold uppercase tracking-widest text-[#64748b] mb-1.5">Outcome</p>
                              <div className="flex gap-1.5">
                                {([
                                  { key: "passed",   label: "✓ Passed",  active: "rgba(74,222,128,0.15)", color: "#4ade80",  border: "rgba(74,222,128,0.4)" },
                                  { key: "on_hold",  label: "⏸ Hold",    active: "rgba(251,191,36,0.15)", color: "#fbbf24",  border: "rgba(251,191,36,0.4)" },
                                  { key: "rejected", label: "✗ Rejected", active: "rgba(239,68,68,0.15)",  color: "#f87171",  border: "rgba(239,68,68,0.4)" },
                                ] as const).map(({ key, label, active, color, border }) => (
                                  <button key={key} onClick={() => setFbOutcome(key)}
                                    className="text-[10px] font-semibold px-2.5 py-1 rounded-lg transition-all flex-1"
                                    style={fbOutcome === key
                                      ? { background: active, color, border: `1px solid ${border}` }
                                      : { background: "rgba(255,255,255,0.03)", color: "#475569", border: "1px solid rgba(255,255,255,0.07)" }}>
                                    {label}
                                  </button>
                                ))}
                              </div>
                            </div>
                            {/* Rejection reason */}
                            {fbOutcome === "rejected" && (
                              <div>
                                <p className="text-[9px] font-bold uppercase tracking-widest text-[#64748b] mb-1.5">Reason</p>
                                <select value={fbReason} onChange={e => setFbReason(e.target.value)}
                                  className="w-full text-xs rounded-lg px-2.5 py-2 focus:outline-none transition appearance-none"
                                  style={{ background: "rgba(0,0,0,0.3)", border: "1px solid rgba(255,255,255,0.1)", color: fbReason ? "#94a3b8" : "#475569" }}>
                                  <option value="">Select reason…</option>
                                  <option>Overqualified</option>
                                  <option>Underqualified</option>
                                  <option>Culture fit</option>
                                  <option>Salary mismatch</option>
                                  <option>Stronger candidate chosen</option>
                                  <option>Candidate withdrew</option>
                                  <option>Other</option>
                                </select>
                              </div>
                            )}
                            {/* Notes */}
                            <div>
                              <p className="text-[9px] font-bold uppercase tracking-widest text-[#64748b] mb-1.5">Notes</p>
                              <textarea value={fbNotes} onChange={e => setFbNotes(e.target.value)}
                                placeholder="Any additional context…"
                                rows={2}
                                className="w-full text-xs rounded-lg px-2.5 py-2 focus:outline-none resize-none transition placeholder:text-[#2a2a2a]"
                                style={{ background: "rgba(0,0,0,0.3)", border: "1px solid rgba(255,255,255,0.1)", color: "#94a3b8", caretColor: "#a78bfa" }} />
                            </div>
                          </div>
                          <div className="px-3 py-2.5 flex items-center gap-2">
                            <button
                              disabled={!fbOutcome || savingFeedback}
                              onClick={async () => {
                                setSavingFeedback(true)
                                try {
                                  const fb = { round: fbRound, outcome: fbOutcome, reason: fbReason, notes: fbNotes }
                                  await updateCandidateFeedback(selected.id, fb)
                                  setCandidates(prev => prev.map(c => c.id === selected.id ? { ...c, interview_feedback: fb } : c))
                                  setSelected(prev => prev ? { ...prev, interview_feedback: fb } : prev)
                                  setSavedFeedback(true); setTimeout(() => setSavedFeedback(false), 2000)
                                  if (fbOutcome === "passed") handleMoveStage(selected.id, "offer")
                                  else if (fbOutcome === "rejected") handleMoveStage(selected.id, "screening")
                                } catch { /* silent */ }
                                setSavingFeedback(false)
                              }}
                              className="flex-1 text-xs font-semibold rounded-lg py-2 transition-all disabled:opacity-40"
                              style={{ background: savedFeedback ? "rgba(74,222,128,0.15)" : "rgba(167,139,250,0.15)", color: savedFeedback ? "#4ade80" : "#a78bfa", border: `1px solid ${savedFeedback ? "rgba(74,222,128,0.3)" : "rgba(167,139,250,0.3)"}` }}>
                              {savedFeedback ? "✓ Saved" : savingFeedback ? "Saving…" : fbOutcome === "passed" ? "Save & Move to Offer →" : fbOutcome === "rejected" ? "Save & Move to Pool ←" : "Save Feedback"}
                            </button>
                          </div>
                        </div>
                      )}

                      {/* Notes panel (all pools) */}
                      {showNotes && (
                        <div className="rounded-xl overflow-hidden" style={{ border: "1px solid rgba(129,228,196,0.18)", background: "rgba(129,228,196,0.03)" }}>
                          <textarea value={notesText} onChange={e => setNotesText(e.target.value)}
                            placeholder="Recruiter notes — visible only to you…"
                            rows={4}
                            className="w-full text-xs p-3 leading-relaxed resize-none focus:outline-none bg-transparent placeholder:text-[#2a2a2a]"
                            style={{ color: "#94a3b8", caretColor: "#81e4c4" }} />
                          <div className="px-3 pb-2.5 flex justify-end">
                            <button disabled={savingNotes}
                              onClick={async () => {
                                setSavingNotes(true)
                                try {
                                  await updateCandidateNotes(selected.id, notesText)
                                  setCandidates(prev => prev.map(c => c.id === selected.id ? { ...c, candidate_notes: notesText } : c))
                                  setSelected(prev => prev ? { ...prev, candidate_notes: notesText } : prev)
                                  setSavedNotes(true); setTimeout(() => setSavedNotes(false), 2000)
                                } catch { /* silent */ }
                                setSavingNotes(false)
                              }}
                              className="text-[10px] font-semibold px-3 py-1.5 rounded-lg transition-all disabled:opacity-40"
                              style={{ background: "rgba(129,228,196,0.12)", color: savedNotes ? "#4ade80" : "#81e4c4", border: "1px solid rgba(129,228,196,0.25)" }}>
                              {savedNotes ? "✓ Saved" : savingNotes ? "Saving…" : "Save Notes"}
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  )
                })()}

                {/* Pipeline stage buttons */}
                <div className="space-y-1.5 pt-1">
                  <p className="text-[9px] font-bold uppercase tracking-widest text-[#475569] px-0.5">Move to pipeline</p>
                  <div className="grid grid-cols-2 gap-1.5">
                    {selectedStage !== "contacted" && selectedStage !== "interview" && selectedStage !== "offer" && selectedStage !== "placed" && (
                      <button
                        onClick={() => handleMoveStage(selected.id, "contacted")}
                        disabled={movingStageId === selected.id}
                        className="text-xs font-semibold rounded-xl py-2.5 transition-all disabled:opacity-40"
                        style={{ background: "rgba(56,189,248,0.08)", color: "#38bdf8", border: "1px solid rgba(56,189,248,0.2)" }}>
                        {movingStageId === selected.id ? "…" : "→ Contacted"}
                      </button>
                    )}
                    {selectedStage !== "interview" && selectedStage !== "offer" && selectedStage !== "placed" && (
                      <button
                        onClick={() => handleMoveStage(selected.id, "interview")}
                        disabled={movingStageId === selected.id}
                        className="text-xs font-semibold rounded-xl py-2.5 transition-all disabled:opacity-40"
                        style={{ background: "rgba(167,139,250,0.08)", color: "#a78bfa", border: "1px solid rgba(167,139,250,0.2)" }}>
                        {movingStageId === selected.id ? "…" : "→ Interview"}
                      </button>
                    )}
                    {selectedStage !== "offer" && selectedStage !== "placed" && (
                      <button
                        onClick={() => handleMoveStage(selected.id, "offer")}
                        disabled={movingStageId === selected.id}
                        className="text-xs font-semibold rounded-xl py-2.5 transition-all disabled:opacity-40"
                        style={{ background: "rgba(251,146,60,0.08)", color: "#fb923c", border: "1px solid rgba(251,146,60,0.2)" }}>
                        {movingStageId === selected.id ? "…" : "→ Offer"}
                      </button>
                    )}
                    {selectedStage !== "placed" && (
                      <button
                        onClick={() => handleMoveStage(selected.id, "placed")}
                        disabled={movingStageId === selected.id}
                        className="text-xs font-semibold rounded-xl py-2.5 transition-all disabled:opacity-40"
                        style={{ background: "rgba(129,228,196,0.08)", color: "#81e4c4", border: "1px solid rgba(129,228,196,0.18)" }}>
                        {movingStageId === selected.id ? "…" : "✓ Placed"}
                      </button>
                    )}
                    {selectedStage !== "screening" && (
                      <button
                        onClick={() => handleMoveStage(selected.id, "screening")}
                        disabled={movingStageId === selected.id}
                        className="text-xs font-semibold rounded-xl py-2.5 transition-all disabled:opacity-40"
                        style={{ background: "rgba(255,255,255,0.03)", color: "#475569", border: "1px solid rgba(255,255,255,0.07)" }}>
                        {movingStageId === selected.id ? "…" : "← Back to Pool"}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          ) : (

            /* JD + Calibration */
            <div className="rounded-2xl overflow-hidden" style={{ border: "1px solid rgba(255,255,255,0.09)", background: "#161616" }}>
              {/* Job Description */}
              <div className="p-4" style={{ borderBottom: "1px solid rgba(255,255,255,0.07)" }}>
                <div className="flex items-center justify-between mb-3">
                  <span className="text-[10px] font-bold uppercase tracking-widest text-[#475569]">Job Description</span>
                  {!editingJd && (
                    <button onClick={() => setEditingJd(true)}
                      className="flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-1 rounded-lg transition-all"
                      style={{ color: "#81e4c4", background: "rgba(129,228,196,0.1)", border: "1px solid rgba(129,228,196,0.25)" }}>
                      <svg width="10" height="10" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z" strokeLinecap="round" strokeLinejoin="round"/></svg>
                      Edit JD
                    </button>
                  )}
                </div>
                {editingJd ? (
                  <>
                    <textarea value={jdDraft} onChange={e => setJdDraft(e.target.value)} rows={12}
                      className="w-full text-xs text-[#cbd5e1] rounded-xl p-3 leading-relaxed resize-none focus:outline-none transition"
                      style={{ background: "rgba(0,0,0,0.4)", border: "1px solid rgba(255,255,255,0.1)", caretColor: "#81e4c4" }} />
                    <div className="flex gap-2 mt-2">
                      <button onClick={async () => { setSaving(true); try { const u = await updateProject(project.id, { jd_text: jdDraft }); setProject(p => p ? { ...p, jd_text: u.jd_text } : p); setEditingJd(false) } catch {} setSaving(false) }}
                        disabled={saving} className="flex-1 text-xs rounded-lg py-2 font-semibold transition disabled:opacity-50"
                        style={{ background: "#81e4c4", color: "#000" }}>{saving ? "Saving…" : "Save"}</button>
                      <button onClick={() => { setJdDraft(project.jd_text || ""); setEditingJd(false) }}
                        className="text-xs text-[#475569] hover:text-[#94a3b8] transition px-3">Cancel</button>
                    </div>
                  </>
                ) : (
                  <p className="text-xs text-[#64748b] leading-relaxed whitespace-pre-wrap line-clamp-[20]">
                    {project.jd_text || <span className="text-[#3a3a3a] italic">No JD added yet.</span>}
                  </p>
                )}
              </div>

              {/* Calibration — chat style */}
              <div className="px-4 pt-4 pb-5">

                {/* El Jefe message row */}
                <div className="flex gap-2.5 items-start mb-2">
                  {/* Symbol avatar */}
                  <div className="w-7 h-7 rounded-full flex-shrink-0 flex items-center justify-center"
                    style={{ background: "rgba(129,228,196,0.1)", border: "1px solid rgba(129,228,196,0.22)" }}>
                    <svg viewBox="0 8 100 80" width="16" height="16" xmlns="http://www.w3.org/2000/svg">
                      <path fill="#81e4c4" d="M87.5,46.25H77.085L69.38,23.149c-1.37-4.122-5.226-6.899-9.569-6.899h-9.393h-9.397c-4.34,0-8.2,2.778-9.569,6.899L23.75,46.25H12.5c-4.142,0-7.5,3.358-7.5,7.5c0,4.142,3.358,7.5,7.5,7.5h75c4.142,0,7.5-3.358,7.5-7.5C95,49.608,91.642,46.25,87.5,46.25z"/>
                      <path fill="#81e4c4" d="M80,68.75h-3.768C73.831,66.349,70.58,65,67.186,65H57.5c-2.073,0-3.75,1.679-3.75,3.75h-7.5c0-2.071-1.677-3.75-3.75-3.75h-9.697c-3.395,0-6.651,1.35-9.053,3.75H20c-1.037,0-1.875,0.839-1.875,1.875S18.963,72.5,20,72.5h5.572l2.565,5.277c0.264,0.674,0.601,1.315,1.011,1.91c1.692,2.455,4.522,4.063,7.727,4.063c2.472,0,4.724-0.956,6.401-2.525c1.831-1.708,2.974-4.144,2.974-6.85c0-0.929,0-1.508,0-1.875h7.5c0,0.367,0,0.946,0,1.875c0,2.706,1.143,5.142,2.974,6.85c1.677,1.569,3.929,2.525,6.401,2.525c3.211,0,6.046-1.615,7.738-4.08c0.406-0.589,0.74-1.223,1-1.89l2.57-5.281H80c1.036,0,1.875-0.839,1.875-1.875S81.036,68.75,80,68.75z"/>
                    </svg>
                  </div>

                  {/* Bubble */}
                  <div className="flex-1 rounded-2xl rounded-tl-sm px-3 py-2.5"
                    style={{ background: "rgba(129,228,196,0.07)", border: "1px solid rgba(129,228,196,0.15)" }}>
                    <p className="text-[11px] font-semibold text-[#81e4c4] leading-snug">What should I know that the JD doesn&apos;t say?</p>
                    <p className="text-[10px] text-[#3d6b56] mt-0.5 leading-relaxed">Must-haves, deal-breakers, culture notes — the more specific, the sharper my scoring.</p>
                  </div>
                </div>

                {/* Quick chips — always visible when not editing */}
                {!editingCalib && (
                  <div className="flex flex-wrap gap-1.5 pl-9 mb-2">
                    {["Must-haves", "Deal-breakers", "Culture fit", "Salary range"].map(chip => (
                      <button key={chip}
                        onClick={() => { setCalibDraft(d => d ? `${d}\n${chip}: ` : `${chip}: `); setEditingCalib(true) }}
                        className="text-[10px] px-2 py-0.5 rounded-full transition-all"
                        style={{ background: "rgba(129,228,196,0.06)", color: "#4a7a66", border: "1px solid rgba(129,228,196,0.15)" }}
                        onMouseEnter={e => { e.currentTarget.style.color="#81e4c4"; e.currentTarget.style.borderColor="rgba(129,228,196,0.35)"; e.currentTarget.style.background="rgba(129,228,196,0.1)" }}
                        onMouseLeave={e => { e.currentTarget.style.color="#4a7a66"; e.currentTarget.style.borderColor="rgba(129,228,196,0.15)"; e.currentTarget.style.background="rgba(129,228,196,0.06)" }}>
                        + {chip}
                      </button>
                    ))}
                  </div>
                )}

                {/* User reply area */}
                <div className="pl-9">
                  {editingCalib ? (
                    <>
                      <textarea autoFocus value={calibDraft} onChange={e => setCalibDraft(e.target.value)}
                        rows={4} placeholder="e.g. Must have P&L ownership. No agency-side. Fintech background preferred."
                        className="w-full text-xs text-[#cbd5e1] rounded-xl px-3 py-2.5 leading-relaxed resize-none focus:outline-none transition placeholder:text-[#2a2a2a]"
                        style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.1)", caretColor: "#81e4c4" }} />
                      <div className="flex gap-2 mt-2">
                        <button
                          onClick={async () => {
                            setSaving(true)
                            try {
                              const u = await updateProject(project.id, { hiring_manager_notes: calibDraft })
                              setProject(p => p ? { ...p, hiring_manager_notes: u.hiring_manager_notes } : p)
                              setEditingCalib(false)
                            } catch {}
                            setSaving(false)
                          }}
                          disabled={saving}
                          className="flex-1 text-xs rounded-lg py-1.5 font-semibold transition disabled:opacity-50"
                          style={{ background: "#81e4c4", color: "#000" }}>
                          {saving ? "Saving…" : "Send ↑"}
                        </button>
                        <button onClick={() => { setCalibDraft(project.hiring_manager_notes || ""); setEditingCalib(false) }}
                          className="text-[10px] text-[#475569] hover:text-[#94a3b8] transition px-3">Cancel</button>
                      </div>
                    </>
                  ) : project.hiring_manager_notes ? (
                    <>
                      <div className="rounded-xl px-3 py-2.5" style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)" }}>
                        <p className="text-xs text-[#94a3b8] leading-relaxed whitespace-pre-wrap">{project.hiring_manager_notes}</p>
                      </div>
                      <button onClick={() => { setCalibDraft(project.hiring_manager_notes || ""); setEditingCalib(true) }}
                        className="mt-1.5 text-[10px] text-[#2a2a2a] hover:text-[#81e4c4] transition">
                        ✏ Edit
                      </button>
                    </>
                  ) : (
                    <button onClick={() => setEditingCalib(true)}
                      className="w-full text-left rounded-xl px-3 py-2.5 transition-all group"
                      style={{ background: "rgba(255,255,255,0.025)", border: "1px dashed rgba(255,255,255,0.08)" }}>
                      <p className="text-xs text-[#2a2a2a] group-hover:text-[#475569] transition">Reply to El Jefe…</p>
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

      </div>

      {/* Preview similar candidates notification */}
      {previewNotif && previewNotif.length > 0 && (
        <div className="fixed bottom-6 right-6 z-50 max-w-sm w-full">
          <div className="relative rounded-2xl p-4 shadow-2xl"
            style={{ background: "#0d1a14", border: "1px solid rgba(129,228,196,0.25)", boxShadow: "0 0 40px rgba(129,228,196,0.08)" }}>
            <div className="absolute inset-x-0 top-0 h-px rounded-t-2xl"
              style={{ background: "linear-gradient(90deg, transparent, rgba(129,228,196,0.4), transparent)" }} />
            <div className="flex items-start gap-3">
              <div className="w-7 h-7 rounded-full flex-shrink-0 flex items-center justify-center mt-0.5"
                style={{ background: "rgba(129,228,196,0.1)", border: "1px solid rgba(129,228,196,0.22)" }}>
                <svg viewBox="0 8 100 80" width="16" height="16" xmlns="http://www.w3.org/2000/svg">
                  <path fill="#81e4c4" d="M87.5,46.25H77.085L69.38,23.149c-1.37-4.122-5.226-6.899-9.569-6.899h-9.393h-9.397c-4.34,0-8.2,2.778-9.569,6.899L23.75,46.25H12.5c-4.142,0-7.5,3.358-7.5,7.5c0,4.142,3.358,7.5,7.5,7.5h75c4.142,0,7.5-3.358,7.5-7.5C95,49.608,91.642,46.25,87.5,46.25z"/>
                  <path fill="#81e4c4" d="M80,68.75h-3.768C73.831,66.349,70.58,65,67.186,65H57.5c-2.073,0-3.75,1.679-3.75,3.75h-7.5c0-2.071-1.677-3.75-3.75-3.75h-9.697c-3.395,0-6.651,1.35-9.053,3.75H20c-1.037,0-1.875,0.839-1.875,1.875S18.963,72.5,20,72.5h5.572l2.565,5.277c0.264,0.674,0.601,1.315,1.011,1.91c1.692,2.455,4.522,4.063,7.727,4.063c2.472,0,4.724-0.956,6.401-2.525c1.831-1.708,2.974-4.144,2.974-6.85c0-0.929,0-1.508,0-1.875h7.5c0,0.367,0,0.946,0,1.875c0,2.706,1.143,5.142,2.974,6.85c1.677,1.569,3.929,2.525,6.401,2.525c3.211,0,6.046-1.615,7.738-4.08c0.406-0.589,0.74-1.223,1-1.89l2.57-5.281H80c1.036,0,1.875-0.839,1.875-1.875S81.036,68.75,80,68.75z"/>
                </svg>
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-[#e2e8f0] leading-snug">
                  {previewNotif.length} candidate{previewNotif.length > 1 ? "s" : ""} already match this role
                </p>
                <p className="text-[11px] text-[#64748b] mt-0.5">Scored against this JD — ready to add</p>
                <div className="mt-3 space-y-1.5">
                  {previewNotif.slice(0, 3).map(c => (
                    <div key={c.id} className="flex items-center gap-2.5 rounded-xl px-2.5 py-2"
                      style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.05)" }}>
                      <div className="w-7 h-7 rounded-lg flex-shrink-0 flex items-center justify-center text-[11px] font-black tabular-nums"
                        style={{ background: c.score >= 80 ? "rgba(74,222,128,0.1)" : "rgba(251,191,36,0.1)", color: c.score >= 80 ? "#4ade80" : "#fbbf24", border: `1px solid ${c.score >= 80 ? "rgba(74,222,128,0.28)" : "rgba(251,191,36,0.28)"}` }}>
                        {c.score}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-semibold text-[#cbd5e1] truncate">{c.name}</p>
                        <p className="text-[10px] truncate" style={{ color: "#4a9e7a" }}>{c.fit} · from {c.from_project}</p>
                      </div>
                    </div>
                  ))}
                  {previewNotif.length > 3 && (
                    <p className="text-[10px] text-[#475569] pl-1">+{previewNotif.length - 3} more</p>
                  )}
                </div>
                <div className="flex items-center gap-2 mt-3">
                  <button
                    disabled={previewRescreening}
                    onClick={async () => {
                      if (!previewNotif || previewRescreening) return
                      setPreviewRescreening(true)
                      let firstAdded: typeof candidates[0] | null = null
                      try {
                        for (const c of previewNotif) {
                          try {
                            const nc = c.source === "talent_pool"
                              ? await screenTalentPoolEntry(c.id, id)
                              : await rescreenSuggestion(id, c.id)
                            if (!firstAdded) firstAdded = nc
                            setCandidates(prev => [...prev, nc].sort((a, b) => (b.score ?? 0) - (a.score ?? 0)))
                          } catch (e: unknown) {
                            if (e instanceof Error && e.message === "INSUFFICIENT_CREDITS") { setError("Not enough credits."); break }
                          }
                        }
                      } finally {
                        setPreviewRescreening(false)
                        setPreviewNotif(null)
                        if (firstAdded) setSelected(firstAdded)
                      }
                    }}
                    className="flex-1 text-[11px] font-semibold rounded-lg py-2 transition-all disabled:opacity-50"
                    style={{ background: "#81e4c4", color: "#000" }}>
                    {previewRescreening ? "Adding…" : `Re-screen all — ${previewNotif.length} credit${previewNotif.length > 1 ? "s" : ""}`}
                  </button>
                  <button onClick={() => setPreviewNotif(null)}
                    className="text-[11px] text-[#475569] hover:text-[#94a3b8] transition px-2">
                    Dismiss
                  </button>
                </div>
              </div>
              <button onClick={() => setPreviewNotif(null)} className="text-[#475569] hover:text-[#94a3b8] text-xs mt-0.5 flex-shrink-0">✕</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
