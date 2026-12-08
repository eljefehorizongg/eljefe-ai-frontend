"use client"
import { useEffect, useState, useRef, useCallback } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { supabase } from "@/lib/supabase"
import { getProjects, getTalentPool, deleteTalentPoolEntry, routeCVs, screenCVFromInbox, addToTalentPool, screenTalentPoolEntry, TalentPoolEntry, CVRoutingResult } from "@/lib/api"
import { Home, Inbox, Upload, Trash2, Briefcase, ChevronDown, X, Check, AlertCircle, Loader2, FolderOpen } from "lucide-react"

interface Project { id: string; title: string }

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
    getProjects().then(p => setProjects(p || []))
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
    c >= 80 ? "#81e4c4" : c >= 60 ? "#facc15" : "#64748b"

  return (
    <div className="min-h-screen bg-[#111111] text-[#e2e8f0] flex">
      {/* Sidebar */}
      <aside className="w-56 flex-shrink-0 border-r border-[#1a1a1a] flex flex-col h-screen sticky top-0">
        <div className="px-5 py-5 border-b border-[#1a1a1a]">
          <img src="/logo.png" alt="El Jefe AI" className="h-6" />
        </div>
        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          <Link href="/dashboard"
            className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium text-[#64748b] hover:text-[#e2e8f0] hover:bg-[#1a1a1a] transition">
            <Home size={15} className="text-[#81e4c4]" />
            Home
          </Link>
          <Link href="/cv-inbox"
            className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium text-[#e2e8f0] bg-[#1a1a1a]">
            <Inbox size={15} className="text-[#81e4c4]" />
            CV Inbox
          </Link>
          <div className="pt-3 pb-1 px-3">
            <span className="text-[10px] font-bold uppercase tracking-widest text-[#475569]">Projects</span>
          </div>
          {projects.slice(0, 6).map(p => (
            <Link key={p.id} href={`/project/${p.id}`}
              className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm text-[#64748b] hover:text-[#e2e8f0] hover:bg-[#1a1a1a] transition truncate">
              <FolderOpen size={13} className="flex-shrink-0" />
              <span className="truncate">{p.title}</span>
            </Link>
          ))}
        </nav>
      </aside>

      {/* Main */}
      <main className="flex-1 flex flex-col min-h-screen">
        <header className="px-8 pt-8 pb-6">
          <h1 className="text-2xl font-semibold text-[#e2e8f0]">CV Inbox</h1>
          <p className="text-sm text-[#64748b] mt-1">Drop CVs to route them to the best-fit job, or save to Talent Pool</p>
        </header>

        {/* Tabs */}
        <div className="px-8 flex gap-1 border-b border-[#1a1a1a]">
          {(["route", "pool"] as const).map(t => (
            <button key={t} onClick={() => setTab(t)}
              className={`px-4 py-2.5 text-sm font-medium rounded-t-lg transition ${
                tab === t
                  ? "text-[#81e4c4] border-b-2 border-[#81e4c4] -mb-px"
                  : "text-[#64748b] hover:text-[#e2e8f0]"
              }`}>
              {t === "route" ? "Route CVs" : "Talent Pool"}
            </button>
          ))}
        </div>

        <div className="flex-1 px-8 py-6">

          {/* ── Route CVs tab ── */}
          {tab === "route" && (
            <div className="max-w-3xl space-y-5">
              {/* Drop zone */}
              {!routing && cards.length === 0 && (
                <div
                  onDragOver={e => { e.preventDefault(); setDragOver(true) }}
                  onDragLeave={() => setDragOver(false)}
                  onDrop={onDrop}
                  onClick={() => fileInputRef.current?.click()}
                  className={`border-2 border-dashed rounded-xl p-12 flex flex-col items-center gap-3 cursor-pointer transition ${
                    dragOver
                      ? "border-[#81e4c4] bg-[#81e4c4]/5"
                      : "border-[#2a2a2a] hover:border-[#3a3a3a] hover:bg-[#1a1a1a]"
                  }`}>
                  <Upload size={28} className="text-[#81e4c4]" />
                  <div className="text-center">
                    <p className="text-sm font-medium text-[#e2e8f0]">Drop CVs here</p>
                    <p className="text-xs text-[#64748b] mt-0.5">PDF, DOCX, TXT — multiple files at once</p>
                  </div>
                  <input
                    ref={fileInputRef}
                    type="file"
                    multiple
                    accept=".pdf,.docx,.doc,.txt"
                    className="hidden"
                    onChange={e => e.target.files && handleFiles(e.target.files)}
                  />
                </div>
              )}

              {routing && (
                <div className="border-2 border-dashed border-[#2a2a2a] rounded-xl p-12 flex flex-col items-center gap-3">
                  <Loader2 size={28} className="text-[#81e4c4] animate-spin" />
                  <p className="text-sm text-[#64748b]">Analysing CVs and matching to jobs…</p>
                </div>
              )}

              {/* Result cards */}
              {cards.map((card, idx) => (
                <div key={idx} className="bg-[#1a1a1a] border border-[#2a2a2a] rounded-xl p-5">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-medium text-[#e2e8f0]">{card.name || card.filename}</span>
                        {card.extracted_role && (
                          <span className="text-[11px] text-[#64748b] bg-[#2a2a2a] px-2 py-0.5 rounded-full">{card.extracted_role}</span>
                        )}
                      </div>
                      {card.extracted_skills?.length > 0 && (
                        <div className="flex gap-1.5 flex-wrap mt-2">
                          {card.extracted_skills.slice(0, 5).map((s, i) => (
                            <span key={i} className="text-[10px] text-[#81e4c4] bg-[#81e4c4]/10 px-2 py-0.5 rounded-full">{s}</span>
                          ))}
                        </div>
                      )}
                    </div>
                    {card.state === "pending" && (
                      <button onClick={() => handleSkip(idx)} className="text-[#475569] hover:text-[#e2e8f0] flex-shrink-0">
                        <X size={14} />
                      </button>
                    )}
                  </div>

                  {/* Best match */}
                  {card.state === "pending" && (
                    <div className="mt-4 space-y-3">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs text-[#64748b]">Best match:</span>
                        {card.best_project_title ? (
                          <span className="text-xs font-medium text-[#e2e8f0]">{card.best_project_title}</span>
                        ) : (
                          <span className="text-xs text-[#475569]">No open job matched</span>
                        )}
                        {card.confidence > 0 && (
                          <span className="text-xs font-semibold" style={{ color: confidenceColor(card.confidence) }}>
                            {card.confidence}% fit
                          </span>
                        )}
                      </div>
                      {card.reason && (
                        <p className="text-xs text-[#64748b] italic">{card.reason}</p>
                      )}

                      {/* Project picker if switching */}
                      <div className="relative">
                        <button
                          onClick={() => updateCard(idx, { showProjectPicker: !card.showProjectPicker })}
                          className="flex items-center gap-1.5 text-xs text-[#64748b] hover:text-[#e2e8f0] transition">
                          <ChevronDown size={12} />
                          {card.selectedProjectId
                            ? `Assign to: ${projects.find(p => p.id === card.selectedProjectId)?.title ?? "…"}`
                            : "Pick a job to screen for"}
                        </button>
                        {card.showProjectPicker && (
                          <div className="absolute top-6 left-0 z-20 bg-[#161616] border border-[#2a2a2a] rounded-lg shadow-xl py-1 min-w-[200px] max-h-48 overflow-y-auto">
                            {projects.map(p => (
                              <button key={p.id} onClick={() => updateCard(idx, { selectedProjectId: p.id, showProjectPicker: false })}
                                className="w-full text-left px-3 py-2 text-xs text-[#e2e8f0] hover:bg-[#2a2a2a] transition truncate">
                                {p.title}
                              </button>
                            ))}
                            {projects.length === 0 && (
                              <p className="px-3 py-2 text-xs text-[#64748b]">No open projects</p>
                            )}
                          </div>
                        )}
                      </div>

                      <div className="flex gap-2 pt-1">
                        <button
                          disabled={!card.selectedProjectId}
                          onClick={() => handleScreen(idx)}
                          className="px-3 py-1.5 bg-[#81e4c4] text-[#111111] text-xs font-semibold rounded-lg hover:bg-[#6dd4b2] disabled:opacity-40 disabled:cursor-not-allowed transition">
                          Screen for this job — 1 credit
                        </button>
                        <button onClick={() => handleSaveToPool(idx)}
                          className="px-3 py-1.5 bg-[#2a2a2a] text-[#e2e8f0] text-xs font-medium rounded-lg hover:bg-[#3a3a3a] transition">
                          Save to Talent Pool
                        </button>
                        <button onClick={() => handleSkip(idx)}
                          className="px-3 py-1.5 text-xs text-[#475569] hover:text-[#e2e8f0] transition">
                          Skip
                        </button>
                      </div>
                    </div>
                  )}

                  {card.state === "screening" && (
                    <div className="mt-4 flex items-center gap-2 text-xs text-[#64748b]">
                      <Loader2 size={12} className="animate-spin" /> Screening…
                    </div>
                  )}

                  {card.state === "saving" && (
                    <div className="mt-4 flex items-center gap-2 text-xs text-[#64748b]">
                      <Loader2 size={12} className="animate-spin" /> Saving…
                    </div>
                  )}

                  {card.state === "done" && (
                    <div className="mt-4 flex items-center gap-2 text-xs text-[#81e4c4]">
                      <Check size={12} /> {card.doneMessage}
                    </div>
                  )}

                  {card.state === "error" && (
                    <div className="mt-4 flex items-center gap-2 text-xs text-red-400">
                      <AlertCircle size={12} /> {card.errorMessage}
                    </div>
                  )}
                </div>
              ))}

              {/* Upload more button once results shown */}
              {cards.length > 0 && !routing && (
                <button
                  onClick={() => { setCards([]); fileInputRef.current?.click() }}
                  className="flex items-center gap-2 text-sm text-[#64748b] hover:text-[#81e4c4] transition">
                  <Upload size={14} /> Upload more CVs
                </button>
              )}
            </div>
          )}

          {/* ── Talent Pool tab ── */}
          {tab === "pool" && (
            <div className="max-w-3xl space-y-3">
              {loadingPool && (
                <div className="flex items-center gap-2 text-sm text-[#64748b] py-8 justify-center">
                  <Loader2 size={16} className="animate-spin" /> Loading talent pool…
                </div>
              )}
              {!loadingPool && pool.length === 0 && (
                <div className="text-center py-16">
                  <Briefcase size={32} className="text-[#2a2a2a] mx-auto mb-3" />
                  <p className="text-sm text-[#64748b]">No candidates in your Talent Pool yet</p>
                  <p className="text-xs text-[#475569] mt-1">Save unassigned CVs from the Route CVs tab</p>
                </div>
              )}
              {pool.map(entry => (
                <div key={entry.id} className="bg-[#1a1a1a] border border-[#2a2a2a] rounded-xl p-5 flex items-start gap-4">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-medium text-[#e2e8f0]">{entry.name}</span>
                      {entry.extracted_role && (
                        <span className="text-[11px] text-[#64748b] bg-[#2a2a2a] px-2 py-0.5 rounded-full">{entry.extracted_role}</span>
                      )}
                    </div>
                    {entry.extracted_skills?.length > 0 && (
                      <div className="flex gap-1.5 flex-wrap mt-2">
                        {entry.extracted_skills.slice(0, 5).map((s, i) => (
                          <span key={i} className="text-[10px] text-[#81e4c4] bg-[#81e4c4]/10 px-2 py-0.5 rounded-full">{s}</span>
                        ))}
                      </div>
                    )}
                    <p className="text-[10px] text-[#475569] mt-2">
                      Added {new Date(entry.created_at).toLocaleDateString()}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    {/* Screen for job picker */}
                    <div className="relative">
                      <button
                        disabled={screeningEntry[entry.id]}
                        onClick={() => setEntryPickerOpen(entryPickerOpen === entry.id ? null : entry.id)}
                        className="flex items-center gap-1.5 px-3 py-1.5 bg-[#2a2a2a] hover:bg-[#3a3a3a] text-xs text-[#e2e8f0] rounded-lg transition disabled:opacity-50">
                        {screeningEntry[entry.id]
                          ? <><Loader2 size={11} className="animate-spin" /> Screening…</>
                          : <><Briefcase size={11} /> Screen for job <ChevronDown size={10} /></>
                        }
                      </button>
                      {entryPickerOpen === entry.id && (
                        <>
                          <div className="fixed inset-0 z-10" onClick={() => setEntryPickerOpen(null)} />
                          <div className="absolute right-0 top-9 z-20 bg-[#161616] border border-[#2a2a2a] rounded-lg shadow-xl py-1 min-w-[180px] max-h-48 overflow-y-auto">
                            {projects.map(p => (
                              <button key={p.id} onClick={() => handleScreenEntry(entry.id, p.id)}
                                className="w-full text-left px-3 py-2 text-xs text-[#e2e8f0] hover:bg-[#2a2a2a] transition truncate">
                                {p.title}
                              </button>
                            ))}
                            {projects.length === 0 && (
                              <p className="px-3 py-2 text-xs text-[#64748b]">No open projects</p>
                            )}
                          </div>
                        </>
                      )}
                    </div>
                    <button
                      onClick={() => handleDeleteEntry(entry.id)}
                      className="p-1.5 text-[#475569] hover:text-red-400 transition rounded-lg hover:bg-[#2a2a2a]">
                      <Trash2 size={13} />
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
