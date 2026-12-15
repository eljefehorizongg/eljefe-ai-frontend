"use client"
import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { getCandidate, CandidateDetail, startMarketMap, pollMarketMap, MarketJob } from "@/lib/api"
import { ArrowLeft, Mail, Phone, ExternalLink } from "lucide-react"

const STAGE_LABELS: Record<string, string> = {
  screening: "Screening",
  shortlist: "Shortlist",
  interview: "Interview",
  offer: "Offer",
  placed: "Placed",
  rejected: "Rejected",
}

const GRADE_COLORS: Record<string, string> = {
  A: "#81e4c4",
  B: "#f59e0b",
  C: "#f87171",
}

export default function CandidateProfile({ id }: { id: string }) {
  const router = useRouter()
  const [candidate, setCandidate] = useState<CandidateDetail | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [tab, setTab] = useState<"overview" | "cv" | "market">("overview")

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

  if (loading) return (
    <div className="min-h-screen bg-[#111111] flex items-center justify-center">
      <span className="w-1.5 h-1.5 rounded-full bg-[#81e4c4] animate-pulse" />
    </div>
  )

  if (error || !candidate) return (
    <div className="min-h-screen bg-[#111111] flex items-center justify-center">
      <p className="text-sm text-[#475569]">{error || "Candidate not found."}</p>
    </div>
  )

  return (
    <div className="min-h-screen bg-[#111111] text-[#e2e8f0]" style={{ fontFamily: "system-ui, sans-serif" }}>
      {/* Header */}
      <div className="sticky top-0 z-10 px-4 py-3 flex items-center gap-3" style={{ background: "#111111", borderBottom: "1px solid rgba(255,255,255,0.05)" }}>
        <button onClick={() => router.back()} className="p-1 rounded-lg transition-colors hover:bg-white/5">
          <ArrowLeft size={16} className="text-[#475569]" />
        </button>
        <div className="flex-1 min-w-0">
          <h1 className="text-sm font-semibold truncate">{candidate.name}</h1>
          <p className="text-[11px] text-[#475569]">{STAGE_LABELS[candidate.pipeline_stage || ""] || candidate.pipeline_stage || "No stage"}</p>
        </div>
        <div className="flex items-center gap-2 flex-shrink-0">
          {candidate.grade && (
            <span className="text-xs font-bold px-2 py-0.5 rounded-full" style={{ background: `${GRADE_COLORS[candidate.grade]}18`, color: GRADE_COLORS[candidate.grade] || "#94a3b8", border: `1px solid ${GRADE_COLORS[candidate.grade]}30` }}>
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

      {/* Contact strip */}
      <div className="px-4 py-2.5 flex flex-wrap gap-3" style={{ borderBottom: "1px solid rgba(255,255,255,0.05)" }}>
        {candidate.email && (
          <a href={`mailto:${candidate.email}`} className="flex items-center gap-1.5 text-[11px] text-[#64748b] hover:text-[#81e4c4] transition-colors">
            <Mail size={11} /> {candidate.email}
          </a>
        )}
        {candidate.phone && (
          <a href={`tel:${candidate.phone}`} className="flex items-center gap-1.5 text-[11px] text-[#64748b] hover:text-[#81e4c4] transition-colors">
            <Phone size={11} /> {candidate.phone}
          </a>
        )}
        {candidate.linkedin_url && (
          <a href={candidate.linkedin_url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1.5 text-[11px] text-[#64748b] hover:text-[#81e4c4] transition-colors">
            <ExternalLink size={11} /> LinkedIn
          </a>
        )}
      </div>

      {/* Tabs */}
      <div className="px-4 flex gap-1 pt-3 pb-0" style={{ borderBottom: "1px solid rgba(255,255,255,0.05)" }}>
        {(["overview", "cv", "market"] as const).map(t => (
          <button key={t} onClick={() => setTab(t)}
            className="px-3 py-1.5 text-xs rounded-t-lg capitalize transition-colors"
            style={{
              background: tab === t ? "rgba(129,228,196,0.08)" : "transparent",
              color: tab === t ? "#81e4c4" : "#475569",
              borderBottom: tab === t ? "2px solid #81e4c4" : "2px solid transparent",
            }}>
            {t === "market" ? "Market Map" : t.charAt(0).toUpperCase() + t.slice(1)}
          </button>
        ))}
      </div>

      {/* Tab content */}
      <div className="p-4">
        {tab === "overview" && (
          <div className="space-y-4 max-w-xl">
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
            {candidate.notes && (
              <section>
                <h2 className="text-[10px] uppercase tracking-widest text-[#475569] mb-1.5">Notes</h2>
                <p className="text-sm text-[#94a3b8] leading-relaxed whitespace-pre-wrap">{candidate.notes}</p>
              </section>
            )}
            {candidate.interview_feedback && (
              <section>
                <h2 className="text-[10px] uppercase tracking-widest text-[#475569] mb-1.5">Interview Feedback</h2>
                <p className="text-sm text-[#94a3b8] leading-relaxed whitespace-pre-wrap">{candidate.interview_feedback}</p>
              </section>
            )}
            {!candidate.assessment && !candidate.notes && (
              <p className="text-xs text-[#334155]">No overview data yet.</p>
            )}
          </div>
        )}

        {tab === "cv" && (
          <div className="max-w-2xl">
            {candidate.cv_text ? (
              <pre className="text-xs text-[#64748b] whitespace-pre-wrap leading-relaxed font-mono"
                style={{ background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.05)", borderRadius: 8, padding: 16 }}>
                {candidate.cv_text}
              </pre>
            ) : (
              <p className="text-xs text-[#334155]">No CV text available.</p>
            )}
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
    </div>
  )
}
