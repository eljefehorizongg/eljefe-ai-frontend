"use client"

export const dynamic = "force-dynamic"

import { useEffect, useState } from "react"
import { useParams } from "next/navigation"
import Image from "next/image"
import { getPublicMarketMap, MarketJob } from "@/lib/api"

export default function MarketMapSharePage() {
  const params = useParams()
  const token = params?.token as string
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

  const scoreColor = (s: number) =>
    s >= 70 ? "text-[#4ade80] bg-[#166534]" : s >= 45 ? "text-[#fbbf24] bg-[#713f12]" : "text-[#f87171] bg-[#3b1f1f]"

  return (
    <div className="min-h-screen bg-[#111111] text-[#e2e8f0]">
      {/* Header */}
      <div className="border-b border-[#1e293b] px-6 py-4 flex items-center gap-3">
        <Image src="/logo.png" alt="El Jefe" width={80} height={20} className="h-5 w-auto" />
        <span className="text-[#334155] text-sm">·</span>
        <span className="text-sm text-[#64748b]">Market Map</span>
      </div>

      <div className="max-w-2xl mx-auto px-4 py-10">
        {loading && (
          <div className="flex items-center gap-2 text-sm text-[#475569]">
            <span className="w-1.5 h-1.5 rounded-full bg-[#81e4c4] animate-pulse" />
            Loading…
          </div>
        )}

        {error && (
          <div className="rounded-xl border border-red-900/40 bg-red-950/20 px-5 py-4 text-sm text-red-400">
            {error}
          </div>
        )}

        {!loading && !error && (
          <>
            <div className="mb-8">
              <h1 className="text-2xl font-bold text-white mb-1">Market Map</h1>
              <p className="text-[#64748b] text-sm">
                {candidateName}
                {updatedAt && (
                  <span className="ml-2">
                    · {new Date(updatedAt).toLocaleDateString("en-AU", { day: "numeric", month: "short", year: "numeric" })}
                  </span>
                )}
              </p>
            </div>

            {results.length === 0 ? (
              <div className="text-sm text-[#475569] py-8 text-center">No direct employer postings were found.</div>
            ) : (
              <div className="space-y-3">
                {results.map((job, i) => (
                  <div key={i} className="rounded-xl border border-[#1e293b] bg-[#0d1117] px-5 py-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 mb-0.5">
                          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${scoreColor(job.fit_score)}`}>
                            {job.fit_score}%
                          </span>
                          <span className="text-[11px] text-[#334155] capitalize">{job.source}</span>
                        </div>
                        <p className="font-semibold text-[#f1f5f9] text-sm">{job.company}</p>
                        <p className="text-xs text-[#64748b] mt-0.5">{job.role}</p>
                        {job.reason && (
                          <p className="text-xs text-[#475569] mt-2 leading-relaxed">{job.reason}</p>
                        )}
                      </div>
                      <a
                        href={job.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex-shrink-0 text-xs text-[#81e4c4] hover:underline whitespace-nowrap"
                      >
                        View job →
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="mt-10 pt-6 border-t border-[#1e293b] flex items-center justify-between">
              <p className="text-xs text-[#334155]">Powered by El Jefe AI</p>
              <a
                href="https://eljefe.tech"
                className="text-xs text-[#81e4c4] hover:underline"
              >
                Try El Jefe →
              </a>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
