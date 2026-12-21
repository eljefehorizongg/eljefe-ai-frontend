import { supabase } from "./supabase"

const API = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000"

async function authHeaders(): Promise<Record<string, string>> {
  const { data } = await supabase.auth.getSession()
  const token = data.session?.access_token
  return token ? { Authorization: `Bearer ${token}` } : {}
}

export async function getProjects() {
  const headers = await authHeaders()
  const res = await fetch(`${API}/api/projects`, { headers })
  if (!res.ok) throw new Error("Failed to fetch projects")
  return res.json()
}

export interface ProjectMeta {
  role_category?: string | null; location?: string | null; industry?: string | null
  salary_min?: number | null; salary_max?: number | null; salary_period?: string | null; salary_currency?: string | null
  employment_type?: string | null; work_arrangement?: string | null; seniority?: string | null
}

export async function suggestProjectMeta(jd_text: string): Promise<ProjectMeta> {
  const headers = await authHeaders()
  const res = await fetch(`${API}/api/projects/suggest-meta`, {
    method: "POST", headers: { ...headers, "Content-Type": "application/json" },
    body: JSON.stringify({ jd_text }),
  })
  if (!res.ok) return {}
  return res.json()
}

export async function getSimilarCandidates(projectId: string) {
  const headers = await authHeaders()
  const res = await fetch(`${API}/api/projects/${projectId}/similar-candidates`, { headers })
  if (!res.ok) return { candidates: [], count: 0 }
  return res.json() as Promise<{ candidates: { id: string; name: string; score: number; grade: string; assessment: string; project_id: string }[]; count: number }>
}

export async function createProject(data: { title: string; jd_text: string; hiring_manager_notes?: string; role_category?: string; location?: string; industry?: string; salary_band?: string; company_name?: string; disclose_company?: boolean
  salary_currency?: string; salary_min?: number; salary_max?: number; salary_period?: string; salary_negotiable?: boolean
  salary_extras?: string[]; salary_extras_note?: string; employment_type?: string; work_arrangement?: string; seniority?: string }) {
  const headers = await authHeaders()
  const res = await fetch(`${API}/api/projects`, {
    method: "POST", headers: { ...headers, "Content-Type": "application/json" },
    body: JSON.stringify(data),
  })
  if (!res.ok) throw new Error("Failed to create project")
  return res.json()
}

export async function closeProject(id: string, body: { outcome: "filled_us" | "filled_elsewhere" | "cancelled"; candidate_id?: string; note?: string }) {
  const headers = await authHeaders()
  const res = await fetch(`${API}/api/projects/${id}/close`, {
    method: "POST", headers: { ...headers, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error(err.error || "Could not close the project")
  }
  return res.json()
}

export async function reopenProject(id: string) {
  const headers = await authHeaders()
  const res = await fetch(`${API}/api/projects/${id}/reopen`, { method: "POST", headers })
  if (!res.ok) throw new Error("Could not reopen the project")
  return res.json()
}

export async function getProject(id: string) {
  const headers = await authHeaders()
  const res = await fetch(`${API}/api/projects/${id}`, { headers })
  if (!res.ok) throw new Error("Failed to fetch project")
  return res.json()
}

export async function screenCV(projectId: string, file: File) {
  const headers = await authHeaders()
  const form = new FormData()
  form.append("project_id", projectId)
  form.append("cv_file", file)
  const res = await fetch(`${API}/api/screen`, { method: "POST", headers, body: form })
  if (res.status === 402) throw new Error("INSUFFICIENT_CREDITS")
  if (!res.ok) throw new Error("Screening failed")
  return res.json()
}

export async function getCredits() {
  const headers = await authHeaders()
  const res = await fetch(`${API}/api/credits`, { headers })
  if (!res.ok) throw new Error("Failed to fetch credits")
  return res.json()
}

export async function chatWithAI(message: string) {
  const headers = await authHeaders()
  const res = await fetch(`${API}/api/chat`, {
    method: "POST",
    headers: { ...headers, "Content-Type": "application/json" },
    body: JSON.stringify({ message }),
  })
  if (!res.ok) throw new Error("Chat failed")
  return res.json() as Promise<{ answer: string; count: number }>
}

export interface Suggestion {
  id: string; name: string; score: number; grade: string; assessment: string; from_project: string
}

export async function getSuggestions(projectId: string): Promise<Suggestion[]> {
  const headers = await authHeaders()
  const res = await fetch(`${API}/api/projects/${projectId}/suggestions`, { headers })
  if (!res.ok) return []
  return res.json()
}

export async function rescreenSuggestion(projectId: string, candidateId: string) {
  const headers = await authHeaders()
  const res = await fetch(`${API}/api/projects/${projectId}/rescreen/${candidateId}`, {
    method: "POST", headers,
  })
  if (res.status === 402) throw new Error("INSUFFICIENT_CREDITS")
  if (!res.ok) throw new Error("Re-screen failed")
  return res.json()
}

export async function getStats() {
  const headers = await authHeaders()
  const res = await fetch(`${API}/api/stats`, { headers })
  if (!res.ok) return { top_candidate: null }
  return res.json() as Promise<{ top_candidate: { name: string; score: number; project: string } | null }>
}

export interface CallTodayItem {
  candidate_id: string
  name: string
  score: number | null
  grade: string | null
  project_id: string
  project_title: string
  reason: string
  days: number
}

export interface WhoToCallData {
  re_engage: CallTodayItem[]
  follow_up: CallTodayItem[]
  check_in: CallTodayItem[]
}

export async function getWhoToCall(): Promise<WhoToCallData> {
  const headers = await authHeaders()
  const res = await fetch(`${API}/api/who-to-call`, { headers })
  if (!res.ok) return { re_engage: [], follow_up: [], check_in: [] }
  return res.json()
}

export async function updateProject(id: string, data: { title?: string; jd_text?: string; hiring_manager_notes?: string }) {
  const headers = await authHeaders()
  const res = await fetch(`${API}/api/projects/${id}`, {
    method: "PATCH", headers: { ...headers, "Content-Type": "application/json" },
    body: JSON.stringify(data),
  })
  if (!res.ok) throw new Error("Failed to update project")
  return res.json()
}

export async function updateCandidateFeedback(candidateId: string, feedback: object) {
  const headers = await authHeaders()
  const res = await fetch(`${API}/api/candidates/${candidateId}/feedback`, {
    method: "PATCH", headers: { ...headers, "Content-Type": "application/json" },
    body: JSON.stringify({ feedback }),
  })
  if (!res.ok) throw new Error("Failed to save feedback")
  return res.json()
}

export async function updateCandidateNotes(candidateId: string, notes: string) {
  const headers = await authHeaders()
  const res = await fetch(`${API}/api/candidates/${candidateId}/notes`, {
    method: "PATCH", headers: { ...headers, "Content-Type": "application/json" },
    body: JSON.stringify({ notes }),
  })
  if (!res.ok) throw new Error("Failed to save notes")
  return res.json()
}

export async function updateCandidateName(candidateId: string, name: string) {
  const headers = await authHeaders()
  const res = await fetch(`${API}/api/candidates/${candidateId}/name`, {
    method: "PATCH", headers: { ...headers, "Content-Type": "application/json" },
    body: JSON.stringify({ name }),
  })
  if (!res.ok) throw new Error("Failed to update name")
  return res.json()
}

export async function updateCandidateContactInfo(candidateId: string, email: string | null, phone: string | null) {
  const headers = await authHeaders()
  const res = await fetch(`${API}/api/candidates/${candidateId}/contact-info`, {
    method: "PATCH", headers: { ...headers, "Content-Type": "application/json" },
    body: JSON.stringify({ email, phone }),
  })
  if (!res.ok) throw new Error("Failed to update contact info")
  return res.json()
}

export async function moveCandidateStage(candidateId: string, stage: "screening" | "contacted" | "interview" | "offer" | "placed") {
  const headers = await authHeaders()
  const res = await fetch(`${API}/api/candidates/${candidateId}/stage`, {
    method: "PATCH", headers: { ...headers, "Content-Type": "application/json" },
    body: JSON.stringify({ stage }),
  })
  if (!res.ok) throw new Error("Failed to move stage")
  return res.json()
}

export interface CVData {
  name: string
  position: string
  location: string
  availability: string
  pitch_bullets: string[]
  experience: Array<{ company: string; dates: string; roles: Array<{ title: string; dates: string; bullets: string[] }> }>
  education: Array<{ qualification: string; institution: string; dates: string }>
  languages: string[]
  certifications: string[]
  competencies: string[]
}

// Thrown when the server says a feature needs a monthly plan and the free tries are used up.
export class PlanRequiredError extends Error {
  feature: string
  constructor(message: string, feature: string) { super(message); this.name = "PlanRequiredError"; this.feature = feature }
}

async function failFrom(res: Response, fallback: string): Promise<never> {
  const err = await res.json().catch(() => ({})) as { error?: string; code?: string; feature?: string }
  if (res.status === 403 && err.code === "plan_required") throw new PlanRequiredError(err.error || fallback, err.feature || "")
  throw new Error(err.error || fallback)
}

export async function formatCV(candidateId: string, mode: "sellin" | "full" = "sellin") {
  const headers = await authHeaders()
  const res = await fetch(`${API}/api/candidates/${candidateId}/format-cv`, {
    method: "POST", headers: { ...headers, "Content-Type": "application/json" },
    body: JSON.stringify({ mode }),
  })
  if (!res.ok) return failFrom(res, "Format CV failed")
  return res.json() as Promise<{ cv_data: CVData; pitch_bullets: string[]; used_template: boolean }>
}

export async function renderCV(cv: CVData): Promise<{ blob: Blob; filename: string }> {
  const headers = await authHeaders()
  const res = await fetch(`${API}/api/cv/render`, {
    method: "POST", headers: { ...headers, "Content-Type": "application/json" },
    body: JSON.stringify({ cv }),
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error((err as { error?: string }).error || "Could not build the PDF")
  }
  const { pdf, filename } = await res.json() as { pdf: string; filename: string }
  const bytes = Uint8Array.from(atob(pdf), c => c.charCodeAt(0))
  return { blob: new Blob([bytes], { type: "application/pdf" }), filename }
}

export async function markCandidateStatus(candidateId: string, type: "inmail" | "placed") {
  const headers = await authHeaders()
  const res = await fetch(`${API}/api/candidates/${candidateId}/mark-sent`, {
    method: "POST", headers: { ...headers, "Content-Type": "application/json" },
    body: JSON.stringify({ type }),
  })
  if (!res.ok) throw new Error("Failed to update status")
  return res.json()
}

export async function getSubscription() {
  const headers = await authHeaders()
  const res = await fetch(`${API}/api/subscription`, { headers })
  if (!res.ok) throw new Error("Failed to fetch subscription")
  return res.json() as Promise<{ subscription_plan: string | null; subscription_status: string | null }>
}

export async function openBillingPortal() {
  const headers = await authHeaders()
  const res = await fetch(`${API}/api/subscriptions/portal`, { method: "POST", headers })
  if (!res.ok) {
    const err = await res.json().catch(() => ({})) as { error?: string }
    throw new Error(err.error || "Could not open the subscription page.")
  }
  return res.json() as Promise<{ url: string }>
}

export async function createSubscription(plan: string) {
  const headers = await authHeaders()
  const res = await fetch(`${API}/api/subscriptions/checkout`, {
    method: "POST", headers: { ...headers, "Content-Type": "application/json" },
    body: JSON.stringify({ plan }),
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({})) as { error?: string }
    throw new Error(err.error || "Checkout failed. Please try again.")
  }
  return res.json() as Promise<{ url: string }>
}

export async function buyCredits(pack: "starter" | "pro" | "power" | { custom: number }) {
  const headers = await authHeaders()
  const body = typeof pack === "string"
    ? { pack }
    : { custom_credits: pack.custom }
  const res = await fetch(`${API}/api/credits/checkout`, {
    method: "POST", headers: { ...headers, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  })
  if (!res.ok) throw new Error("Checkout failed")
  return res.json()
}

export async function getTemplates(): Promise<Record<string, string>> {
  const headers = await authHeaders()
  const res = await fetch(`${API}/api/templates`, { headers })
  if (!res.ok) return {}
  return res.json()
}

export async function saveTemplate(template_type: string, content: string) {
  const headers = await authHeaders()
  const res = await fetch(`${API}/api/templates`, {
    method: "POST", headers: { ...headers, "Content-Type": "application/json" },
    body: JSON.stringify({ template_type, content }),
  })
  if (!res.ok) throw new Error("Failed to save template")
  return res.json()
}

export async function getPreferences(): Promise<{ language?: string | null; currency?: string | null }> {
  const headers = await authHeaders()
  const res = await fetch(`${API}/api/preferences`, { headers })
  if (!res.ok) return {}
  return res.json()
}

export async function savePreferences(data: { language?: string; currency?: string }) {
  const headers = await authHeaders()
  const res = await fetch(`${API}/api/preferences`, {
    method: "PATCH", headers: { ...headers, "Content-Type": "application/json" },
    body: JSON.stringify(data),
  })
  if (!res.ok) throw new Error("Failed to save preferences")
  return res.json()
}

export async function uploadCVTemplate(template_type: string, file: File): Promise<{ ok: boolean; chars: number }> {
  const headers = await authHeaders()
  const form = new FormData()
  form.append("template_type", template_type)
  form.append("file", file)
  const res = await fetch(`${API}/api/templates/upload`, { method: "POST", headers, body: form })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error((err as { error?: string }).error || "Upload failed")
  }
  return res.json()
}

export interface PreviewCandidate {
  id: string
  name: string
  fit: string
  score: number
  reason: string
  from_project: string
  source?: "screened" | "talent_pool"
}

export interface TalentPoolEntry {
  id: string
  name: string
  extracted_role: string
  extracted_skills: string[]
  created_at: string
}

export interface CVRoutingResult {
  filename: string
  cv_text: string
  name: string
  extracted_role: string
  extracted_skills: string[]
  best_project_id: string | null
  best_project_title: string
  confidence: number
  reason: string
  all_projects: Array<{ id: string; title: string }>
}

export async function previewSimilarCandidates(projectId: string): Promise<PreviewCandidate[]> {
  const headers = await authHeaders()
  const res = await fetch(`${API}/api/projects/${projectId}/preview-similar`, { method: "POST", headers })
  if (!res.ok) return []
  const data = await res.json()
  return data.candidates || []
}

export async function getTalentPool(): Promise<TalentPoolEntry[]> {
  const headers = await authHeaders()
  const res = await fetch(`${API}/api/talent-pool`, { headers })
  if (!res.ok) return []
  return res.json()
}

export async function addToTalentPool(data: { name: string; cv_text: string; extracted_role: string; extracted_skills: string[] }): Promise<TalentPoolEntry> {
  const headers = await authHeaders()
  const res = await fetch(`${API}/api/talent-pool`, {
    method: "POST", headers: { ...headers, "Content-Type": "application/json" },
    body: JSON.stringify(data),
  })
  if (!res.ok) throw new Error("Failed to add to talent pool")
  return res.json()
}

export async function deleteTalentPoolEntry(id: string): Promise<void> {
  const headers = await authHeaders()
  await fetch(`${API}/api/talent-pool/${id}`, { method: "DELETE", headers })
}

export async function screenTalentPoolEntry(entryId: string, projectId: string) {
  const headers = await authHeaders()
  const res = await fetch(`${API}/api/talent-pool/${entryId}/screen/${projectId}`, { method: "POST", headers })
  if (res.status === 402) throw new Error("INSUFFICIENT_CREDITS")
  if (!res.ok) throw new Error("Screening failed")
  return res.json()
}

export async function routeCVs(files: File[]): Promise<CVRoutingResult[]> {
  const headers = await authHeaders()
  const form = new FormData()
  files.forEach(f => form.append("cv_files", f))
  const res = await fetch(`${API}/api/cv-inbox/route`, { method: "POST", headers, body: form })
  if (!res.ok) return []
  const data = await res.json()
  return data.results || []
}

export async function screenCVFromInbox(projectId: string, cvText: string) {
  const headers = await authHeaders()
  const res = await fetch(`${API}/api/cv-inbox/screen`, {
    method: "POST", headers: { ...headers, "Content-Type": "application/json" },
    body: JSON.stringify({ project_id: projectId, cv_text: cvText }),
  })
  if (res.status === 402) throw new Error("INSUFFICIENT_CREDITS")
  if (!res.ok) throw new Error("Screening failed")
  return res.json()
}

export interface ShareLink {
  token: string
  url: string
  expires_at: string
}

export interface ShareCandidate {
  id: string
  name: string
  fit: string
  assessment: string
  gap_note: string
  pitch_bullets: string[]
  skills: string[]
  source: string
  cv_text: string
  notes: string
}

export interface ShareData {
  title: string
  company: string | null
  expires_at: string
  closed?: boolean
  candidates: ShareCandidate[]
}

export interface ShareComment {
  id: string
  token: string
  candidate_id: string
  commenter_name: string
  body: string
  created_at: string
}

export async function createShareLink(projectId: string): Promise<ShareLink> {
  const headers = await authHeaders()
  const res = await fetch(`${API}/api/projects/${projectId}/share`, { method: "POST", headers })
  if (res.status === 402) throw new Error("INSUFFICIENT_CREDITS")
  if (!res.ok) throw new Error("Failed to create share link")
  return res.json()
}

export async function getShareData(token: string): Promise<ShareData> {
  const res = await fetch(`${API}/api/share/${token}`)
  if (res.status === 410) throw new Error("EXPIRED")
  if (!res.ok) throw new Error("Not found")
  return res.json()
}

export async function postShareComment(token: string, candidateId: string, commenterName: string, body: string): Promise<ShareComment> {
  const res = await fetch(`${API}/api/share/${token}/comment`, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ candidate_id: candidateId, commenter_name: commenterName, body }),
  })
  if (!res.ok) throw new Error("Failed to post comment")
  return res.json()
}

export async function postShareDecision(token: string, candidateId: string, decision: string): Promise<void> {
  await fetch(`${API}/api/share/${token}/comment`, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ candidate_id: candidateId, decision }),
  })
}

export async function getShareComments(projectId: string): Promise<ShareComment[]> {
  const headers = await authHeaders()
  const res = await fetch(`${API}/api/projects/${projectId}/share-comments`, { headers })
  if (!res.ok) return []
  return res.json()
}

export interface AppNotification {
  id: string
  type: string
  title: string
  body: string | null
  candidate_id: string | null
  project_id: string | null
  is_read: boolean
  created_at: string
  payload?: Record<string, unknown> | null
}

export async function getNotifications(): Promise<AppNotification[]> {
  const headers = await authHeaders()
  const res = await fetch(`${API}/api/notifications`, { headers })
  if (!res.ok) return []
  return res.json()
}

export async function markNotificationsRead(ids?: string[]): Promise<void> {
  const headers = await authHeaders()
  await fetch(`${API}/api/notifications/mark-read`, {
    method: "POST",
    headers: { ...headers, "Content-Type": "application/json" },
    body: JSON.stringify(ids ? { ids } : {}),
  })
}

export interface MarketJob {
  company: string
  role: string
  fit_score: number
  reason: string
  salary?: string | null
  url: string
  source: string
}

export interface CandidateDetail {
  id: string
  name: string
  email?: string | null
  phone?: string | null
  linkedin_url?: string | null
  score?: number | null
  grade?: string | null
  cv_text?: string | null
  assessment?: string | null
  gap_note?: string | null
  pipeline_stage?: string | null
  interview_feedback?: string | null
  notes?: string | null
  candidate_notes?: string | null
  market_map_results?: MarketJob[] | null
  market_map_updated_at?: string | null
  market_map_share_token?: string | null
  last_activity_at?: string | null
  last_activity_label?: string | null
  pitch_bullets?: string[] | null
  created_at?: string
  project_id?: string | null
}

export interface CrossProject {
  candidate_id: string
  project_id: string
  project_title: string
  pipeline_stage: string
  score?: number | null
  grade?: string | null
}

export async function getCrossProjects(candidateId: string): Promise<CrossProject[]> {
  const headers = await authHeaders()
  const res = await fetch(`${API}/api/candidates/${candidateId}/cross-projects`, { headers })
  if (!res.ok) return []
  return res.json()
}

export interface NoteEntry {
  text: string
  created_at: string
}

export function parseNotes(raw: string | null | undefined): NoteEntry[] {
  if (!raw) return []
  try {
    const parsed = JSON.parse(raw)
    if (Array.isArray(parsed)) return parsed as NoteEntry[]
    return raw.trim() ? [{ text: raw, created_at: "" }] : []
  } catch {
    return raw.trim() ? [{ text: raw, created_at: "" }] : []
  }
}

export async function appendCandidateNote(candidateId: string, text: string): Promise<NoteEntry[]> {
  const headers = await authHeaders()
  const res = await fetch(`${API}/api/candidates/${candidateId}/notes/entry`, {
    method: "POST",
    headers: { ...headers, "Content-Type": "application/json" },
    body: JSON.stringify({ text }),
  })
  if (!res.ok) throw new Error("Failed to save note")
  const data = await res.json()
  return data.entries || []
}

export async function generatePitch(candidateId: string, cvText: string): Promise<string[]> {
  const headers = await authHeaders()
  const res = await fetch(`${API}/api/candidates/${candidateId}/pitch`, {
    method: "POST",
    headers: { ...headers, "Content-Type": "application/json" },
    body: JSON.stringify({ cv_text: cvText }),
  })
  if (!res.ok) throw new Error("Failed to generate pitch")
  const data = await res.json()
  return data.bullets || []
}

export async function getCandidate(candidateId: string): Promise<CandidateDetail> {
  const headers = await authHeaders()
  const res = await fetch(`${API}/api/candidates/${candidateId}`, { headers })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error((err as { error?: string }).error || `HTTP ${res.status}`)
  }
  return res.json()
}

export async function startMarketMap(candidateId: string, linkedinUrl?: string | null): Promise<{ job_id: string }> {
  const headers = await authHeaders()
  const res = await fetch(`${API}/api/candidates/${candidateId}/market-map`, {
    method: "POST", headers: { ...headers, "Content-Type": "application/json" },
    body: JSON.stringify({ linkedin_url: linkedinUrl || null }),
  })
  if (!res.ok) return failFrom(res, "Failed to start market map")
  return res.json()
}

export async function pollMarketMap(jobId: string): Promise<{ status: string; log: string[]; results: MarketJob[]; error?: string }> {
  const headers = await authHeaders()
  const res = await fetch(`${API}/api/market-map/${jobId}`, { headers })
  if (!res.ok) throw new Error("Failed to poll market map")
  return res.json()
}

export async function shareMarketMap(candidateId: string): Promise<{ share_url: string; token: string }> {
  const headers = await authHeaders()
  const res = await fetch(`${API}/api/candidates/${candidateId}/market-map/share`, {
    method: "POST", headers,
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error((err as { error?: string }).error || "Failed to create share link")
  }
  return res.json()
}

export async function getPublicMarketMap(token: string): Promise<{ candidate_name: string; results: MarketJob[]; updated_at: string }> {
  const res = await fetch(`${API}/api/public/market-map/${token}`)
  if (!res.ok) throw new Error("Not found")
  return res.json()
}

export async function draftMarketEmail(jobId: string, jobIndex: number): Promise<{ email: string }> {
  const headers = await authHeaders()
  const res = await fetch(`${API}/api/market-map/${jobId}/draft-email`, {
    method: "POST", headers: { ...headers, "Content-Type": "application/json" },
    body: JSON.stringify({ job_index: jobIndex }),
  })
  if (!res.ok) throw new Error("Failed to draft email")
  return res.json()
}

export async function draftCandidateMarketEmail(candidateId: string, jobIndex: number): Promise<{ email: string }> {
  const headers = await authHeaders()
  const res = await fetch(`${API}/api/candidates/${candidateId}/market-map/draft-email`, {
    method: "POST", headers: { ...headers, "Content-Type": "application/json" },
    body: JSON.stringify({ job_index: jobIndex }),
  })
  if (!res.ok) throw new Error("Failed to draft email")
  return res.json()
}

export async function uploadBrandingImage(template_type: "cv_header_image" | "cv_footer_image", file: File): Promise<{ ok: boolean; size: number }> {
  const headers = await authHeaders()
  const form = new FormData()
  form.append("template_type", template_type)
  form.append("file", file)
  const res = await fetch(`${API}/api/templates/upload-image`, { method: "POST", headers, body: form })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error((err as { error?: string }).error || "Upload failed")
  }
  return res.json()
}
