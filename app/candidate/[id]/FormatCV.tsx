"use client"
import { useState } from "react"
import { formatCV, screenCV, CVData } from "@/lib/api"

// Sell-in / Full CV formatting for one candidate — lives on the candidate profile page.
export default function FormatCV({ candidateId, candidateName, hasCV, projectId }: {
  candidateId: string
  candidateName: string
  hasCV: boolean            // false → candidate has no CV text yet (e.g. LinkedIn-only): ask for an upload first
  projectId?: string | null
}) {
  const [showCVUpload,        setShowCVUpload]        = useState(false)
  const [cvUploadFile,        setCVUploadFile]        = useState<File | null>(null)
  const [formatCVLoading,     setFormatCVLoading]     = useState(false)
  const [formatCVError,       setFormatCVError]       = useState("")
  const [formatCVData,        setFormatCVData]        = useState<CVData | null>(null)
  const [formatCVCopied,      setFormatCVCopied]      = useState(false)
  const [formatCVNoTemplate,  setFormatCVNoTemplate]  = useState(false)
  const [formatCVBullets,     setFormatCVBullets]     = useState<string[]>(["", "", ""])
  const [formatCVMode,        setFormatCVMode]        = useState<"sellin" | "full">("sellin")
  const [formatCVHeaderImage, setFormatCVHeaderImage] = useState<string | null>(null)
  const [formatCVFooterImage, setFormatCVFooterImage] = useState<string | null>(null)

  const runFormat = async (m: "sellin" | "full", beforeFormat?: () => Promise<void>) => {
    setFormatCVLoading(true); setFormatCVData(null); setFormatCVCopied(false); setFormatCVError(""); setFormatCVMode(m)
    try {
      if (beforeFormat) await beforeFormat()
      const res = await formatCV(candidateId, m)
      setFormatCVData(res.cv_data)
      setFormatCVBullets(res.pitch_bullets?.length ? [...res.pitch_bullets, "", ""].slice(0, 3) : ["", "", ""])
      setFormatCVNoTemplate(!res.used_template)
      setFormatCVHeaderImage(res.header_image ?? null)
      setFormatCVFooterImage(res.footer_image ?? null)
    } catch (e: unknown) {
      setFormatCVData(null)
      setFormatCVError(e instanceof Error ? e.message : "Could not format this CV.")
    } finally { setFormatCVLoading(false) }
  }

  const start = (m: "sellin" | "full") => {
    setFormatCVMode(m); setFormatCVError("")
    if (!hasCV) { setShowCVUpload(v => !v); setCVUploadFile(null); return }
    runFormat(m)
  }

  return (
    <div className="space-y-2">
      {!formatCVLoading && !formatCVData && (
        <>
          <div className="flex gap-2">
            {(["sellin", "full"] as const).map(m => (
              <button key={m} onClick={() => start(m)}
                className="flex-1 text-xs font-semibold rounded-xl py-2.5 transition-all"
                style={{ background: "rgba(255,255,255,0.03)", color: "#94a3b8", border: "1px solid rgba(255,255,255,0.09)" }}
                onMouseEnter={e => { const el = e.currentTarget; el.style.color="#81e4c4"; el.style.borderColor="rgba(129,228,196,0.25)"; el.style.background="rgba(129,228,196,0.05)" }}
                onMouseLeave={e => { const el = e.currentTarget; el.style.color="#94a3b8"; el.style.borderColor="rgba(255,255,255,0.09)"; el.style.background="rgba(255,255,255,0.03)" }}>
                {m === "sellin" ? "Sell-in CV" : "Full CV"}
              </button>
            ))}
          </div>
          <p className="text-[10px]" style={{ color: "#475569" }}>
            Sell-in hides the name and employers. Full keeps them.
          </p>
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
                                const html=`<!DOCTYPE html><html><head><meta charset="utf-8"><title>${esc(d.name||candidateName)} — CV</title><style>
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
