"use client"

import { useEffect, useState } from "react"
import Image from "next/image"
import { getPublicMarketMap, MarketJob } from "@/lib/api"

// Same thresholds and colours as the Market map tab inside the app.
const GREEN = "#3dd47a"
const AMBER = "#f59e0b"
const RED = "#f87171"
const scoreColor = (s: number) => (s >= 75 ? GREEN : s >= 55 ? AMBER : RED)

function ScoreRing({ score, size = 52, stroke = 4 }: { score: number; size?: number; stroke?: number }) {
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const pct = Math.max(0, Math.min(100, score))
  const color = scoreColor(score)
  return (
    <div className="relative flex-shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#202020" strokeWidth={stroke} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - pct / 100)} />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center text-[15px] font-medium tabular-nums" style={{ color }}>{Math.round(score)}</span>
    </div>
  )
}

export default function MarketMapView({ token }: { token: string }) {
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [candidateName, setCandidateName] = useState("")
  const [results, setResults] = useState<MarketJob[]>([])
  const [updatedAt, setUpdatedAt] = useState("")

  useEffect(() => {
    if (!token) return
    getPublicMarketMap(token)
      .then(data => {
        setCandidateName(data.candidate_name)
        setResults(data.results)
        setUpdatedAt(data.updated_at)
      })
      .catch(() => setError("This market map link is invalid or has expired."))
      .finally(() => setLoading(false))
  }, [token])

  const sorted = [...results].sort((a, b) => b.fit_score - a.fit_score)
  const strong = results.filter(r => r.fit_score >= 75).length
  const good = results.filter(r => r.fit_score >= 55 && r.fit_score < 75).length
  const companies = new Set(results.map(r => r.company)).size

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-[#e2e8f0]">
      <div className="border-b border-[#1a1a1a] bg-black px-6 h-14 flex items-center gap-3">
        <Image src="/logo.png" alt="El Jefe" width={80} height={20} className="h-5 w-auto" />
        <span className="text-[#7b8aa0] text-sm">·</span>
        <span className="text-[13px] text-[#94a3b8]">Market map</span>
      </div>

      <div className="max-w-2xl mx-auto px-4 py-10">
        {loading && (
          <div className="flex items-center gap-2 text-[13px] text-[#94a3b8]">
            <span className="w-1.5 h-1.5 rounded-full bg-[#81e4c4] animate-pulse" />
            Loading…
          </div>
        )}

        {error && (
          <div className="rounded-xl px-5 py-4 text-[13px] text-[#f87171]" style={{ background: "rgba(248,113,113,0.06)", border: "1px solid rgba(248,113,113,0.25)" }}>
            {error}
          </div>
        )}

        {!loading && !error && (
          <>
            <div className="mb-6">
              <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#81e4c4] mb-1.5">Market map</p>
              <h1 className="text-[26px] font-medium text-white leading-tight tracking-tight">
                {results.length} live role{results.length !== 1 ? "s" : ""} for {candidateName}
              </h1>
              {updatedAt && (
                <p className="text-[13px] text-[#94a3b8] mt-1.5">
                  Scanned {new Date(updatedAt).toLocaleDateString("en-AU", { day: "numeric", month: "short", year: "numeric" })}
                </p>
              )}
            </div>

            {results.length === 0 ? (
              <div className="text-[13px] text-[#94a3b8] py-10 text-center">No direct employer postings were found.</div>
            ) : (
              <>
                <div className="grid grid-cols-3 gap-2.5 mb-6">
                  {[
                    { label: "STRONG MATCH", value: strong, color: GREEN },
                    { label: "GOOD MATCH", value: good, color: AMBER },
                    { label: "COMPANIES", value: companies, color: "#ffffff" },
                  ].map(s => (
                    <div key={s.label} className="rounded-xl px-3.5 py-3" style={{ background: "#131313", border: "1px solid #202020" }}>
                      <p className="text-[11px] text-[#94a3b8]" style={{ letterSpacing: "0.06em" }}>{s.label}</p>
                      <p className="text-[24px] font-medium leading-tight mt-0.5 tabular-nums" style={{ color: s.color }}>{s.value}</p>
                    </div>
                  ))}
                </div>

                <div className="space-y-2.5">
                  {sorted.map((job, i) => (
                    <div key={i} className="rounded-xl px-4 py-3.5 flex items-center gap-4" style={{ background: "#131313", border: "1px solid #202020" }}>
                      <ScoreRing score={job.fit_score} />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 min-w-0">
                          <p className="text-[15px] text-white truncate">{job.company}</p>
                          {i === 0 && job.fit_score >= 75 && (
                            <span className="text-[10px] font-semibold uppercase px-2 py-px rounded-full flex-shrink-0"
                              style={{ color: GREEN, background: "rgba(61,212,122,0.10)", border: "1px solid rgba(61,212,122,0.30)", letterSpacing: "0.06em" }}>
                              Top match
                            </span>
                          )}
                        </div>
                        <p className="text-[13px] text-[#cbd5e1] mt-0.5">{job.role}</p>
                        <p className="text-[12px] text-[#94a3b8] mt-0.5">
                          <span className="capitalize">{job.source}</span>
                          {job.salary && <span className="text-[#81e4c4]"> · {job.salary}</span>}
                        </p>
                        {job.reason && <p className="text-[12px] text-[#94a3b8] mt-2 leading-relaxed">{job.reason}</p>}
                      </div>
                      <a
                        href={job.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex-shrink-0 text-[12px] text-[#81e4c4] hover:opacity-80 whitespace-nowrap"
                      >
                        View job →
                      </a>
                    </div>
                  ))}
                </div>
              </>
            )}

            <div className="mt-10 pt-6 border-t border-[#1a1a1a] flex items-center justify-between">
              <p className="text-[12px] text-[#7b8aa0]">Powered by El Jefe AI</p>
              <a href="https://eljefe.tech" className="text-[12px] text-[#81e4c4] hover:opacity-80">
                Try El Jefe →
              </a>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
