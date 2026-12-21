"use client"
import React, { useEffect, useState } from "react"
import Image from "next/image"
import { getShareData, postShareComment, postShareDecision, ShareData, ShareCandidate } from "@/lib/api"
import { ChevronDown, ChevronUp, Send, Check, MessageSquare, AlertCircle, FileText, ThumbsUp, HelpCircle, ThumbsDown, StickyNote } from "lucide-react"

const FIT_CONFIG = {
  "Strong fit": {
    color: "#3dd47a",
    bg: "rgba(61,212,122,0.10)",
    border: "rgba(61,212,122,0.30)",
    dot: "#3dd47a",
    label: "Strong fit",
  },
  "Good fit": {
    color: "#f59e0b",
    bg: "rgba(245,158,11,0.10)",
    border: "rgba(245,158,11,0.30)",
    dot: "#f59e0b",
    label: "Good fit",
  },
}

function fitConfig(label: string) {
  return FIT_CONFIG[label as keyof typeof FIT_CONFIG] ?? FIT_CONFIG["Good fit"]
}

function getInitials(name: string) {
  return name.split(" ").slice(0, 2).map(w => w[0]).join("").toUpperCase()
}

interface CommentState {
  name: string
  text: string
  submitting: boolean
  submitted: boolean
  error: string
}

const DECISIONS = [
  { key: "interested",   label: "Interested",       sub: "Please arrange an interview",   color: "#3dd47a", bg: "rgba(61,212,122,0.10)",  border: "rgba(61,212,122,0.30)"  },
  { key: "need_more",    label: "Need more info",   sub: "Please send additional details", color: "#f59e0b", bg: "rgba(245,158,11,0.10)",  border: "rgba(245,158,11,0.30)"  },
  { key: "not_suitable", label: "Not suitable",     sub: "Not progressing this candidate", color: "#f87171", bg: "rgba(248,113,113,0.08)", border: "rgba(248,113,113,0.3)" },
]

function renderCVText(text: string): React.ReactNode {
  const lines = text.split("\n")
  const nodes: React.ReactNode[] = []
  for (let i = 0; i < lines.length; i++) {
    const trimmed = lines[i].trim()
    if (!trimmed) { nodes.push(<div key={`sp${i}`} style={{ height: "5px" }} />); continue }
    const isSectionHeader =
      (/^[A-Z][A-Z\s\-&\/]{3,}:?$/.test(trimmed) && trimmed.length < 55) ||
      /^(Professional Summary|Professional Experience|Work Experience|Employment|Key Achievements|Education|Qualifications|Skills|Technical Skills|Languages|Certifications|Competencies|Awards|Interests|Profile|Career Summary)/i.test(trimmed)
    if (isSectionHeader) {
      nodes.push(<div key={i} style={{ fontWeight: "700", textDecoration: "underline", marginTop: "16px", marginBottom: "5px", fontSize: "10pt" }}>{trimmed}</div>)
      continue
    }
    if (/^[•\-\*]\s/.test(trimmed) || /^\d+\.\s/.test(trimmed)) {
      nodes.push(
        <div key={i} style={{ display: "flex", gap: "8px", marginBottom: "2px", fontSize: "9.5pt", lineHeight: "1.5" }}>
          <span style={{ flexShrink: 0 }}>•</span>
          <span>{trimmed.replace(/^[•\-\*\d\.]+\s*/, "")}</span>
        </div>
      )
      continue
    }
    const isDateLine = /\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\s+\d{4}|\b\d{4}\s*[-–]\s*(\d{4}|Present|Current)/i.test(trimmed)
    if (isDateLine) {
      nodes.push(<div key={i} style={{ color: "#666", fontSize: "9pt", marginTop: "10px", marginBottom: "2px" }}>{trimmed}</div>)
      continue
    }
    nodes.push(<div key={i} style={{ fontSize: "9.5pt", lineHeight: "1.5", marginBottom: "1px" }}>{trimmed}</div>)
  }
  return <>{nodes}</>
}

export default function SharePageContent({ token }: { token: string }) {
  const [data, setData] = useState<ShareData | null>(null)
  const [loading, setLoading] = useState(true)
  const [expired, setExpired] = useState(false)
  const [expanded, setExpanded] = useState<Record<string, boolean>>({})
  const [comments, setComments] = useState<Record<string, CommentState>>({})
  const [cvModal, setCvModal] = useState<string | null>(null)
  const [decisions, setDecisions] = useState<Record<string, string>>(() => {
    if (typeof window === "undefined") return {}
    try { return JSON.parse(localStorage.getItem(`eljefe_decisions_${token}`) || "{}") } catch { return {} }
  })
  const [decisionLoading, setDecisionLoading] = useState<Record<string, boolean>>({})

  useEffect(() => {
    getShareData(token)
      .then(d => { setData(d); setLoading(false) })
      .catch(e => {
        if (e.message === "EXPIRED") setExpired(true)
        setLoading(false)
      })
  }, [token])

  const toggleExpand = (id: string) =>
    setExpanded(prev => ({ ...prev, [id]: !prev[id] }))

  const getComment = (id: string): CommentState =>
    comments[id] ?? { name: "", text: "", submitting: false, submitted: false, error: "" }

  const updateComment = (id: string, patch: Partial<CommentState>) =>
    setComments(prev => ({ ...prev, [id]: { ...getComment(id), ...patch } }))

  const submitComment = async (candidate: ShareCandidate) => {
    const c = getComment(candidate.id)
    if (!c.name.trim() || !c.text.trim()) {
      updateComment(candidate.id, { error: "Please enter your name and a comment." })
      return
    }
    updateComment(candidate.id, { submitting: true, error: "" })
    try {
      await postShareComment(token, candidate.id, c.name.trim(), c.text.trim())
      updateComment(candidate.id, { submitting: false, submitted: true })
    } catch {
      updateComment(candidate.id, { submitting: false, error: "Failed to submit — please try again." })
    }
  }

  const submitDecision = async (candidateId: string, decision: string) => {
    setDecisionLoading(prev => ({ ...prev, [candidateId]: true }))
    try {
      await postShareDecision(token, candidateId, decision)
      const updated = { ...decisions, [candidateId]: decision }
      setDecisions(updated)
      if (typeof window !== "undefined") localStorage.setItem(`eljefe_decisions_${token}`, JSON.stringify(updated))
    } catch { /* silent — decision still shown locally */ }
    setDecisionLoading(prev => ({ ...prev, [candidateId]: false }))
  }

  if (loading) return (
    <div className="min-h-screen bg-[#0a0a0a] flex items-center justify-center">
      <div className="flex flex-col items-center gap-4">
        <div className="w-8 h-8 border border-[#81e4c4]/30 border-t-[#81e4c4] rounded-full animate-spin" />
        <p className="text-[#94a3b8] text-sm">Loading shortlist…</p>
      </div>
    </div>
  )

  if (expired) return (
    <div className="min-h-screen bg-[#0a0a0a] flex items-center justify-center p-6">
      <div className="text-center space-y-2">
        <div className="w-10 h-10 rounded-full bg-[#1a1a1a] border border-[#2a2a2a] flex items-center justify-center mx-auto mb-3">
          <AlertCircle size={18} className="text-[#7b8aa0]" />
        </div>
        <p className="text-[#94a3b8] text-sm font-medium">This link has expired</p>
        <p className="text-[#7b8aa0] text-xs">Please ask your recruiter for a new link.</p>
      </div>
    </div>
  )

  if (data?.closed) return (
    <div className="min-h-screen bg-[#0a0a0a] flex items-center justify-center p-6">
      <div className="text-center space-y-2 max-w-sm">
        <Image src="/logo.png" alt="El Jefe" width={100} height={28} className="object-contain h-7 w-auto mx-auto mb-4" />
        <p className="text-white text-[16px] font-medium">This role is now closed</p>
        <p className="text-[#94a3b8] text-[13px] leading-relaxed">
          {data.title} is no longer open, so the shortlist has been taken down. Thank you for your time. Please contact your recruiter if you have any questions.
        </p>
      </div>
    </div>
  )

  if (!data) return (
    <div className="min-h-screen bg-[#0a0a0a] flex items-center justify-center p-6">
      <div className="text-center space-y-2">
        <p className="text-[#94a3b8] text-sm font-medium">Link not found</p>
        <p className="text-[#7b8aa0] text-xs">This link may have been revoked or never existed.</p>
      </div>
    </div>
  )

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-[#e2e8f0]">
      {/* Header */}
      <header className="border-b border-[#1a1a1a] bg-black/90 backdrop-blur-md sticky top-0 z-20">
        <div className="max-w-2xl mx-auto px-5 h-14 flex items-center justify-between">
          <Image src="/logo.png" alt="El Jefe" width={100} height={28} className="object-contain h-7 w-auto" />
          <div className="text-right">
            <p className="text-xs text-white truncate max-w-[220px]">{data.title}</p>
            {data.company && <p className="text-[11px] text-[#94a3b8] mt-0.5">Prepared for {data.company}</p>}
          </div>
        </div>
      </header>

      {/* Hero strip */}
      <div className="border-b border-[#1a1a1a]">
        <div className="max-w-2xl mx-auto px-5 pt-8 pb-6">
          <div className="flex items-end justify-between gap-4">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#81e4c4] mb-1.5">Candidate shortlist</p>
              <h1 className="text-[26px] font-medium text-white leading-tight tracking-tight">
                {data.candidates.length} candidate{data.candidates.length !== 1 ? "s" : ""} for your review
              </h1>
              <p className="text-[13px] text-[#94a3b8] mt-1.5">{data.title}</p>
            </div>
            <div className="flex-shrink-0 text-right">
              <p className="text-[11px] text-[#94a3b8] uppercase tracking-[0.06em]">Link expires</p>
              <p className="text-xs text-[#cbd5e1] mt-0.5">
                {new Date(data.expires_at).toLocaleDateString("en-AU", { day: "numeric", month: "short", year: "numeric" })}
              </p>
            </div>
          </div>
          <p className="text-[13px] text-[#94a3b8] mt-4">
            Open any candidate to read their profile and tell your recruiter what you think.
          </p>
        </div>
      </div>

      {/* Candidate list */}
      <main className="max-w-2xl mx-auto px-5 py-6 space-y-3">
        {data.candidates.map((candidate, idx) => {
          const isOpen = expanded[candidate.id]
          const comment = getComment(candidate.id)
          const fc = fitConfig(candidate.fit)

          return (
            <div key={candidate.id}
              className="rounded-2xl overflow-hidden transition-all duration-200"
              style={{ background: "#131313", border: `1px solid ${isOpen ? "#1a5c40" : "#202020"}` }}>

              {/* Collapsed header */}
              <button
                onClick={() => toggleExpand(candidate.id)}
                className="w-full flex items-center gap-4 px-5 py-4 text-left transition-colors hover:bg-white/[0.02] min-h-[76px]">

                {/* Avatar */}
                <div className="w-10 h-10 rounded-xl flex-shrink-0 flex items-center justify-center text-[13px] font-medium"
                  style={isOpen
                    ? { background: "#0d2e22", border: "1px solid #1a5c40", color: "#81e4c4" }
                    : { background: "#161616", border: "1px solid #262626", color: "#cbd5e1" }}>
                  {getInitials(candidate.name)}
                </div>

                {/* Name + skills */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[15px] text-white">{candidate.name}</span>
                    <span className="text-[10px] font-semibold uppercase tracking-[0.06em] px-2 py-px rounded-full"
                      style={{ color: fc.color, background: fc.bg, border: `1px solid ${fc.border}` }}>
                      {fc.label}
                    </span>
                  </div>
                  <div className="flex flex-nowrap items-center gap-1.5 mt-1.5 h-6 overflow-hidden [mask-image:linear-gradient(to_right,black_88%,transparent)]">
                    {candidate.skills.slice(0, 3).map((s, i) => (
                      <span key={i} className="text-[11px] rounded-md px-2 py-0.5 whitespace-nowrap flex-shrink-0"
                        style={{ color: "#94a3b8", background: "#1a1a1a", border: "1px solid #262626" }}>{s}</span>
                    ))}
                  </div>
                </div>

                {/* Right side */}
                <div className="flex items-center gap-2 flex-shrink-0">
                  <span className="text-[11px] text-[#7b8aa0] tabular-nums">
                    {String(idx + 1).padStart(2, "0")}
                  </span>
                  {comment.submitted && (
                    <span className="flex items-center gap-1 text-[10px] text-[#81e4c4]">
                      <Check size={9} />
                    </span>
                  )}
                  <div className="text-[#7b8aa0]">
                    {isOpen ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
                  </div>
                </div>
              </button>

              {/* Expanded profile */}
              {isOpen && (
                <div className="border-t border-[#202020]">

                  {/* Assessment */}
                  <div className="px-5 pt-5 pb-4">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#81e4c4] mb-2">Profile summary</p>
                    <p className="text-[14px] text-[#e2e8f0] leading-relaxed">{candidate.assessment}</p>
                    {candidate.gap_note && (
                      <div className="mt-3 inline-flex items-start gap-1.5 px-2.5 py-1.5 rounded-lg"
                        style={{ background: "#1a1500", borderLeft: "2px solid #f59e0b", borderRadius: 8 }}>
                        <span className="text-[#f59e0b] text-[12px] mt-0.5 flex-shrink-0">⚠</span>
                        <p className="text-[12px] leading-relaxed" style={{ color: "#e8d9b0" }}>{candidate.gap_note}</p>
                      </div>
                    )}
                  </div>

                  {/* Why hire */}
                  {candidate.pitch_bullets.length > 0 && (
                    <div className="mx-5 mb-5 rounded-xl p-4" style={{ background: "#0f1a16", border: "1px solid #1a3a2e" }}>
                      <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#81e4c4] mb-3">Why this candidate</p>
                      <div className="space-y-3">
                        {candidate.pitch_bullets.map((b, i) => (
                          <div key={i} className="flex gap-3">
                            <div className="flex-shrink-0 w-5 h-5 rounded-md flex items-center justify-center mt-0.5"
                              style={{ background: "#0d2e22", border: "1px solid #1a5c40" }}>
                              <span className="text-[10px] font-medium text-[#81e4c4]">{i + 1}</span>
                            </div>
                            <p className="text-[14px] text-[#cbd5e1] leading-relaxed">{b}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Skills */}
                  {candidate.skills.length > 0 && (
                    <div className="px-5 pb-5">
                      <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#81e4c4] mb-2.5">Key skills</p>
                      <div className="flex flex-wrap gap-1.5">
                        {candidate.skills.map((s, i) => (
                          <span key={i} className="text-[11px] px-2.5 py-1 rounded-md"
                            style={{ color: "#94a3b8", background: "#1a1a1a", border: "1px solid #262626" }}>
                            {s}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* TA Notes */}
                  {candidate.notes && (
                    <div className="mx-5 mb-4 rounded-xl p-3.5" style={{ background: "#161616", border: "1px solid #262626" }}>
                      <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#81e4c4] mb-2 flex items-center gap-1.5">
                        <StickyNote size={11} /> Latest from your recruiter
                      </p>
                      <p className="text-[13px] text-[#cbd5e1] leading-relaxed">{candidate.notes}</p>
                    </div>
                  )}

                  {/* Decision buttons */}
                  <div className="px-5 pb-5">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#81e4c4] mb-2.5">Your decision</p>
                    {decisions[candidate.id] ? (
                      <div className="flex items-center gap-2 py-2.5 px-3.5 rounded-xl"
                        style={{ background: DECISIONS.find(d => d.key === decisions[candidate.id])?.bg, border: `1px solid ${DECISIONS.find(d => d.key === decisions[candidate.id])?.border}` }}>
                        <Check size={13} style={{ color: DECISIONS.find(d => d.key === decisions[candidate.id])?.color, flexShrink: 0 }} />
                        <div>
                          <p className="text-[13px] font-medium" style={{ color: DECISIONS.find(d => d.key === decisions[candidate.id])?.color }}>
                            {DECISIONS.find(d => d.key === decisions[candidate.id])?.label}
                          </p>
                          <p className="text-[11px] text-[#94a3b8]">Your recruiter has been notified</p>
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {DECISIONS.map(d => (
                          <button key={d.key}
                            disabled={!!decisionLoading[candidate.id]}
                            onClick={() => submitDecision(candidate.id, d.key)}
                            className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-left transition-all disabled:opacity-50"
                            style={{ background: "#161616", border: "1px solid #262626" }}
                            onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.background = d.bg; (e.currentTarget as HTMLButtonElement).style.borderColor = d.border }}
                            onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.background = "#161616"; (e.currentTarget as HTMLButtonElement).style.borderColor = "#262626" }}>
                            <div className="w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0" style={{ background: d.bg, border: `1px solid ${d.border}` }}>
                              {d.key === "interested"   && <ThumbsUp size={12}   style={{ color: d.color }} />}
                              {d.key === "need_more"    && <HelpCircle size={12}  style={{ color: d.color }} />}
                              {d.key === "not_suitable" && <ThumbsDown size={12}  style={{ color: d.color }} />}
                            </div>
                            <div>
                              <p className="text-[13px] text-[#e2e8f0]">{d.label}</p>
                              <p className="text-[11px] text-[#94a3b8]">{d.sub}</p>
                            </div>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* View CV button */}
                  <div className="px-5 pb-4">
                    <button
                      onClick={() => setCvModal(candidate.id)}
                      className="w-full py-2.5 rounded-xl text-[13px] font-medium transition-all flex items-center justify-center gap-2 hover:opacity-80"
                      style={{ background: "#0d2e22", border: "1px solid #1a5c40", color: "#81e4c4" }}>
                      <FileText size={14} /> View full CV
                    </button>
                  </div>

                  {/* Feedback */}
                  <div className="border-t border-[#202020] mx-0 px-5 py-5">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#81e4c4] mb-3 flex items-center gap-1.5">
                      <MessageSquare size={11} />
                      Leave feedback
                    </p>
                    {comment.submitted ? (
                      <div className="flex items-center gap-2 text-sm text-[#81e4c4]">
                        <Check size={14} />
                        <span>Thank you, your feedback has been sent.</span>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        <input
                          type="text"
                          placeholder="Your name"
                          value={comment.name}
                          onChange={e => updateComment(candidate.id, { name: e.target.value })}
                          className="w-full rounded-xl px-3.5 py-2.5 text-[14px] text-[#e2e8f0] placeholder-[#7b8aa0] outline-none transition"
                          style={{ background: "#0a0a0a", border: "1px solid #2a2a2a" }}
                          onFocus={e => (e.target.style.borderColor = "#81e4c4")}
                          onBlur={e => (e.target.style.borderColor = "#2a2a2a")}
                        />
                        <div className="flex gap-2">
                          <textarea
                            rows={3}
                            placeholder="Share your thoughts on this candidate…"
                            value={comment.text}
                            onChange={e => updateComment(candidate.id, { text: e.target.value })}
                            className="flex-1 rounded-xl px-3.5 py-2.5 text-[14px] text-[#e2e8f0] placeholder-[#7b8aa0] outline-none transition resize-none"
                            style={{ background: "#0a0a0a", border: "1px solid #2a2a2a" }}
                            onFocus={e => (e.target.style.borderColor = "#81e4c4")}
                            onBlur={e => (e.target.style.borderColor = "#2a2a2a")}
                          />
                          <button
                            onClick={() => submitComment(candidate)}
                            disabled={comment.submitting}
                            className="flex-shrink-0 w-10 flex items-center justify-center rounded-xl disabled:opacity-40 transition self-stretch"
                            style={{ background: "#81e4c4", color: "#0a0a0a" }}>
                            <Send size={13} />
                          </button>
                        </div>
                        {comment.error && (
                          <p className="text-xs text-red-400 flex items-center gap-1.5">
                            <AlertCircle size={11} /> {comment.error}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )
        })}

        {/* Footer */}
        <div className="pt-8 pb-6 text-center border-t border-[#1a1a1a] mt-4">
          <div className="flex items-center justify-center gap-2 opacity-50">
            <Image src="/logo.png" alt="El Jefe" width={60} height={16} className="object-contain h-4 w-auto" />
          </div>
          <p className="text-[11px] text-[#7b8aa0] mt-2">Shortlist prepared by El Jefe AI</p>
        </div>
      </main>

      {/* CV Modal */}
      {cvModal && (() => {
        const cand = data.candidates.find(c => c.id === cvModal)
        if (!cand) return null
        return (
          <div className="fixed inset-0 z-50 flex items-stretch justify-center p-4 md:p-8"
            style={{ background: "rgba(0,0,0,0.75)" }}
            onClick={() => setCvModal(null)}>
            <div className="bg-white w-full max-w-3xl rounded-2xl overflow-hidden flex flex-col shadow-2xl"
              onClick={e => e.stopPropagation()}>

              {/* Modal header */}
              <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 flex-shrink-0">
                <div>
                  <h2 className="font-semibold text-gray-900 text-sm">{cand.name}</h2>
                  <p className="text-[11px] text-gray-400 mt-0.5">Curriculum Vitae</p>
                </div>
                <div className="flex items-center gap-4">
                  <button
                    onClick={() => window.print()}
                    className="text-xs font-medium text-gray-500 hover:text-gray-900 transition-colors px-3 py-1.5 rounded-lg border border-gray-200 hover:border-gray-400">
                    Print
                  </button>
                  <button
                    onClick={() => setCvModal(null)}
                    className="text-gray-400 hover:text-gray-900 transition-colors text-xl leading-none w-7 h-7 flex items-center justify-center rounded-lg hover:bg-gray-100">
                    ×
                  </button>
                </div>
              </div>

              {/* CV content */}
              <div className="flex-1 overflow-y-auto px-8 py-7"
                style={{ color: "#111" }}>
                {cand.cv_text ? renderCVText(cand.cv_text) : (
                  <div className="flex flex-col items-center justify-center h-40 text-center">
                    <p className="text-gray-400 text-sm font-medium">CV not available</p>
                    <p className="text-gray-300 text-xs mt-1">The recruiter hasn&apos;t uploaded a CV file for this candidate.</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        )
      })()}
    </div>
  )
}
