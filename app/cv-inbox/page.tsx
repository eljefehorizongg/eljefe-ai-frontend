"use client"
import { useEffect, useState, useRef, useCallback } from "react"
import { useRouter } from "next/navigation"
import { supabase } from "@/lib/supabase"
import AppSidebar from "@/components/AppSidebar"
import { isClosed } from "@/lib/projectStatus"
import { getProjects, getTalentPool, deleteTalentPoolEntry, routeCVs, screenCVFromInbox, addToTalentPool, screenTalentPoolEntry, TalentPoolEntry, CVRoutingResult } from "@/lib/api"
import { Upload, Trash2, Briefcase, ChevronDown, X, Check, AlertCircle, Loader2 } from "lucide-react"

interface Project { id: string; title: string; status?: string | null }

type RoutingCardState = "pending" | "screening" | "saving" | "done" | "error"

interface RoutingCard extends CVRoutingResult {
  state: RoutingCardState
  selectedProjectId: string | null
  doneMessage?: string
  errorMessage?: string
  showProjectPicker: boolean
}

export default function CVInbox() {
  const router = useRouter()
  const [tab, setTab] = useState<"route" | "pool">("route")
  const [projects, setProjects] = useState<Project[]>([])
  const [pool, setPool] = useState<TalentPoolEntry[]>([])
  const [loadingPool, setLoadingPool] = useState(false)

  // Route CVs state
  const [cards, setCards] = useState<RoutingCard[]>([])
  const [routing, setRouting] = useState(false)
  const [dragOver, setDragOver] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  // Talent pool screen state: entryId → projectId being screened
  const [screeningEntry, setScreeningEntry] = useState<Record<string, boolean>>({})
  const [entryPickerOpen, setEntryPickerOpen] = useState<string | null>(null)

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (!data.session) router.push("/login")
    })
    getProjects().then((p: Project[] | null) => setProjects((p || []).filter(x => !isClosed(x))))
  }, [router])

  useEffect(() => {
    if (tab === "pool") {
      setLoadingPool(true)
      getTalentPool().then(p => { setPool(p || []); setLoadingPool(false) })
    }
  }, [tab])

  const handleFiles = useCallback(async (files: FileList | File[]) => {
    const arr = Array.from(files).filter(f =>
      f.name.match(/\.(pdf|docx?|txt)$/i)
    )
    if (!arr.length) return
    setRouting(true)
    try {
      const results = await routeCVs(arr)
      setCards(results.map(r => ({
        ...r,
        state: "pending",
        selectedProjectId: r.best_project_id,
        showProjectPicker: false,
      })))
    } catch {
      // silent — cards stay empty
    } finally {
      setRouting(false)
    }
  }, [])

  const onDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setDragOver(false)
    handleFiles(e.dataTransfer.files)
  }, [handleFiles])

  const updateCard = (idx: number, patch: Partial<RoutingCard>) =>
    setCards(prev => prev.map((c, i) => i === idx ? { ...c, ...patch } : c))

  const handleScreen = async (idx: number) => {
    const card = cards[idx]
    if (!card.selectedProjectId) return
    updateCard(idx, { state: "screening" })
    try {
      await screenCVFromInbox(card.selectedProjectId, card.cv_text)
      const proj = projects.find(p => p.id === card.selectedProjectId)
      updateCard(idx, { state: "done", doneMessage: `Screened for ${proj?.title ?? "project"}` })
    } catch (e: unknown) {
      const msg = e instanceof Error && e.message === "INSUFFICIENT_CREDITS"
        ? "Not enough credits"
        : "Screening failed"
      updateCard(idx, { state: "error", errorMessage: msg })
    }
  }

  const handleSaveToPool = async (idx: number) => {
    const card = cards[idx]
    updateCard(idx, { state: "saving" })
    try {
      await addToTalentPool({
        name: card.name,
        cv_text: card.cv_text,
        extracted_role: card.extracted_role,
        extracted_skills: card.extracted_skills,
      })
      updateCard(idx, { state: "done", doneMessage: "Saved to Talent Pool" })
    } catch {
      updateCard(idx, { state: "error", errorMessage: "Failed to save" })
    }
  }

  const handleSkip = (idx: number) =>
    setCards(prev => prev.filter((_, i) => i !== idx))

  const handleDeleteEntry = async (id: string) => {
    await deleteTalentPoolEntry(id)
    setPool(prev => prev.filter(e => e.id !== id))
  }

  const handleScreenEntry = async (entryId: string, projectId: string) => {
    setScreeningEntry(prev => ({ ...prev, [entryId]: true }))
    setEntryPickerOpen(null)
    try {
      await screenTalentPoolEntry(entryId, projectId)
      setPool(prev => prev.filter(e => e.id !== entryId))
    } catch {
      // keep in pool on error
    } finally {
      setScreeningEntry(prev => ({ ...prev, [entryId]: false }))
    }
  }

  const confidenceColor = (c: number) =>
    c >= 80 ? "#3dd47a" : c >= 60 ? "#f59e0b" : "#94a3b8"

  const cardStyle = { background: "#131313", border: "1px solid #202020" }
  const chip = { color: "#94a3b8", background: "#1a1a1a", border: "1px solid #262626" }

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-[#e2e8f0] flex">
      <AppSidebar active="cv-inbox" />

      <main className="ml-56 flex-1 flex flex-col min-h-screen">
        <header className="px-10 pt-8 pb-5">
          <h1 className="text-[22px] font-medium text-white">CV inbox</h1>
          <p className="text-[13px] text-[#94a3b8] mt-1">Drop CVs to route them to the best-fit job, or save them to your talent pool.</p>
        </header>

        {/* Tabs */}
        <div className="px-10 flex gap-7 border-b border-[#1a1a1a]">
          {(["route", "pool"] as const).map(t => (
            <button key={t} onClick={() => setTab(t)}
              className={`pb-3 text-[13px] border-b-2 transition ${
                tab === t ? "border-[#81e4c4] text-white font-medium" : "border-transparent text-[#94a3b8] hover:text-white"}`}>
              {t === "route" ? "Route CVs" : "Talent pool"}
            </button>
          ))}
        </div>

        <div className="flex-1 px-10 py-6">

          {/* ── Route CVs tab ── */}
          {tab === "route" && (
            <div className="max-w-3xl space-y-4">
              {!routing && cards.length === 0 && (
                <div
                  onDragOver={e => { e.preventDefault(); setDragOver(true) }}
                  onDragLeave={() => setDragOver(false)}
                  onDrop={onDrop}
                  onClick={() => fileInputRef.current?.click()}
                  className={`border border-dashed rounded-2xl py-14 px-6 flex flex-col items-center gap-3 cursor-pointer transition ${
                    dragOver ? "border-[#81e4c4] bg-[#81e4c4]/5" : "border-[#2a2a2a] hover:border-[#3a3a3a] bg-[#0f0f0f]"}`}>
                  <div className="w-11 h-11 rounded-xl flex items-center justify-center" style={{ background: "#0d2e22", border: "1px solid #1a5c40" }}>
                    <Upload size={20} className="text-[#81e4c4]" />
                  </div>
                  <div className="text-center">
                    <p className="text-[14px] text-white">Drop CVs here</p>
                    <p className="text-[12px] text-[#94a3b8] mt-0.5">PDF, DOCX or TXT. Several files at once is fine.</p>
                  </div>
                  <input ref={fileInputRef} type="file" multiple accept=".pdf,.docx,.doc,.txt" className="hidden"
                    onChange={e => e.target.files && handleFiles(e.target.files)} />
                </div>
              )}

              {routing && (
                <div className="border border-dashed border-[#2a2a2a] rounded-2xl py-14 flex flex-col items-center gap-3">
                  <Loader2 size={26} className="text-[#81e4c4] animate-spin" />
                  <p className="text-[13px] text-[#94a3b8]">Analysing CVs and matching them to jobs…</p>
                </div>
              )}

              {/* Result cards */}
              {cards.map((card, idx) => (
                <div key={idx} className="rounded-2xl p-5" style={cardStyle}>
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-[15px] text-white">{card.name || card.filename}</span>
                        {card.extracted_role && (
                          <span className="text-[12px] text-[#94a3b8] rounded-full px-2.5 py-px" style={{ background: "#1a1a1a", border: "1px solid #262626" }}>{card.extracted_role}</span>
                        )}
                      </div>
                      {card.extracted_skills?.length > 0 && (
                        <div className="flex gap-1.5 flex-wrap mt-2.5">
                          {card.extracted_skills.slice(0, 5).map((s, i) => (
                            <span key={i} className="text-[11px] rounded-md px-2 py-0.5" style={chip}>{s}</span>
                          ))}
                        </div>
                      )}
                    </div>
                    {card.state === "pending" && (
                      <button onClick={() => handleSkip(idx)} aria-label="Skip this CV" className="text-[#7b8aa0] hover:text-white flex-shrink-0 transition">
                        <X size={15} />
                      </button>
                    )}
                  </div>

                  {card.state === "pending" && (
                    <div className="mt-4 pt-4 space-y-3" style={{ borderTop: "1px solid #202020" }}>
                      <div>
                        <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#81e4c4] mb-1.5">Best match</p>
                        <div className="flex items-center gap-2 flex-wrap">
                          {card.best_project_title ? (
                            <span className="text-[13px] text-[#e2e8f0]">{card.best_project_title}</span>
                          ) : (
                            <span className="text-[13px] text-[#94a3b8]">No open job matched</span>
                          )}
                          {card.confidence > 0 && (
                            <span className="text-[12px] font-medium tabular-nums" style={{ color: confidenceColor(card.confidence) }}>
                              {card.confidence}% fit
                            </span>
                          )}
                        </div>
                        {card.reason && <p className="text-[12px] text-[#94a3b8] mt-1 leading-relaxed">{card.reason}</p>}
                      </div>

                      {/* Project picker if switching */}
                      <div className="relative">
                        <button
                          onClick={() => updateCard(idx, { showProjectPicker: !card.showProjectPicker })}
                          className="flex items-center gap-1.5 text-[12px] text-[#94a3b8] hover:text-white transition">
                          <ChevronDown size={12} />
                          {card.selectedProjectId
                            ? `Assign to: ${projects.find(p => p.id === card.selectedProjectId)?.title ?? "…"}`
                            : "Pick a job to screen for"}
                        </button>
                        {card.showProjectPicker && (
                          <div className="absolute top-6 left-0 z-20 bg-[#161616] border border-[#2a2a2a] rounded-xl shadow-xl py-1 min-w-[220px] max-h-48 overflow-y-auto">
                            {projects.map(p => (
                              <button key={p.id} onClick={() => updateCard(idx, { selectedProjectId: p.id, showProjectPicker: false })}
                                className="w-full text-left px-3 py-2 text-[12px] text-[#e2e8f0] hover:bg-[#222] transition truncate">
                                {p.title}
                              </button>
                            ))}
                            {projects.length === 0 && <p className="px-3 py-2 text-[12px] text-[#94a3b8]">No open projects</p>}
                          </div>
                        )}
                      </div>

                      <div className="flex items-center gap-2 pt-1 flex-wrap">
                        <button
                          disabled={!card.selectedProjectId}
                          onClick={() => handleScreen(idx)}
                          className="px-3.5 py-2 text-[12px] font-medium rounded-lg transition disabled:opacity-40 disabled:cursor-not-allowed hover:opacity-80"
                          style={{ color: "#81e4c4", background: "#0d2e22", border: "1px solid #1a5c40" }}>
                          Screen for this job · 1 credit
                        </button>
                        <button onClick={() => handleSaveToPool(idx)}
                          className="px-3.5 py-2 text-[12px] text-[#cbd5e1] rounded-lg transition hover:border-[#3a3a3a]"
                          style={{ background: "#161616", border: "1px solid #262626" }}>
                          Save to talent pool
                        </button>
                        <button onClick={() => handleSkip(idx)} className="px-2.5 py-2 text-[12px] text-[#94a3b8] hover:text-white transition">
                          Skip
                        </button>
                      </div>
                    </div>
                  )}

                  {card.state === "screening" && (
                    <div className="mt-4 flex items-center gap-2 text-[12px] text-[#94a3b8]"><Loader2 size={12} className="animate-spin" /> Screening…</div>
                  )}
                  {card.state === "saving" && (
                    <div className="mt-4 flex items-center gap-2 text-[12px] text-[#94a3b8]"><Loader2 size={12} className="animate-spin" /> Saving…</div>
                  )}
                  {card.state === "done" && (
                    <div className="mt-4 flex items-center gap-2 text-[12px] text-[#3dd47a]"><Check size={12} /> {card.doneMessage}</div>
                  )}
                  {card.state === "error" && (
                    <div className="mt-4 flex items-center gap-2 text-[12px] text-[#f87171]"><AlertCircle size={12} /> {card.errorMessage}</div>
                  )}
                </div>
              ))}

              {cards.length > 0 && !routing && (
                <button
                  onClick={() => { setCards([]); fileInputRef.current?.click() }}
                  className="flex items-center gap-2 text-[13px] text-[#94a3b8] hover:text-[#81e4c4] transition">
                  <Upload size={14} /> Upload more CVs
                </button>
              )}
            </div>
          )}

          {/* ── Talent Pool tab ── */}
          {tab === "pool" && (
            <div className="max-w-3xl space-y-3">
              {loadingPool && (
                <div className="flex items-center gap-2 text-[13px] text-[#94a3b8] py-10 justify-center">
                  <Loader2 size={16} className="animate-spin" /> Loading talent pool…
                </div>
              )}
              {!loadingPool && pool.length === 0 && (
                <div className="text-center py-16">
                  <Briefcase size={30} className="text-[#2a2a2a] mx-auto mb-3" />
                  <p className="text-[14px] text-[#cbd5e1]">No candidates in your talent pool yet</p>
                  <p className="text-[12px] text-[#94a3b8] mt-1">Save unassigned CVs from the Route CVs tab.</p>
                </div>
              )}
              {pool.map(entry => (
                <div key={entry.id} className="rounded-2xl p-5 flex items-start gap-4" style={cardStyle}>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[15px] text-white">{entry.name}</span>
                      {entry.extracted_role && (
                        <span className="text-[12px] text-[#94a3b8] rounded-full px-2.5 py-px" style={{ background: "#1a1a1a", border: "1px solid #262626" }}>{entry.extracted_role}</span>
                      )}
                    </div>
                    {entry.extracted_skills?.length > 0 && (
                      <div className="flex gap-1.5 flex-wrap mt-2.5">
                        {entry.extracted_skills.slice(0, 5).map((s, i) => (
                          <span key={i} className="text-[11px] rounded-md px-2 py-0.5" style={chip}>{s}</span>
                        ))}
                      </div>
                    )}
                    <p className="text-[12px] text-[#7b8aa0] mt-2.5">Added {new Date(entry.created_at).toLocaleDateString()}</p>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    <div className="relative">
                      <button
                        disabled={screeningEntry[entry.id]}
                        onClick={() => setEntryPickerOpen(entryPickerOpen === entry.id ? null : entry.id)}
                        className="flex items-center gap-1.5 px-3 py-2 text-[12px] text-[#cbd5e1] rounded-lg transition disabled:opacity-50 hover:border-[#3a3a3a]"
                        style={{ background: "#161616", border: "1px solid #262626" }}>
                        {screeningEntry[entry.id]
                          ? <><Loader2 size={11} className="animate-spin" /> Screening…</>
                          : <><Briefcase size={11} /> Screen for job <ChevronDown size={10} /></>}
                      </button>
                      {entryPickerOpen === entry.id && (
                        <>
                          <div className="fixed inset-0 z-10" onClick={() => setEntryPickerOpen(null)} />
                          <div className="absolute right-0 top-10 z-20 bg-[#161616] border border-[#2a2a2a] rounded-xl shadow-xl py-1 min-w-[200px] max-h-48 overflow-y-auto">
                            {projects.map(p => (
                              <button key={p.id} onClick={() => handleScreenEntry(entry.id, p.id)}
                                className="w-full text-left px-3 py-2 text-[12px] text-[#e2e8f0] hover:bg-[#222] transition truncate">
                                {p.title}
                              </button>
                            ))}
                            {projects.length === 0 && <p className="px-3 py-2 text-[12px] text-[#94a3b8]">No open projects</p>}
                          </div>
                        </>
                      )}
                    </div>
                    <button onClick={() => handleDeleteEntry(entry.id)} aria-label="Delete from talent pool"
                      className="p-2 text-[#7b8aa0] hover:text-[#f87171] transition rounded-lg hover:bg-[#1a1a1a]">
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  )
}
