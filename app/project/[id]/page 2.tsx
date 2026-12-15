"use client"
import { useEffect, useState, useCallback } from "react"
import { useParams, useRouter } from "next/navigation"
import { useDropzone } from "react-dropzone"
import { supabase } from "@/lib/supabase"
import { getProject, screenCV } from "@/lib/api"
import { ArrowLeft, Upload, Zap } from "lucide-react"
import Link from "next/link"

interface Candidate {
  id: string; name: string; score: number; grade: string
  assessment: string; gap_note: string | null; skills: string[]
  pitch_bullets: string[] | null; source: string
}

interface Project {
  id: string; title: string; jd_text: string; hiring_manager_notes: string
}

const gradeColor = { A: "text-green-400 bg-green-950 border-green-800", B: "text-yellow-400 bg-yellow-950 border-yellow-800", C: "text-gray-400 bg-gray-800 border-gray-700" }

export default function ProjectPage() {
  const { id } = useParams<{ id: string }>()
  const router = useRouter()
  const [project, setProject] = useState<Project | null>(null)
  const [candidates, setCandidates] = useState<Candidate[]>([])
  const [screening, setScreening] = useState(false)
  const [screeningFile, setScreeningFile] = useState("")
  const [error, setError] = useState("")
  const [selected, setSelected] = useState<Candidate | null>(null)

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (!data.session) { router.replace("/login"); return }
      getProject(id).then(({ project, candidates }) => {
        setProject(project)
        setCandidates(candidates)
      })
    })
  }, [id, router])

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
        setError(msg === "INSUFFICIENT_CREDITS" ? "You've run out of credits — top up in the dashboard." : `Failed to screen ${file.name}`)
      } finally {
        setScreening(false)
        setScreeningFile("")
      }
    }
  }, [project])

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop, accept: { "application/pdf": [".pdf"], "application/vnd.openxmlformats-officedocument.wordprocessingml.document": [".docx"], "text/plain": [".txt"] },
    disabled: screening,
  })

  if (!project) return <div className="min-h-screen flex items-center justify-center text-gray-500 text-sm">Loading…</div>

  return (
    <div className="min-h-screen">
      <header className="border-b border-gray-800 px-6 py-4 flex items-center gap-4">
        <Link href="/dashboard" className="text-gray-500 hover:text-gray-300 transition">
          <ArrowLeft size={16} />
        </Link>
        <div>
          <h1 className="text-white font-semibold text-sm">{project.title}</h1>
          <p className="text-gray-500 text-xs">{candidates.length} candidate{candidates.length !== 1 ? "s" : ""}</p>
        </div>
      </header>

      <div className="max-w-6xl mx-auto px-6 py-8 grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left: upload + candidate list */}
        <div className="lg:col-span-2 space-y-5">
          {/* Drop zone */}
          <div {...getRootProps()}
            className={`border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition ${isDragActive ? "border-blue-500 bg-blue-950/20" : "border-gray-700 hover:border-gray-500"} ${screening ? "opacity-50 cursor-not-allowed" : ""}`}>
            <input {...getInputProps()} />
            <Upload size={24} className="mx-auto mb-3 text-gray-500" />
            {screening ? (
              <div>
                <p className="text-sm text-blue-400 font-medium">Screening {screeningFile}…</p>
                <p className="text-xs text-gray-500 mt-1">This takes about 10 seconds</p>
              </div>
            ) : (
              <div>
                <p className="text-sm text-gray-300 font-medium">Drop CVs here to screen</p>
                <p className="text-xs text-gray-500 mt-1">PDF, DOCX or TXT · 1 credit per CV</p>
              </div>
            )}
          </div>
          {error && <p className="text-red-400 text-sm">{error}</p>}

          {/* Candidate list */}
          {candidates.length === 0 ? (
            <div className="text-center py-16 text-gray-600 text-sm">Drop some CVs to get started</div>
          ) : (
            <div className="space-y-2">
              {candidates.map(c => (
                <button key={c.id} onClick={() => setSelected(selected?.id === c.id ? null : c)}
                  className={`w-full text-left bg-gray-900 border rounded-xl px-5 py-4 transition ${selected?.id === c.id ? "border-blue-500" : "border-gray-800 hover:border-gray-600"}`}>
                  <div className="flex items-center gap-3">
                    <span className={`text-xs font-semibold border rounded px-1.5 py-0.5 ${gradeColor[c.grade as keyof typeof gradeColor] ?? gradeColor.C}`}>{c.grade}</span>
                    <span className="text-white font-medium text-sm flex-1">{c.name}</span>
                    <span className="text-gray-400 text-sm font-medium">{c.score}</span>
                  </div>
                  <p className="text-gray-500 text-xs mt-2 leading-relaxed">{c.assessment}</p>
                  {c.skills && c.skills.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 mt-2">
                      {c.skills.slice(0, 5).map((s, i) => (
                        <span key={i} className="text-xs bg-gray-800 text-gray-400 rounded px-2 py-0.5">{s}</span>
                      ))}
                    </div>
                  )}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Right: candidate detail card */}
        <div>
          {selected ? (
            <div className="bg-gray-900 border border-gray-700 rounded-xl p-5 sticky top-6 space-y-5">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className={`text-xs font-semibold border rounded px-1.5 py-0.5 ${gradeColor[selected.grade as keyof typeof gradeColor] ?? gradeColor.C}`}>{selected.grade}</span>
                  <span className="text-white font-semibold">{selected.name}</span>
                </div>
                <div className="flex items-center gap-1 text-gray-500 text-xs">
                  <Zap size={11} className="text-yellow-400" />
                  <span>Score: {selected.score}/100</span>
                </div>
              </div>

              <div>
                <p className="text-xs font-medium text-gray-400 uppercase tracking-wider mb-1.5">Assessment</p>
                <p className="text-sm text-gray-300 leading-relaxed">{selected.assessment}</p>
              </div>

              {selected.gap_note && (
                <div>
                  <p className="text-xs font-medium text-gray-400 uppercase tracking-wider mb-1.5">Gap</p>
                  <p className="text-sm text-amber-400/80 leading-relaxed">{selected.gap_note}</p>
                </div>
              )}

              {selected.pitch_bullets && selected.pitch_bullets.length > 0 && (
                <div>
                  <p className="text-xs font-medium text-gray-400 uppercase tracking-wider mb-1.5">Pitch bullets</p>
                  <ul className="space-y-2">
                    {selected.pitch_bullets.map((b, i) => (
                      <li key={i} className="text-sm text-gray-300 leading-relaxed flex gap-2">
                        <span className="text-blue-500 mt-0.5">•</span> {b}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="pt-2 border-t border-gray-800 grid grid-cols-2 gap-2">
                <button className="text-xs bg-gray-800 hover:bg-gray-700 text-gray-300 rounded-lg py-2 transition">Draft InMail</button>
                <button className="text-xs bg-gray-800 hover:bg-gray-700 text-gray-300 rounded-lg py-2 transition">Format CV</button>
              </div>
            </div>
          ) : (
            <div className="bg-gray-900 border border-gray-800 rounded-xl p-5">
              <p className="text-xs font-medium text-gray-500 uppercase tracking-wider mb-3">Job Description</p>
              <p className="text-sm text-gray-400 leading-relaxed whitespace-pre-wrap line-clamp-20">{project.jd_text || "No JD added yet."}</p>
              {project.hiring_manager_notes && (
                <>
                  <p className="text-xs font-medium text-gray-500 uppercase tracking-wider mt-4 mb-2">Hiring manager notes</p>
                  <p className="text-sm text-gray-400 leading-relaxed">{project.hiring_manager_notes}</p>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
