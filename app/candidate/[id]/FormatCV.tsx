"use client"
import { useState } from "react"
import { formatCV, renderCV, screenCV, CVData, PlanRequiredError } from "@/lib/api"
import { useAccountType, useFeatureAccess } from "@/lib/accountType"
import UpgradeModal from "@/components/UpgradeModal"
import { EyeOff, FileText } from "lucide-react"

// Sell-in / Full CV formatting for one candidate — lives on the candidate profile page.
export default function FormatCV({ candidateId, hasCV, projectId }: {
  candidateId: string
  hasCV: boolean            // false → candidate has no CV text yet (e.g. LinkedIn-only): ask for an upload first
  projectId?: string | null
}) {
  const inhouse = useAccountType() === "inhouse"
  const access = useFeatureAccess()
  const [showUpgrade, setShowUpgrade] = useState(false)
  const [showCVUpload,        setShowCVUpload]        = useState(false)
  const [cvUploadFile,        setCVUploadFile]        = useState<File | null>(null)
  const [formatCVLoading,     setFormatCVLoading]     = useState(false)
  const [formatCVError,       setFormatCVError]       = useState("")
  const [formatCVData,        setFormatCVData]        = useState<CVData | null>(null)
  const [formatCVCopied,      setFormatCVCopied]      = useState(false)
  const [formatCVNoTemplate,  setFormatCVNoTemplate]  = useState(false)
  const [formatCVBullets,     setFormatCVBullets]     = useState<string[]>(["", "", ""])
  const [formatCVMode,        setFormatCVMode]        = useState<"sellin" | "full">("sellin")
  const [pdfLoading,          setPdfLoading]          = useState(false)

  const runFormat = async (m: "sellin" | "full", beforeFormat?: () => Promise<void>) => {
    setFormatCVLoading(true); setFormatCVData(null); setFormatCVCopied(false); setFormatCVError(""); setFormatCVMode(m)
    try {
      if (beforeFormat) await beforeFormat()
      const res = await formatCV(candidateId, m)
      setFormatCVData(res.cv_data)
      setFormatCVBullets(res.pitch_bullets?.length ? [...res.pitch_bullets, "", ""].slice(0, 3) : ["", "", ""])
      setFormatCVNoTemplate(!res.used_template)
    } catch (e: unknown) {
      setFormatCVData(null)
      if (e instanceof PlanRequiredError) setShowUpgrade(true)
      else setFormatCVError(e instanceof Error ? e.message : "Could not format this CV.")
    } finally { setFormatCVLoading(false) }
  }

  const start = (m: "sellin" | "full") => {
    if (access.locked("format_cv")) { setShowUpgrade(true); return }
    setFormatCVMode(m); setFormatCVError("")
    if (!hasCV) { setShowCVUpload(v => !v); setCVUploadFile(null); return }
    runFormat(m)
  }

  return (
    <div className="space-y-2">
      <UpgradeModal feature={showUpgrade ? "format_cv" : null} onClose={() => setShowUpgrade(false)} />
      {!formatCVLoading && !formatCVData && (
        <>
          <div className="flex flex-col gap-2">
            {(inhouse ? (["full"] as const) : (["sellin", "full"] as const)).map(m => {
              const sellin = m === "sellin"
              return (
                <button key={m} onClick={() => start(m)}
                  className="flex items-center gap-3 text-left rounded-[10px] px-3 py-2.5 transition-all hover:brightness-125"
                  style={{
                    background: sellin ? "#0d2e22" : "#161616",
                    border: `1px solid ${sellin ? "#1a5c40" : "#262626"}`,
                  }}>
                  <span className="flex-shrink-0" style={{ color: sellin ? "#81e4c4" : "#cbd5e1" }}>
                    {sellin
                      ? <EyeOff size={18} />
                      : <FileText size={18} />}
                  </span>
                  <span className="min-w-0">
                    <span className="block text-[13px] font-medium" style={{ color: sellin ? "#81e4c4" : "#e2e8f0" }}>
                      {sellin ? "Sell-in CV" : "Full CV"}
                    </span>
                    <span className="block text-[11px]" style={{ color: "#94a3b8" }}>
                      {sellin ? "Name and employers hidden" : "Name and employers shown"}
                    </span>
                  </span>
                </button>
              )
            })}
          </div>
          {!access.hasPlan && access.triesLeft("format_cv") !== null && (
            <p className="text-[11px]" style={{ color: "#7b8aa0" }}>
              {access.locked("format_cv")
                ? "Part of the monthly plans."
                : `${access.triesLeft("format_cv")} free ${access.triesLeft("format_cv") === 1 ? "try" : "tries"} left, then a monthly plan.`}
            </p>
          )}
        </>
      )}

      {formatCVError && <p className="text-[11px]" style={{ color: "#f87171" }}>{formatCVError}</p>}

      {formatCVLoading && (
        <div className="rounded-xl px-3 py-3 flex items-center gap-2" style={{ border: "1px solid rgba(129,228,196,0.2)", background: "rgba(129,228,196,0.04)" }}>
          <span className="w-1.5 h-1.5 rounded-full bg-[#81e4c4] animate-pulse" />
          <span className="text-xs text-[#81e4c4]">Formatting CV…</span>
        </div>
      )}

      {/* CV upload for candidates without a CV on file (e.g. LinkedIn) */}
      {showCVUpload && !formatCVLoading && !formatCVData && (
        <div className="rounded-xl overflow-hidden" style={{ border: "1px solid rgba(129,228,196,0.18)", background: "rgba(129,228,196,0.03)" }}>
          <div className="px-3 py-2.5" style={{ borderBottom: "1px solid rgba(129,228,196,0.1)" }}>
            <p className="text-[10px] font-semibold text-[#81e4c4]">Upload this candidate&apos;s CV</p>
            <p className="text-[10px] text-[#475569] mt-0.5">There&apos;s no CV on file for this candidate — drop their latest one to format it.</p>
          </div>
          <label className="flex items-center gap-2.5 px-3 py-3 cursor-pointer hover:bg-white/[0.02] transition group">
            <input type="file" accept=".pdf,.docx,.txt" className="hidden" onChange={e => setCVUploadFile(e.target.files?.[0] ?? null)} />
            <div className="flex-1 min-w-0">
              {cvUploadFile ? <p className="text-xs text-[#81e4c4] font-medium truncate">{cvUploadFile.name}</p>
                : <p className="text-xs text-[#64748b] group-hover:text-[#94a3b8] transition">PDF, DOCX or TXT</p>}
            </div>
            {cvUploadFile && (
              <button onClick={e => {
                e.preventDefault()
                const file = cvUploadFile
                setShowCVUpload(false)
                runFormat(formatCVMode, async () => { if (projectId) await screenCV(projectId, file).catch(() => {}) })
                setCVUploadFile(null)
              }}
                className="text-[10px] font-semibold rounded-lg px-2.5 py-1 flex-shrink-0 transition-all"
                style={{ background: "#81e4c4", color: "#000" }}>Format →</button>
            )}
          </label>
        </div>
      )}

      {/* Format CV result panel */}
                            {formatCVData && (() => {
                              const d = formatCVData
                              const downloadPDF = async () => {
          setPdfLoading(true); setFormatCVError("")
          try {
            const activeBullets = formatCVBullets.filter(b => b.trim())
            const { blob, filename } = await renderCV({ ...d, pitch_bullets: activeBullets })
            const url = URL.createObjectURL(blob)
            const a = document.createElement("a")
            a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove()
            setTimeout(() => URL.revokeObjectURL(url), 10000)
          } catch (e: unknown) {
            setFormatCVError(e instanceof Error ? e.message : "Could not build the PDF.")
          } finally { setPdfLoading(false) }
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
                                      <button onClick={downloadPDF} disabled={pdfLoading} className="text-[10px] font-semibold transition-all disabled:opacity-50" style={{ color: "#81e4c4" }}>{pdfLoading ? "Building…" : "↓ PDF"}</button>
                                      <button onClick={copyText} className="text-[10px] font-semibold transition-all" style={{ color: formatCVCopied ? "#4ade80" : "#81e4c4" }}>{formatCVCopied ? "✓ Copied!" : "Copy"}</button>
                                      <button onClick={() => { setFormatCVData(null) }} className="text-[10px] text-[#475569] hover:text-[#94a3b8] transition-all leading-none">✕</button>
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
    </div>
  )
}
