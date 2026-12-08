"use client"
export const dynamic = "force-dynamic"
import React, { useEffect, useState } from "react"
import { useParams } from "next/navigation"
import { getShareData, postShareComment, ShareData, ShareCandidate } from "@/lib/api"
import { MessageSquare, ChevronDown, ChevronUp, Send, Check } from "lucide-react"

const ELJefeLogo = () => (
  <svg viewBox="0 8 100 80" fill="#81e4c4" className="h-6 w-auto">
    <path d="M50 10 L90 32 L90 68 L50 90 L10 68 L10 32 Z" fillOpacity="0.15" stroke="#81e4c4" strokeWidth="2"/>
    <text x="50" y="62" textAnchor="middle" fontFamily="serif" fontWeight="bold" fontSize="32" fill="#81e4c4">EJ</text>
  </svg>
)

const FIT_STYLE: Record<string, { color: string; bg: string; border: string }> = {
  "Strong fit": { color: "#4ade80", bg: "rgba(74,222,128,0.08)", border: "rgba(74,222,128,0.25)" },
  "Good fit":   { color: "#fbbf24", bg: "rgba(251,191,36,0.08)",  border: "rgba(251,191,36,0.25)"  },
}

function fitStyle(label: string) {
  return FIT_STYLE[label] ?? FIT_STYLE["Good fit"]
}

interface CommentState {
  name: string
  text: string
  submitting: boolean
  submitted: boolean
  error: string
}

export default function SharePage() {
  const { token } = useParams<{ token: string }>()
  const [data, setData] = useState<ShareData | null>(null)
  const [loading, setLoading] = useState(true)
  const [expired, setExpired] = useState(false)
  const [expanded, setExpanded] = useState<Record<string, boolean>>({})
  const [comments, setComments] = useState<Record<string, CommentState>>({})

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
      updateComment(candidate.id, { error: "Please enter your name and comment." })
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

  if (loading) return (
    <div className="min-h-screen bg-[#0d0d0d] flex items-center justify-center">
      <div className="flex items-center gap-2 text-[#475569] text-sm">
        <span className="w-1.5 h-1.5 rounded-full bg-[#81e4c4] animate-pulse" />Loading…
      </div>
    </div>
  )

  if (expired) return (
    <div className="min-h-screen bg-[#0d0d0d] flex items-center justify-center p-6">
      <div className="text-center">
        <p className="text-[#64748b] text-sm">This link has expired.</p>
        <p className="text-[#475569] text-xs mt-1">Please ask your recruiter for a new link.</p>
      </div>
    </div>
  )

  if (!data) return (
    <div className="min-h-screen bg-[#0d0d0d] flex items-center justify-center p-6">
      <p className="text-[#64748b] text-sm">Link not found.</p>
    </div>
  )

  return (
    <div className="min-h-screen bg-[#0d0d0d] text-[#e2e8f0]">
      {/* Header */}
      <header className="border-b border-white/[0.05] bg-black/60 backdrop-blur-sm sticky top-0 z-10">
        <div className="max-w-2xl mx-auto px-6 h-14 flex items-center justify-between">
          <ELJefeLogo />
          <div className="text-right">
            <p className="text-xs font-semibold text-[#e2e8f0] truncate max-w-[200px]">{data.title}</p>
            {data.company && <p className="text-[10px] text-[#64748b]">{data.company}</p>}
          </div>
        </div>
      </header>

      <main className="max-w-2xl mx-auto px-6 py-8">
        <div className="mb-8">
          <h1 className="text-xl font-semibold text-[#e2e8f0]">Candidate Shortlist</h1>
          <p className="text-sm text-[#64748b] mt-1">
            {data.candidates.length} candidate{data.candidates.length !== 1 ? "s" : ""} selected for your review
          </p>
          <p className="text-xs text-[#475569] mt-1">
            Click any candidate to expand their profile and leave feedback
          </p>
        </div>

        <div className="space-y-3">
          {data.candidates.map((candidate, idx) => {
            const isOpen = expanded[candidate.id]
            const comment = getComment(candidate.id)
            const fs = fitStyle(candidate.fit)

            return (
              <div key={candidate.id}
                className="bg-[#111111] border border-[#1e1e1e] rounded-2xl overflow-hidden transition-all">

                {/* Candidate header row */}
                <button
                  onClick={() => toggleExpand(candidate.id)}
                  className="w-full flex items-center gap-4 px-5 py-4 text-left hover:bg-white/[0.02] transition">
                  <div className="w-7 h-7 rounded-full bg-[#1a1a1a] border border-[#2a2a2a] flex items-center justify-center flex-shrink-0 text-xs font-semibold text-[#64748b]">
                    {idx + 1}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-[#e2e8f0] text-sm">{candidate.name}</p>
                    {candidate.skills.length > 0 && (
                      <div className="flex gap-1.5 flex-wrap mt-1">
                        {candidate.skills.slice(0, 4).map((s, i) => (
                          <span key={i} className="text-[10px] text-[#64748b]">{s}</span>
                        )).reduce((acc: React.ReactNode[], el, i, arr) => [
                          ...acc, el, i < arr.length - 1 ? <span key={`dot-${i}`} className="text-[#2a2a2a] text-[10px]">·</span> : null
                        ], [])}
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-3 flex-shrink-0">
                    <span className="text-xs font-semibold px-2.5 py-1 rounded-full"
                      style={{ color: fs.color, background: fs.bg, border: `1px solid ${fs.border}` }}>
                      {candidate.fit}
                    </span>
                    {comment.submitted && (
                      <span className="flex items-center gap-1 text-[10px] text-[#81e4c4]">
                        <Check size={10} /> Feedback sent
                      </span>
                    )}
                    {isOpen ? <ChevronUp size={14} className="text-[#475569]" /> : <ChevronDown size={14} className="text-[#475569]" />}
                  </div>
                </button>

                {/* Expanded content */}
                {isOpen && (
                  <div className="border-t border-[#1e1e1e]">
                    {/* Assessment */}
                    <div className="px-5 py-4">
                      <p className="text-[9px] font-bold uppercase tracking-widest text-[#475569] mb-2">Assessment</p>
                      <p className="text-sm text-[#94a3b8] leading-relaxed">{candidate.assessment}</p>
                    </div>

                    {/* Pitch bullets */}
                    {candidate.pitch_bullets.length > 0 && (
                      <div className="px-5 pb-4">
                        <p className="text-[9px] font-bold uppercase tracking-widest text-[#475569] mb-2.5">Why this candidate</p>
                        <div className="space-y-2">
                          {candidate.pitch_bullets.map((b, i) => (
                            <div key={i} className="flex gap-2">
                              <span className="flex-shrink-0 text-[#81e4c4] opacity-40 text-xs mt-0.5">—</span>
                              <p className="text-sm text-[#94a3b8] leading-relaxed">{b}</p>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Comment box */}
                    <div className="px-5 pb-5 border-t border-[#1e1e1e] pt-4">
                      <p className="text-[9px] font-bold uppercase tracking-widest text-[#475569] mb-3 flex items-center gap-1.5">
                        <MessageSquare size={9} /> Your feedback
                      </p>
                      {comment.submitted ? (
                        <div className="flex items-center gap-2 text-sm text-[#81e4c4]">
                          <Check size={14} /> Thank you — feedback submitted
                        </div>
                      ) : (
                        <div className="space-y-2">
                          <input
                            type="text"
                            placeholder="Your name"
                            value={comment.name}
                            onChange={e => updateComment(candidate.id, { name: e.target.value })}
                            className="w-full bg-[#1a1a1a] border border-[#2a2a2a] rounded-lg px-3 py-2 text-sm text-[#e2e8f0] placeholder-[#475569] focus:outline-none focus:border-[#81e4c4]/40 transition"
                          />
                          <div className="flex gap-2">
                            <textarea
                              rows={2}
                              placeholder="Share your thoughts on this candidate…"
                              value={comment.text}
                              onChange={e => updateComment(candidate.id, { text: e.target.value })}
                              className="flex-1 bg-[#1a1a1a] border border-[#2a2a2a] rounded-lg px-3 py-2 text-sm text-[#e2e8f0] placeholder-[#475569] focus:outline-none focus:border-[#81e4c4]/40 transition resize-none"
                            />
                            <button
                              onClick={() => submitComment(candidate)}
                              disabled={comment.submitting}
                              className="flex-shrink-0 w-9 h-auto flex items-center justify-center bg-[#81e4c4] text-[#111111] rounded-lg hover:bg-[#6dd4b2] disabled:opacity-50 transition self-stretch">
                              <Send size={13} />
                            </button>
                          </div>
                          {comment.error && <p className="text-xs text-red-400">{comment.error}</p>}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )
          })}
        </div>

        <div className="mt-10 pt-6 border-t border-[#1a1a1a] text-center">
          <p className="text-xs text-[#2a2a2a]">Powered by El Jefe AI</p>
        </div>
      </main>
    </div>
  )
}
