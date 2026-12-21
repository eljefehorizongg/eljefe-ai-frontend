"use client"
import React, { useEffect, useState, useRef } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { supabase } from "@/lib/supabase"
import { isClosed, outcomeOf } from "@/lib/projectStatus"
import { useAccountType } from "@/lib/accountType"
import { allowanceFor, plansFor, planLabel, isPlanId, unitFor, TEAM_PLAN_MAILTO } from "@/lib/plans"
import { CURRENCIES, PERIODS, EXTRAS, EMPLOYMENT_TYPES, WORK_ARRANGEMENTS, SENIORITIES, quickBands, digitsOnly, withCommas, salaryLabel, type Period } from "@/lib/pay"
import { getProjects, createProject, getCredits, buyCredits, chatWithAI, getSubscription, createSubscription, getStats, suggestProjectMeta, getWhoToCall, WhoToCallData, CallTodayItem, getNotifications, markNotificationsRead, AppNotification } from "@/lib/api"
import { Plus, LogOut, FolderOpen, ArrowRight, Sparkles, ArrowUp, ChevronDown, Coins, Gem, PartyPopper, CreditCard, Star, Map as MapIcon, Check, Home, Settings, ChevronUp, Zap, Users, BarChart2, HelpCircle, FileText, Shield, Inbox, RefreshCw, MessageCircle, Heart, Bell } from "lucide-react"

interface Project {
  id: string; title: string; candidate_count: number; created_at: string; grade_counts?: { A: number; B: number; C: number }
  status?: string | null; closed_at?: string | null; closed_outcome?: string | null; closed_candidate_name?: string | null
}
interface Credits { credits: number; referral_code: string; subscription_plan?: string | null; subscription_status?: string | null }
interface Subscription { subscription_plan: string | null; subscription_status: string | null }

const FIELD = "w-full bg-[#0a0a0a] border border-[#2a2a2a] rounded-[10px] px-3.5 py-2.5 text-[13px] text-[#e2e8f0] placeholder:text-[#7b8aa0] focus:outline-none focus:border-[#81e4c4] transition"
const LABEL = "block text-[12px] text-[#94a3b8] mb-1.5"
const SECTION = "text-[11px] font-semibold uppercase tracking-[0.08em] text-[#81e4c4] mb-2"

function SelectBox({ value, onChange, children }: { value: string; onChange: (v: string) => void; children: React.ReactNode }) {
  return (
    <div className="relative">
      <select value={value} onChange={e => onChange(e.target.value)} className={`${FIELD} appearance-none pr-9`}>{children}</select>
      <ChevronDown size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-[#7b8aa0] pointer-events-none" />
    </div>
  )
}

function Chip({ active, onClick, children, round }: { active: boolean; onClick: () => void; children: React.ReactNode; round?: boolean }) {
  return (
    <button type="button" onClick={onClick}
      className={`text-[12px] border transition ${round ? "rounded-full px-3 py-1" : "rounded-lg px-3 py-1.5"} ${
        active ? "text-[#81e4c4] bg-[#0d2e22] border-[#1a5c40]" : "text-[#94a3b8] bg-[#1a1a1a] border-[#262626] hover:border-[#3a3a3a] hover:text-white"}`}>
      {children}
    </button>
  )
}

export default function Dashboard() {
  const router = useRouter()
  const accountType = useAccountType() ?? "agency"
  const inhouse = accountType === "inhouse"
  const unit = unitFor(accountType)
  const [projects, setProjects]   = useState<Project[]>([])
  const [projectFilter, setProjectFilter] = useState<"open" | "closed">("open")
  const [credits, setCredits]     = useState<Credits | null>(null)
  const [userName, setUserName]   = useState("")
  const [userEmail, setUserEmail] = useState("")
  const [loading, setLoading]     = useState(true)
  const [showUserMenu, setShowUserMenu] = useState(false)

  // Create project modal
  const [showNew, setShowNew]     = useState(false)
  const [newTitle, setNewTitle]   = useState("")
  const [newJD, setNewJD]         = useState("")
  const [creating, setCreating]   = useState(false)
  const [newCategory, setNewCategory]   = useState("")
  const [newLocation, setNewLocation]   = useState("")
  const [newIndustry, setNewIndustry]   = useState("")
  const [salaryPeriod, setSalaryPeriod] = useState<Period>("year")
  const [salaryMin, setSalaryMin]       = useState("")
  const [salaryMax, setSalaryMax]       = useState("")
  const [salaryNegotiable, setSalaryNegotiable] = useState(false)
  const [salaryExtras, setSalaryExtras] = useState<string[]>([])
  const [extrasNote, setExtrasNote]     = useState("")
  const [employmentType, setEmploymentType]   = useState("")
  const [workArrangement, setWorkArrangement] = useState("")
  const [seniority, setSeniority]       = useState("")
  const payTouched = useRef(false)   // once the user edits pay by hand, auto-fill stops overriding currency/period
  const [newCalib, setNewCalib]         = useState("")
  const [newCompany, setNewCompany]     = useState("")
  const [discloseCo, setDiscloseCo]     = useState(false)
  const [newCurrency, setNewCurrency]   = useState("USD")
  const [locationSuggestions, setLocationSuggestions] = useState<string[]>([])
  const [showLocSugg, setShowLocSugg]   = useState(false)
  const [suggesting, setSuggesting]     = useState(false)
  const suggestTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const CITIES = [
    "Sydney","Melbourne","Brisbane","Perth","Adelaide","Canberra",
    "Singapore","Hong Kong","Tokyo","Shanghai","Beijing","Kuala Lumpur","Bangkok","Manila","Jakarta",
    "London","Dublin","Amsterdam","Berlin","Frankfurt","Paris","Zurich","Stockholm","Copenhagen","Oslo",
    "New York","San Francisco","Los Angeles","Chicago","Boston","Seattle","Austin","Miami","Toronto","Vancouver",
    "Dubai","Abu Dhabi","Doha","Riyadh","Tel Aviv",
    "Auckland","Wellington",
    "Johannesburg","Cape Town",
    "São Paulo","Mexico City","Buenos Aires",
    "Mumbai","Bangalore","Delhi",
    "Remote","Hybrid","Global",
  ]
  const CATEGORIES = [
    "Product","Engineering","IT","Data & Analytics","Design","Project Management",
    "Sales","Marketing","Finance","Operations","HR","Legal","Consulting",
    "Healthcare","Customer Success","Transformation","Executive","Other",
  ]

  // AI chat
  const [chatInput, setChatInput] = useState("")
  const [chatMessages, setChatMessages] = useState<{ role: "user" | "assistant"; content: string }[]>([])
  const [chatLoading, setChatLoading] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const chatEndRef = useRef<HTMLDivElement>(null)

  const [topCandidate, setTopCandidate] = useState<{ name: string; score: number; project: string } | null>(null)
  const [subscription, setSubscription] = useState<Subscription | null>(null)
  const [subscribing, setSubscribing] = useState<string | null>(null)
  const [customCredits, setCustomCredits] = useState("")
  const [customBuying, setCustomBuying] = useState(false)

  const [whoToCall, setWhoToCall] = useState<WhoToCallData | null>(null)
  const [showPlansModal, setShowPlansModal] = useState(false)
  const [selectedPlan, setSelectedPlan] = useState<string>("team")
  const [subscribeError, setSubscribeError] = useState("")
  const [showTopUp, setShowTopUp] = useState(false)
  const [plansBannerDismissed, setPlansBannerDismissed] = useState(false)
  const [notifications, setNotifications] = useState<AppNotification[]>([])
  const [showNotifDrawer, setShowNotifDrawer] = useState(false)

  const [showReferral, setShowReferral] = useState(false)
  const [referralCopied, setReferralCopied] = useState(false)

  function copyReferral() {
    const code = credits?.referral_code || ""
    navigator.clipboard.writeText(`${window.location.origin}/signup?ref=${code}`)
    setReferralCopied(true)
    setTimeout(() => setReferralCopied(false), 2000)
  }

  const [greeting, setGreeting] = useState("Good evening")
  const [todayStr, setTodayStr] = useState("")
  useEffect(() => {
    const hour = new Date().getHours()
    setTodayStr(new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" }))
    setGreeting(hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening")
  }, [])

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (!data.session) { router.replace("/login"); return }
      // Arriving from Settings -> Upgrade: open the plans window with that plan chosen
      const wanted = new URLSearchParams(window.location.search).get("plan")
      if (wanted && isPlanId(wanted)) {
        setSelectedPlan(wanted)
        setShowPlansModal(true)
        window.history.replaceState(null, "", "/dashboard")
      }
      const meta = data.session.user.user_metadata
      const email = data.session.user.email || ""
      const emailFirst = email.split("@")[0].split(/\d/)[0]
      const capitalized = emailFirst.charAt(0).toUpperCase() + emailFirst.slice(1).toLowerCase()
      setUserName(meta?.full_name?.split(" ")[0] || meta?.name?.split(" ")[0] || capitalized || "there")
      setUserEmail(email)
      Promise.all([
        getProjects(),
        getCredits(),
        getSubscription().catch(() => ({ subscription_plan: null, subscription_status: null })),
        getStats().catch(() => ({ top_candidate: null })),
        getWhoToCall().catch(() => ({ re_engage: [], follow_up: [], check_in: [] })),
        getNotifications().catch(() => []),
      ]).then(([p, c, s, st, wtc, notifs]) => {
        setProjects(p)
        setCredits(c)
        setSubscription(s)
        setTopCandidate(st.top_candidate)
        setWhoToCall(wtc)
        setNotifications(notifs)
        setLoading(false)
        // Check if plans banner was dismissed recently
        const dismissed = localStorage.getItem("plansBannerDismissed")
        if (dismissed && Date.now() - Number(dismissed) < 7 * 24 * 60 * 60 * 1000) {
          setPlansBannerDismissed(true)
        }
      })
    })
  }, [router])

  useEffect(() => {
    if (newJD.length < 150) return
    if (suggestTimer.current) clearTimeout(suggestTimer.current)
    suggestTimer.current = setTimeout(async () => {
      setSuggesting(true)
      try {
        const meta = await suggestProjectMeta(newJD)
        if (meta.role_category) setNewCategory(c => c || meta.role_category!)
        if (meta.location)      setNewLocation(l => l || meta.location!)
        if (meta.industry)      setNewIndustry(i => i || meta.industry!)
        if (!payTouched.current && meta.salary_currency && CURRENCIES.includes(meta.salary_currency)) setNewCurrency(meta.salary_currency)
        if (!payTouched.current && meta.salary_period && PERIODS.some(p => p.id === meta.salary_period)) setSalaryPeriod(meta.salary_period as Period)
        if (meta.salary_min != null) setSalaryMin(s => s || String(Math.round(meta.salary_min!)))
        if (meta.salary_max != null) setSalaryMax(s => s || String(Math.round(meta.salary_max!)))
        if (meta.employment_type && EMPLOYMENT_TYPES.includes(meta.employment_type)) setEmploymentType(v => v || meta.employment_type!)
        if (meta.work_arrangement && WORK_ARRANGEMENTS.includes(meta.work_arrangement)) setWorkArrangement(v => v || meta.work_arrangement!)
        if (meta.seniority && SENIORITIES.includes(meta.seniority)) setSeniority(v => v || meta.seniority!)
      } catch { /* silent */ }
      setSuggesting(false)
    }, 1200)
    return () => { if (suggestTimer.current) clearTimeout(suggestTimer.current) }
  }, [newJD])

  function openTopUp() {
    setShowTopUp(true)
    setTimeout(() => document.getElementById("top-up")?.scrollIntoView({ behavior: "smooth", block: "center" }), 60)
  }

  const openProjects = projects.filter(p => !isClosed(p))
  const closedProjects = projects.filter(p => isClosed(p))

  function handleLocationInput(val: string) {
    setNewLocation(val)
    if (val.length < 1) { setLocationSuggestions([]); setShowLocSugg(false); return }
    const filtered = CITIES.filter(c => c.toLowerCase().startsWith(val.toLowerCase())).slice(0, 6)
    setLocationSuggestions(filtered)
    setShowLocSugg(filtered.length > 0)
  }

  function resetNewProjectForm() {
    setShowNew(false); setNewTitle(""); setNewJD(""); setNewCalib("")
    setNewCategory(""); setNewLocation(""); setNewIndustry("")
    setNewCompany(""); setDiscloseCo(false)
    payTouched.current = false
    setSalaryPeriod("year"); setSalaryMin(""); setSalaryMax(""); setSalaryNegotiable(false)
    setSalaryExtras([]); setExtrasNote("")
    setEmploymentType(""); setWorkArrangement(""); setSeniority("")
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault()
    setCreating(true)
    // if the range was typed the wrong way round, put it right
    let lo = salaryMin ? Number(salaryMin) : undefined
    let hi = salaryMax ? Number(salaryMax) : undefined
    if (lo !== undefined && hi !== undefined && lo > hi) [lo, hi] = [hi, lo]
    const hasPay = salaryNegotiable || lo !== undefined || hi !== undefined
    const band = salaryLabel({ currency: newCurrency, period: salaryPeriod, min: lo !== undefined ? String(lo) : "", max: hi !== undefined ? String(hi) : "", negotiable: salaryNegotiable, extras: salaryExtras })
    const p = await createProject({
      title: newTitle, jd_text: newJD,
      hiring_manager_notes: newCalib || undefined,
      role_category: newCategory || undefined,
      location: newLocation || undefined,
      industry: newIndustry || undefined,
      salary_band: band || undefined,
      salary_currency: hasPay ? newCurrency : undefined,
      salary_period: hasPay && !salaryNegotiable ? salaryPeriod : undefined,
      salary_min: salaryNegotiable ? undefined : lo,
      salary_max: salaryNegotiable ? undefined : hi,
      salary_negotiable: salaryNegotiable || undefined,
      salary_extras: salaryExtras.length ? salaryExtras : undefined,
      salary_extras_note: extrasNote.trim() || undefined,
      employment_type: employmentType || undefined,
      work_arrangement: workArrangement || undefined,
      seniority: seniority || undefined,
      company_name: newCompany || undefined,
      disclose_company: inhouse || discloseCo,
    })
    setProjects(prev => [p, ...prev])
    resetNewProjectForm()
    setCreating(false)
    router.push(`/project/${p.id}`)
  }

  function renderChatText(text: string) {
    return text.split("\n").map((line, i) => {
      const isBullet = /^[-•]\s/.test(line)
      const content = isBullet ? line.replace(/^[-•]\s/, "") : line
      const parts = content.split(/(\*\*[^*]+\*\*)/).map((p, j) =>
        p.startsWith("**") && p.endsWith("**")
          ? <strong key={j} className="text-[#e2e8f0] font-semibold">{p.slice(2, -2)}</strong>
          : <span key={j}>{p}</span>
      )
      if (isBullet) return (
        <div key={i} className="flex gap-2 mt-1">
          <span className="text-[#81e4c4] flex-shrink-0 mt-0.5">·</span>
          <span>{parts}</span>
        </div>
      )
      if (line.trim() === "" || line.trim() === "---") return <div key={i} className="h-2" />
      return <div key={i}>{parts}</div>
    })
  }

  function getSuggestions(question: string): string[] {
    const q = question.toLowerCase()
    if (q.includes("top") || q.includes("best") || q.includes("strongest") || q.includes("rank"))
      return ["Who should I call first?", "Any red flags?", "Who's ready to present?"]
    if (q.includes("gap") || q.includes("miss") || q.includes("weak") || q.includes("concern"))
      return ["Which candidates come closest?", "Should I screen more?", "What should I look for?"]
    if (q.includes("fit") || q.includes("match") || q.includes("suitable") || q.includes("right"))
      return ["Tell me their gaps", "Compare the top two", "Who's closest to ready?"]
    if (q.includes("call") || q.includes("contact") || q.includes("reach") || q.includes("outreach"))
      return ["What should I say to them?", "Draft an InMail", "What's their background?"]
    return ["Who should I prioritise?", "Any red flags to watch?", "What's my next move?"]
  }

  async function handleChat(e: React.FormEvent) {
    e.preventDefault()
    if (!chatInput.trim() || chatLoading) return
    const q = chatInput.trim()
    setChatMessages(prev => [...prev, { role: "user", content: q }])
    setChatInput("")
    setChatLoading(true)
    try {
      const { answer } = await chatWithAI(q)
      setChatMessages(prev => [...prev, { role: "assistant", content: answer }])
      setTimeout(() => chatEndRef.current?.scrollIntoView({ behavior: "smooth" }), 100)
    } catch {
      setChatMessages(prev => [...prev, { role: "assistant", content: "Couldn't reach El Jefe AI — make sure the API is running." }])
    } finally {
      setChatLoading(false)
    }
  }

  async function handleLogout() {
    await supabase.auth.signOut()
    router.replace("/login")
  }

  if (loading) return (
    <div className="min-h-screen flex items-center justify-center text-[#7b8aa0] text-sm">Loading…</div>
  )

  return (
    <div className="flex min-h-screen">

      {/* ── Sidebar ── */}
      <aside className="w-56 flex-shrink-0 bg-black border-r border-[#1a1a1a] flex flex-col fixed h-screen z-10">
        <div className="px-5 py-5 border-b border-[#1a1a1a]">
          <img src="/logo.png" alt="El Jefe AI" className="h-6" />
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          <Link href="/dashboard"
            className="relative flex items-center gap-2.5 px-3 py-2 rounded-lg text-[13px] text-white bg-[#161616]">
            <span className="absolute left-0 top-2 bottom-2 w-0.5 rounded-full bg-[#81e4c4]" />
            <Home size={15} className="text-[#81e4c4]" />
            Home
          </Link>
          <Link href="/cv-inbox"
            className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-[13px] text-[#94a3b8] hover:text-white hover:bg-[#161616] transition">
            <Inbox size={15} />
            CV Inbox
          </Link>
          <button onClick={() => {
              setShowNotifDrawer(v => !v)
              if (!showNotifDrawer) {
                markNotificationsRead().then(() =>
                  setNotifications(prev => prev.map(n => ({ ...n, is_read: true })))
                )
              }
            }}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-[13px] text-[#94a3b8] hover:text-white hover:bg-[#161616] transition relative">
            <Bell size={15} />
            Notifications
            {notifications.filter(n => !n.is_read).length > 0 && (
              <span className="ml-auto flex-shrink-0 min-w-[18px] h-[18px] rounded-full text-black text-[10px] font-semibold flex items-center justify-center px-1" style={{ background: "#81e4c4" }}>
                {notifications.filter(n => !n.is_read).length}
              </span>
            )}
          </button>
          <div className="pt-3 pb-1 px-3">
            <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#7b8aa0]">Projects</span>
          </div>
          {openProjects.slice(0, 6).map(p => (
            <Link key={p.id} href={`/project/${p.id}`}
              className="flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-[12px] text-[#94a3b8] hover:text-white hover:bg-[#161616] transition truncate">
              <FolderOpen size={13} className="flex-shrink-0" />
              <span className="truncate">{p.title}</span>
            </Link>
          ))}
          {openProjects.length === 0 && (
            <p className="px-3 text-[11px] text-[#64748b]">No projects yet</p>
          )}
        </nav>

        <div className="px-3 py-3 border-t border-[#1a1a1a]">
          {/* User card — click to open menu */}
          <div className="relative">
            {showUserMenu && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setShowUserMenu(false)} />
                <div className="absolute bottom-full left-0 right-0 mb-2 bg-[#161616] border border-[#2a2a2a] rounded-xl shadow-2xl py-1.5 z-50 overflow-hidden">
                  <div className="px-3 py-2 border-b border-[#2a2a2a] mb-1">
                    <p className="text-xs font-semibold text-[#e2e8f0] truncate">{userName}</p>
                    <p className="text-[10px] text-[#7b8aa0] truncate">{userEmail}</p>
                  </div>
                  {[
                    { icon: <Settings size={12} />, label: "Settings", action: () => { setShowUserMenu(false); router.push("/settings") } },
                    { icon: <Zap size={12} />, label: "View plans", action: () => { setShowUserMenu(false); setShowPlansModal(true) } },
                    { icon: <Users size={12} />, label: "Invite member", action: () => {}, soon: true },
                    { icon: <BarChart2 size={12} />, label: "Analytics", action: () => {}, soon: true },
                  ].map(({ icon, label, action, soon }) => (
                    <button key={label} onClick={action}
                      className="w-full flex items-center gap-2.5 px-3 py-2 text-xs text-[#94a3b8] hover:text-[#e2e8f0] hover:bg-[#1a1a1a] transition text-left">
                      <span className="text-[#64748b]">{icon}</span>
                      {label}
                      {soon && <span className="ml-auto text-[9px] text-[#7b8aa0] bg-[#1a1a1a] border border-[#2a2a2a] px-1.5 py-0.5 rounded-full">Soon</span>}
                    </button>
                  ))}
                  <div className="border-t border-[#2a2a2a] mt-1 pt-1">
                    <button onClick={() => { setShowUserMenu(false); setShowReferral(true) }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 text-xs text-[#81e4c4] hover:bg-[#1a1a1a] transition text-left">
                      <span>🎁</span>
                      Refer a Friend — earn 220 credits
                    </button>
                    <button onClick={() => { setShowUserMenu(false); handleLogout() }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 text-xs text-[#7b8aa0] hover:text-[#f87171] hover:bg-[#1a1a1a] transition text-left">
                      <LogOut size={12} />
                      Log out
                    </button>
                  </div>
                </div>
              </>
            )}
            {(() => {
              const plan = (subscription?.subscription_plan || credits?.subscription_plan || "").toLowerCase()
              const allowance = allowanceFor(plan)
              const left = credits?.credits ?? 0
              const pct = allowance ? Math.max(0, Math.min(100, (left / allowance) * 100)) : 0
              return (
                <button onClick={() => setShowUserMenu(v => !v)}
                  className="w-full rounded-xl p-2.5 text-left transition hover:bg-[#161616]"
                  style={{ background: "#111111", border: "1px solid #1f1f1f" }}>
                  <div className="flex items-center gap-2.5">
                    <div className="w-[30px] h-[30px] rounded-full flex items-center justify-center flex-shrink-0 text-[11px] font-medium"
                      style={{ background: "#0d2e22", border: "1px solid #1a5c40", color: "#81e4c4" }}>
                      {userName.slice(0, 2).toUpperCase()}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-[12px] text-white truncate leading-tight">{userName}</p>
                      <p className="text-[11px] text-[#94a3b8] truncate leading-tight mt-0.5">
                        {plan ? `${planLabel(plan) || plan} plan` : "Pay as you go"}
                      </p>
                    </div>
                    <ChevronUp size={12} className={`text-[#7b8aa0] transition-transform flex-shrink-0 ${showUserMenu ? "" : "rotate-180"}`} />
                  </div>
                  <div className="flex justify-between text-[11px] text-[#94a3b8] mt-2.5">
                    <span>{inhouse ? "CVs" : "Credits"}</span>
                    <span className="text-[#81e4c4] tabular-nums">{left} left</span>
                  </div>
                  {allowance > 0 && (
                    <div className="h-1 rounded-full mt-1.5 overflow-hidden" style={{ background: "#202020" }}>
                      <div className="h-full" style={{ width: `${pct}%`, background: "#81e4c4" }} />
                    </div>
                  )}
                </button>
              )
            })()}
          </div>
        </div>
      </aside>

      {/* ── Main ── */}
      <main className="ml-56 flex-1 px-10 py-14">
        <div className="max-w-3xl mx-auto">

          {/* Greeting */}
          <div className="flex items-end justify-between gap-4 mb-5">
            <div>
              {todayStr && <p className="text-[12px] text-[#94a3b8] mb-1">{todayStr}</p>}
              <h1 className="text-[26px] font-medium text-white leading-tight tracking-tight">
                {greeting}, {userName}
              </h1>
            </div>
            <div className="flex items-center gap-2 flex-shrink-0">
              <button onClick={openTopUp}
                className="flex items-center gap-1.5 text-[13px] px-3.5 py-2 rounded-lg transition hover:border-[#3a3a3a] hover:text-white"
                style={{ background: "#161616", color: "#cbd5e1", border: "1px solid #262626" }}>
                <Coins size={14} className="text-[#81e4c4]" /> Top up credits
              </button>
              <button onClick={() => setShowNew(true)}
                className="flex items-center gap-1.5 text-[13px] font-medium px-3.5 py-2 rounded-lg transition hover:opacity-80"
                style={{ background: "#0d2e22", color: "#81e4c4", border: "1px solid #1a5c40" }}>
                <Plus size={14} /> New project
              </button>
            </div>
          </div>

          {/* Summary tiles */}
          {(() => {
            const screened = openProjects.reduce((n, p) => n + (p.grade_counts ? p.grade_counts.A + p.grade_counts.B + p.grade_counts.C : p.candidate_count), 0)
            const strong = openProjects.reduce((n, p) => n + (p.grade_counts?.A ?? 0), 0)
            return (
              <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5 mb-7">
                {[
                  { label: "PROJECTS",   value: openProjects.length,    color: "#ffffff" },
                  { label: "SCREENED",   value: screened,               color: "#ffffff" },
                  { label: "STRONG FIT", value: strong,                 color: "#3dd47a" },
                  { label: "CREDITS",    value: credits?.credits ?? 0,  color: "#81e4c4" },
                ].map(s => (
                  <div key={s.label} className="rounded-xl px-3.5 py-3" style={{ background: "#131313", border: "1px solid #202020" }}>
                    <p className="text-[11px] text-[#94a3b8]" style={{ letterSpacing: "0.06em" }}>{s.label}</p>
                    <p className="text-[24px] font-medium leading-tight mt-0.5 tabular-nums" style={{ color: s.color }}>{s.value}</p>
                  </div>
                ))}
              </div>
            )
          })()}

          {/* Who to call today — always visible */}
          {(() => {
            const buckets: { key: keyof WhoToCallData; label: string; icon: React.ReactNode; color: string; bg: string; border: string }[] = [
              { key: "re_engage",  label: "Re-engage",  icon: <RefreshCw size={9} />,        color: "#f59e0b", bg: "rgba(245,158,11,0.08)",  border: "rgba(245,158,11,0.18)" },
              { key: "follow_up",  label: "Follow up",  icon: <MessageCircle size={9} />,    color: "#81e4c4", bg: "rgba(129,228,196,0.08)", border: "rgba(129,228,196,0.18)" },
              { key: "check_in",   label: "Check in",   icon: <Heart size={9} />,            color: "#94a3b8", bg: "rgba(148,163,184,0.08)", border: "rgba(148,163,184,0.18)" },
            ]
            const allItems: (CallTodayItem & { bucket: keyof WhoToCallData })[] = whoToCall
              ? buckets.flatMap(b => whoToCall[b.key].map(item => ({ ...item, bucket: b.key })))
              : []
            return (
              <div className="mb-6">
                <div className="flex items-center gap-2 mb-2.5">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#81e4c4]">Today</span>
                  {allItems.length > 0 && (
                    <span className="text-[10px] text-[#81e4c4] bg-[#81e4c4]/10 border border-[#81e4c4]/20 px-1.5 py-0.5 rounded-full font-semibold tabular-nums">{allItems.length}</span>
                  )}
                </div>
                {allItems.length === 0 ? (
                  <div className="flex items-center gap-3 bg-[#111111] border border-[#1a1a1a] rounded-xl px-4 py-3.5">
                    <div className="w-7 h-7 rounded-lg bg-[#81e4c4]/8 border border-[#81e4c4]/12 flex items-center justify-center flex-shrink-0">
                      <svg viewBox="0 0 100 100" width="14" height="14" xmlns="http://www.w3.org/2000/svg">
                        <path fill="#81e4c4" opacity="0.4" d="M87.5,46.25H77.085L69.38,23.149c-1.37-4.122-5.226-6.899-9.569-6.899h-9.393h-9.397c-4.34,0-8.2,2.778-9.569,6.899L23.75,46.25H12.5c-4.142,0-7.5,3.358-7.5,7.5c0,4.142,3.358,7.5,7.5,7.5h75c4.142,0,7.5-3.358,7.5-7.5C95,49.608,91.642,46.25,87.5,46.25z"/>
                        <path fill="#81e4c4" opacity="0.4" d="M80,68.75h-3.768C73.831,66.349,70.58,65,67.186,65H57.5c-2.073,0-3.75,1.679-3.75,3.75h-7.5c0-2.071-1.677-3.75-3.75-3.75h-9.697c-3.395,0-6.651,1.35-9.053,3.75H20c-1.037,0-1.875,0.839-1.875,1.875S18.963,72.5,20,72.5h5.572l2.565,5.277c0.264,0.674,0.601,1.315,1.011,1.91c1.692,2.455,4.522,4.063,7.727,4.063c2.472,0,4.724-0.956,6.401-2.525c1.831-1.708,2.974-4.144,2.974-6.85c0-0.929,0-1.508,0-1.875h7.5c0,0.367,0,0.946,0,1.875c0,2.706,1.143,5.142,2.974,6.85c1.677,1.569,3.929,2.525,6.401,2.525c3.211,0,6.046-1.615,7.738-4.08c0.406-0.589,0.74-1.223,1-1.89l2.57-5.281H80c1.036,0,1.875-0.839,1.875-1.875S81.036,68.75,80,68.75z"/>
                      </svg>
                    </div>
                    <p className="text-xs text-[#7b8aa0]">All clear — no follow-ups needed today. El Jefe will flag candidates as they age.</p>
                  </div>
                ) : (
                  <div className="flex gap-2.5 overflow-x-auto pb-1" style={{ scrollbarWidth: "none" }}>
                    {allItems.map(item => {
                      const bucket = buckets.find(b => b.key === item.bucket)!
                      return (
                        <div
                          key={item.candidate_id}
                          onClick={() => router.push(`/project/${item.project_id}`)}
                          className="cursor-pointer flex-shrink-0 w-56 rounded-xl p-3.5 transition hover:brightness-125"
                          style={{ background: "#131313", border: "1px solid #202020" }}
                        >
                          <div className="flex items-center justify-between gap-2 mb-2">
                            <span className="text-[10px] font-semibold uppercase" style={{ color: bucket.color, letterSpacing: "0.06em" }}>
                              {bucket.label}
                            </span>
                            {item.grade && (
                              <span className="text-[10px] font-semibold px-1.5 rounded-full" style={{
                                color: item.grade === "A" ? "#3dd47a" : item.grade === "B" ? "#f59e0b" : "#94a3b8",
                                background: item.grade === "A" ? "rgba(61,212,122,0.10)" : item.grade === "B" ? "rgba(245,158,11,0.10)" : "rgba(148,163,184,0.10)",
                              }}>{item.grade}</span>
                            )}
                          </div>
                          <p className="text-[14px] text-white leading-tight truncate">{item.name}</p>
                          <p className="text-[11px] text-[#94a3b8] truncate mt-0.5">{item.project_title}</p>
                          <p className="text-[12px] text-[#cbd5e1] leading-snug line-clamp-2 mt-2">{item.reason}</p>
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>
            )
          })()}

          {/* AI Chat */}
          <div className="mb-8">
            {/* Message history */}
            {chatMessages.length > 0 && (
              <div className="mb-3 space-y-3 max-h-[420px] overflow-y-auto pr-1" style={{ scrollbarWidth: "thin", scrollbarColor: "#2a2a2a transparent" }}>
                {chatMessages.map((msg, i) => (
                  <div key={i} className={`flex gap-2.5 ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
                    {msg.role === "assistant" && (
                      <div className="w-6 h-6 rounded-full flex-shrink-0 flex items-center justify-center mt-0.5" style={{ background: "rgba(129,228,196,0.12)", border: "1px solid rgba(129,228,196,0.2)" }}>
                        <svg viewBox="0 0 100 100" width="14" height="14" xmlns="http://www.w3.org/2000/svg">
                          <path fill="#81e4c4" d="M87.5,46.25H77.085L69.38,23.149c-1.37-4.122-5.226-6.899-9.569-6.899h-9.393h-9.397c-4.34,0-8.2,2.778-9.569,6.899L23.75,46.25H12.5c-4.142,0-7.5,3.358-7.5,7.5c0,4.142,3.358,7.5,7.5,7.5h75c4.142,0,7.5-3.358,7.5-7.5C95,49.608,91.642,46.25,87.5,46.25z"/>
                          <path fill="#81e4c4" d="M80,68.75h-3.768C73.831,66.349,70.58,65,67.186,65H57.5c-2.073,0-3.75,1.679-3.75,3.75h-7.5c0-2.071-1.677-3.75-3.75-3.75h-9.697c-3.395,0-6.651,1.35-9.053,3.75H20c-1.037,0-1.875,0.839-1.875,1.875S18.963,72.5,20,72.5h5.572l2.565,5.277c0.264,0.674,0.601,1.315,1.011,1.91c1.692,2.455,4.522,4.063,7.727,4.063c2.472,0,4.724-0.956,6.401-2.525c1.831-1.708,2.974-4.144,2.974-6.85c0-0.929,0-1.508,0-1.875h7.5c0,0.367,0,0.946,0,1.875c0,2.706,1.143,5.142,2.974,6.85c1.677,1.569,3.929,2.525,6.401,2.525c3.211,0,6.046-1.615,7.738-4.08c0.406-0.589,0.74-1.223,1-1.89l2.57-5.281H80c1.036,0,1.875-0.839,1.875-1.875S81.036,68.75,80,68.75z"/>
                        </svg>
                      </div>
                    )}
                    <div className={`max-w-[82%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed ${
                      msg.role === "user"
                        ? "bg-[#81e4c4]/10 border border-[#81e4c4]/20 text-[#e2e8f0] rounded-tr-sm"
                        : "bg-[#161616] border border-[#2a2a2a] text-[#cbd5e1] rounded-tl-sm"
                    }`}>
                      <p className="whitespace-pre-wrap">{renderChatText(msg.content)}</p>
                    </div>
                  </div>
                ))}
                {chatLoading && (
                  <div className="flex gap-2.5 justify-start">
                    <div className="w-6 h-6 rounded-full flex-shrink-0 flex items-center justify-center" style={{ background: "rgba(129,228,196,0.12)", border: "1px solid rgba(129,228,196,0.2)" }}>
                      <svg viewBox="0 0 100 100" width="14" height="14" xmlns="http://www.w3.org/2000/svg">
                        <path fill="#81e4c4" d="M87.5,46.25H77.085L69.38,23.149c-1.37-4.122-5.226-6.899-9.569-6.899h-9.393h-9.397c-4.34,0-8.2,2.778-9.569,6.899L23.75,46.25H12.5c-4.142,0-7.5,3.358-7.5,7.5c0,4.142,3.358,7.5,7.5,7.5h75c4.142,0,7.5-3.358,7.5-7.5C95,49.608,91.642,46.25,87.5,46.25z"/>
                        <path fill="#81e4c4" d="M80,68.75h-3.768C73.831,66.349,70.58,65,67.186,65H57.5c-2.073,0-3.75,1.679-3.75,3.75h-7.5c0-2.071-1.677-3.75-3.75-3.75h-9.697c-3.395,0-6.651,1.35-9.053,3.75H20c-1.037,0-1.875,0.839-1.875,1.875S18.963,72.5,20,72.5h5.572l2.565,5.277c0.264,0.674,0.601,1.315,1.011,1.91c1.692,2.455,4.522,4.063,7.727,4.063c2.472,0,4.724-0.956,6.401-2.525c1.831-1.708,2.974-4.144,2.974-6.85c0-0.929,0-1.508,0-1.875h7.5c0,0.367,0,0.946,0,1.875c0,2.706,1.143,5.142,2.974,6.85c1.677,1.569,3.929,2.525,6.401,2.525c3.211,0,6.046-1.615,7.738-4.08c0.406-0.589,0.74-1.223,1-1.89l2.57-5.281H80c1.036,0,1.875-0.839,1.875-1.875S81.036,68.75,80,68.75z"/>
                      </svg>
                    </div>
                    <div className="bg-[#161616] border border-[#2a2a2a] rounded-2xl rounded-tl-sm px-4 py-3 flex items-center gap-1.5">
                      {[0,1,2].map(j => (
                        <span key={j} className="w-1.5 h-1.5 rounded-full bg-[#81e4c4] animate-pulse" style={{ animationDelay: `${j * 0.15}s` }} />
                      ))}
                    </div>
                  </div>
                )}
                {/* Suggestions after last assistant message */}
                {!chatLoading && chatMessages.length > 0 && chatMessages[chatMessages.length - 1].role === "assistant" && (() => {
                  const lastQ = [...chatMessages].reverse().find(m => m.role === "user")?.content || ""
                  return (
                    <div className="flex gap-2 flex-wrap pl-8">
                      {getSuggestions(lastQ).map(s => (
                        <button key={s} onClick={() => { setChatInput(s); inputRef.current?.focus() }}
                          className="text-[11px] text-[#64748b] border border-[#2a2a2a] hover:border-[#81e4c4]/30 hover:text-[#81e4c4] px-2.5 py-1.5 rounded-full transition">
                          {s}
                        </button>
                      ))}
                    </div>
                  )
                })()}
                <div ref={chatEndRef} />
              </div>
            )}

            {/* Ask bar */}
            <div className={`rounded-2xl px-4 py-3 transition-all border ${
              chatLoading ? "border-[#81e4c4]/40" : "border-[#2a2a2a] focus-within:border-[#81e4c4]/60 focus-within:shadow-[0_0_20px_rgba(129,228,196,0.08)]"
            }`} style={{ background: "#131313" }}>
              <form onSubmit={handleChat}>
                <div className="flex items-center gap-3">
                  <Sparkles size={18} className="text-[#81e4c4] flex-shrink-0" />
                  <input
                    ref={inputRef}
                    value={chatInput}
                    onChange={e => setChatInput(e.target.value)}
                    placeholder={chatMessages.length === 0 ? "Ask El Jefe about your candidates…" : "Reply…"}
                    className="flex-1 bg-transparent text-white text-[14px] placeholder:text-[#7b8aa0] focus:outline-none"
                    disabled={chatLoading}
                  />
                  <button type="submit" disabled={!chatInput.trim() || chatLoading} aria-label="Send"
                    className="flex-shrink-0 w-[30px] h-[30px] rounded-lg bg-[#81e4c4] flex items-center justify-center transition hover:bg-[#6dd4b4] disabled:opacity-30 disabled:cursor-default">
                    <ArrowUp size={16} className="text-black" />
                  </button>
                </div>
              </form>
              {chatMessages.length === 0 && (
                <div className="flex items-center gap-1.5 mt-3 flex-wrap">
                  {["Who are my top candidates?", "Any gaps I should address?", "Best fintech fits?"].map(q => (
                    <button key={q} onClick={() => { setChatInput(q); inputRef.current?.focus() }}
                      className="text-[12px] text-[#94a3b8] border border-[#262626] hover:border-[#3a3a3a] hover:text-white px-3 py-1 rounded-full transition">
                      {q}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* New project form */}
          {showNew && (
            <form onSubmit={handleCreate} className="mb-8 rounded-2xl p-6 space-y-6" style={{ background: "#161616", border: "1px solid #2a2a2a" }}>
              <div className="flex items-center justify-between">
                <h3 className="text-[16px] font-medium text-white">New project</h3>
                <button type="button" onClick={resetNewProjectForm} aria-label="Close" className="text-[#7b8aa0] hover:text-white text-base leading-none">✕</button>
              </div>

              {/* THE ROLE */}
              <div className="space-y-3">
                <p className={SECTION}>The role</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="np-title" className={LABEL}>Role title</label>
                    <input id="np-title" placeholder="e.g. Senior Product Manager" value={newTitle} onChange={e => setNewTitle(e.target.value)} className={FIELD} required />
                  </div>
                  <div>
                    <label htmlFor="np-company" className={LABEL}>{inhouse ? "Company" : "Hiring company"} <span className="text-[#7b8aa0]">(optional)</span></label>
                    <input id="np-company" placeholder="e.g. Northbridge Capital" value={newCompany} onChange={e => setNewCompany(e.target.value)} className={FIELD} />
                    {newCompany && !inhouse && (
                      <label className="flex items-center gap-2 mt-2 cursor-pointer select-none">
                        <div onClick={() => setDiscloseCo(v => !v)}
                          className={`w-7 h-4 rounded-full transition-colors flex-shrink-0 ${discloseCo ? "bg-[#81e4c4]" : "bg-[#2a2a2a] border border-[#3a3a3a]"}`}>
                          <div className={`w-3 h-3 rounded-full bg-white m-0.5 transition-transform ${discloseCo ? "translate-x-3" : "translate-x-0"}`} />
                        </div>
                        <span className="text-[11px] text-[#94a3b8]">
                          {discloseCo ? "Disclosing company in outreach" : "Agency mode: company name hidden in drafts"}
                        </span>
                      </label>
                    )}
                  </div>
                </div>

                <div className="relative">
                  <label htmlFor="np-jd" className={LABEL}>Job description</label>
                  <textarea id="np-jd" placeholder="Paste the job description here…" value={newJD} onChange={e => setNewJD(e.target.value)}
                    rows={5} className={`${FIELD} resize-none`} required />
                  {suggesting && (
                    <span className="absolute bottom-3 right-3 text-[11px] text-[#81e4c4] animate-pulse">✦ El Jefe is reading…</span>
                  )}
                </div>

                {/* Screening Criteria */}
                <div className="rounded-xl overflow-hidden" style={{ border: "1px solid rgba(129,228,196,0.18)", background: "rgba(129,228,196,0.03)" }}>
                  <div className="flex items-center justify-between px-3.5 pt-2.5 pb-1">
                    <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#81e4c4]">Scoring notes</span>
                    <span className="text-[11px] text-[#7b8aa0]">Improves scoring accuracy</span>
                  </div>
                  <textarea
                    placeholder="What should El Jefe know that the JD doesn't say? Must-haves, deal-breakers, culture fit. The more specific, the sharper the scoring."
                    value={newCalib} onChange={e => setNewCalib(e.target.value)}
                    rows={3}
                    className="w-full bg-transparent px-3.5 pb-3 pt-1 text-[13px] text-[#cbd5e1] placeholder:text-[#7b8aa0] focus:outline-none resize-none"
                    style={{ caretColor: "#81e4c4" }}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label htmlFor="np-cat" className={LABEL}>Category</label>
                    <SelectBox value={newCategory} onChange={setNewCategory}>
                      <option value="">Select…</option>
                      {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
                    </SelectBox>
                  </div>
                  <div className="relative">
                    <label htmlFor="np-loc" className={LABEL}>Location</label>
                    <input id="np-loc" placeholder="e.g. Hong Kong" value={newLocation}
                      onChange={e => handleLocationInput(e.target.value)}
                      onBlur={() => setTimeout(() => setShowLocSugg(false), 150)}
                      onFocus={() => newLocation && setShowLocSugg(locationSuggestions.length > 0)}
                      className={FIELD} />
                    {showLocSugg && (
                      <div className="absolute top-full left-0 right-0 mt-1 bg-[#1a1a1a] border border-[#2a2a2a] rounded-[10px] overflow-hidden z-50 shadow-xl">
                        {locationSuggestions.map(city => (
                          <button key={city} type="button"
                            onMouseDown={() => { setNewLocation(city); setShowLocSugg(false) }}
                            className="w-full text-left px-3.5 py-2 text-[13px] text-[#94a3b8] hover:bg-[#222] hover:text-white transition">
                            {city}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                  <div>
                    <label htmlFor="np-ind" className={LABEL}>Industry</label>
                    <input id="np-ind" placeholder="e.g. Banking" value={newIndustry} onChange={e => setNewIndustry(e.target.value)} className={FIELD} />
                  </div>
                </div>
              </div>

              {/* PAY */}
              <div>
                <p className={SECTION}>Pay</p>
                <div className="rounded-xl p-4 space-y-4" style={{ background: "#131313", border: "1px solid #202020" }}>
                  <div className="grid grid-cols-1 sm:grid-cols-[120px_1fr] gap-3">
                    <div>
                      <label className={LABEL}>Currency</label>
                      <SelectBox value={newCurrency} onChange={v => { payTouched.current = true; setNewCurrency(v) }}>
                        {CURRENCIES.map(c => <option key={c} value={c}>{c}</option>)}
                      </SelectBox>
                    </div>
                    <div>
                      <label className={LABEL}>Paid</label>
                      <div className="flex bg-[#0a0a0a] border border-[#2a2a2a] rounded-[10px] p-[3px] gap-[3px]">
                        {PERIODS.map(p => (
                          <button key={p.id} type="button" onClick={() => { payTouched.current = true; setSalaryPeriod(p.id) }}
                            className={`flex-1 text-[12px] py-1.5 rounded-lg border transition ${
                              salaryPeriod === p.id ? "text-[#81e4c4] bg-[#0d2e22] border-[#1a5c40]" : "text-[#94a3b8] border-transparent hover:text-white"}`}>
                            {p.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className={LABEL}>Salary range</label>
                    <div className={`flex items-center gap-2 ${salaryNegotiable ? "opacity-40" : ""}`}>
                      <div className="flex-1 relative">
                        <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[12px] text-[#7b8aa0] pointer-events-none">{newCurrency}</span>
                        <input inputMode="numeric" aria-label="Minimum salary" placeholder="Min" disabled={salaryNegotiable}
                          value={withCommas(salaryMin)} onChange={e => { payTouched.current = true; setSalaryMin(digitsOnly(e.target.value)) }}
                          className={`${FIELD} pl-[3.4rem]`} />
                      </div>
                      <span className="text-[12px] text-[#7b8aa0]">to</span>
                      <div className="flex-1 relative">
                        <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[12px] text-[#7b8aa0] pointer-events-none">{newCurrency}</span>
                        <input inputMode="numeric" aria-label="Maximum salary" placeholder="Max" disabled={salaryNegotiable}
                          value={withCommas(salaryMax)} onChange={e => { payTouched.current = true; setSalaryMax(digitsOnly(e.target.value)) }}
                          className={`${FIELD} pl-[3.4rem]`} />
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 flex-wrap mt-2.5">
                      <span className="text-[12px] text-[#7b8aa0] mr-0.5">Quick pick</span>
                      {quickBands(newCurrency, salaryPeriod).map(b => (
                        <Chip key={b.label} active={!salaryNegotiable && (b.min === null ? !salaryMin : String(b.min) === salaryMin) && (b.max === null ? !salaryMax : String(b.max) === salaryMax)}
                          onClick={() => { payTouched.current = true; setSalaryNegotiable(false); setSalaryMin(b.min === null ? "" : String(b.min)); setSalaryMax(b.max === null ? "" : String(b.max)) }}>
                          {b.label}
                        </Chip>
                      ))}
                      <Chip active={salaryNegotiable} onClick={() => { payTouched.current = true; setSalaryNegotiable(v => !v); setSalaryMin(""); setSalaryMax("") }}>Negotiable</Chip>
                    </div>
                  </div>

                  <div>
                    <label className={LABEL}>Also includes</label>
                    <div className="flex gap-1.5 flex-wrap">
                      {EXTRAS.map(x => (
                        <Chip key={x} round active={salaryExtras.includes(x)}
                          onClick={() => setSalaryExtras(prev => prev.includes(x) ? prev.filter(v => v !== x) : [...prev, x])}>
                          {x}
                        </Chip>
                      ))}
                    </div>
                    {salaryExtras.length > 0 && (
                      <input aria-label="Bonus or extras detail" placeholder="Detail, e.g. 2 to 3 months guaranteed"
                        value={extrasNote} onChange={e => setExtrasNote(e.target.value)} className={`${FIELD} mt-2.5`} />
                    )}
                  </div>
                </div>
              </div>

              {/* ROLE DETAILS */}
              <div>
                <p className={SECTION}>Role details</p>
                <div className="rounded-xl p-4 space-y-4" style={{ background: "#131313", border: "1px solid #202020" }}>
                  <div>
                    <label className={LABEL}>Employment type</label>
                    <div className="flex gap-1.5 flex-wrap">
                      {EMPLOYMENT_TYPES.map(x => <Chip key={x} active={employmentType === x} onClick={() => setEmploymentType(v => v === x ? "" : x)}>{x}</Chip>)}
                    </div>
                  </div>
                  <div>
                    <label className={LABEL}>Work setup</label>
                    <div className="flex gap-1.5 flex-wrap">
                      {WORK_ARRANGEMENTS.map(x => <Chip key={x} active={workArrangement === x} onClick={() => setWorkArrangement(v => v === x ? "" : x)}>{x}</Chip>)}
                    </div>
                  </div>
                  <div className="sm:max-w-xs">
                    <label className={LABEL}>Seniority</label>
                    <SelectBox value={seniority} onChange={setSeniority}>
                      <option value="">Select…</option>
                      {SENIORITIES.map(s => <option key={s} value={s}>{s}</option>)}
                    </SelectBox>
                  </div>
                </div>
              </div>

              {(newCategory || newLocation || newIndustry || salaryMin || salaryMax || employmentType || workArrangement || seniority) && !suggesting && (
                <p className="text-[12px] text-[#81e4c4]">✦ Some fields were suggested by El Jefe from the job description. Edit freely.</p>
              )}

              <div className="flex gap-3">
                <button type="submit" disabled={creating}
                  className="bg-[#81e4c4] hover:bg-[#6dd4b4] text-black text-[13px] font-medium px-5 py-2.5 rounded-[10px] transition disabled:opacity-50">
                  {creating ? "Creating…" : "Create project"}
                </button>
                <button type="button" onClick={resetNewProjectForm}
                  className="text-[#94a3b8] hover:text-white text-[13px] px-3 py-2 transition">Cancel</button>
              </div>
            </form>
          )}


          {/* Credit packs */}
          {credits && (showTopUp || credits.credits < 20) && (
            <div id="top-up" className="mb-8 rounded-2xl p-6" style={{ background: "#131313", border: "1px solid #202020" }}>
              <div className="flex items-center justify-between gap-3 mb-1">
                <div className="flex items-center gap-3">
                  <div className="w-[34px] h-[34px] rounded-[9px] flex items-center justify-center flex-shrink-0" style={{ background: "#0d2e22", border: "1px solid #1a5c40" }}>
                    <Coins size={17} className="text-[#81e4c4]" />
                  </div>
                  <span className="text-[15px] font-medium text-white">Top up credits</span>
                </div>
                {showTopUp && credits.credits >= 20 && (
                  <button onClick={() => setShowTopUp(false)} aria-label="Close" className="text-[#7b8aa0] hover:text-white text-base leading-none">✕</button>
                )}
              </div>
              <p className="text-[13px] text-[#94a3b8] mb-5 ml-[46px]">Screen more candidates. Credits never expire.</p>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-5">
                {([
                  { pack: "starter" as const, credits: 100, price: 29, rate: "29¢ a credit" },
                  { pack: "pro"     as const, credits: 300, price: 69, rate: "23¢ a credit", badge: "Best value" },
                  { pack: "power"   as const, credits: 600, price: 119, rate: "20¢ a credit" },
                ]).map(({ pack, credits: cr, price, rate, badge }) => (
                  <button key={pack}
                    onClick={async () => { const { url } = await buyCredits(pack); window.location.href = url }}
                    className="relative rounded-xl p-4 text-left transition hover:border-[#1a5c40]"
                    style={{ background: "#161616", border: `1px solid ${badge ? "#1a5c40" : "#262626"}` }}>
                    {badge && (
                      <span className="absolute -top-2.5 left-3 text-[10px] font-semibold uppercase tracking-[0.06em] text-[#81e4c4] px-2 py-px rounded-full" style={{ background: "#0d2e22", border: "1px solid #1a5c40" }}>
                        {badge}
                      </span>
                    )}
                    <div className="text-[18px] font-medium text-white leading-tight">{cr} <span className="text-[12px] font-normal text-[#94a3b8]">credits</span></div>
                    <div className="text-[14px] text-[#81e4c4] mt-0.5">${price}</div>
                    <div className="text-[11px] text-[#94a3b8] mt-1">{rate}</div>
                  </button>
                ))}
              </div>

              <div className="pt-4" style={{ borderTop: "1px solid #202020" }}>
                <p className="text-[12px] text-[#94a3b8] mb-2">Or enter a custom amount <span className="text-[#7b8aa0]">(minimum 30 credits, 30¢ a credit)</span></p>
                <div className="flex items-center gap-2">
                  <div className="flex items-center gap-2 flex-1 bg-[#0a0a0a] border border-[#2a2a2a] focus-within:border-[#81e4c4] rounded-[10px] px-3.5 py-2.5 transition">
                    <input
                      type="number" min={30} step={10}
                      placeholder="e.g. 150"
                      aria-label="Custom number of credits"
                      value={customCredits}
                      onChange={e => setCustomCredits(e.target.value)}
                      className="flex-1 bg-transparent text-[#e2e8f0] text-[13px] placeholder:text-[#7b8aa0] focus:outline-none w-0 min-w-0"
                    />
                    {customCredits && Number(customCredits) >= 30 && (
                      <span className="text-[12px] text-[#94a3b8] whitespace-nowrap tabular-nums">
                        = ${(Number(customCredits) * 0.30).toFixed(2)}
                      </span>
                    )}
                  </div>
                  <button
                    disabled={!customCredits || Number(customCredits) < 30 || customBuying}
                    onClick={async () => {
                      setCustomBuying(true)
                      try { const { url } = await buyCredits({ custom: Number(customCredits) }); window.location.href = url }
                      finally { setCustomBuying(false) }
                    }}
                    className="bg-[#81e4c4] hover:bg-[#6dd4b4] disabled:opacity-30 disabled:cursor-default text-black text-[13px] font-medium px-5 py-2.5 rounded-[10px] transition whitespace-nowrap">
                    {customBuying ? "…" : "Buy"}
                  </button>
                </div>
              </div>
            </div>
          )}


          {/* Projects grid */}
          {(() => {
            const list = projectFilter === "closed" ? closedProjects : openProjects
            return (
              <div>
                <div className="flex items-center justify-between mb-3 gap-3">
                  <h2 className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#81e4c4]">Projects</h2>
                  <div className="flex items-center gap-2">
                    {([["open", "Open", openProjects.length], ["closed", "Closed", closedProjects.length]] as const).map(([id, label, n]) => (
                      <button key={id} onClick={() => setProjectFilter(id)}
                        className={`text-[12px] rounded-full px-3 py-0.5 border transition ${
                          projectFilter === id ? "text-[#81e4c4] bg-[#0d2e22] border-[#1a5c40]" : "text-[#94a3b8] bg-[#1a1a1a] border-[#262626] hover:text-white"}`}>
                        {label} <span className="tabular-nums opacity-80">{n}</span>
                      </button>
                    ))}
                    <button onClick={() => setShowNew(true)}
                      className="text-xs text-[#81e4c4] hover:opacity-80 transition flex items-center gap-1 ml-1">
                      <Plus size={11} /> New
                    </button>
                  </div>
                </div>

                {list.length === 0 ? (
                  <div className="text-center py-16 text-[#7b8aa0]">
                    <FolderOpen size={32} className="mx-auto mb-3 opacity-30" />
                    <p className="text-sm text-[#7b8aa0]">
                      {projectFilter === "closed" ? "No closed projects yet. Close a project from its page when the job is filled." : "No open projects. Create one to start screening."}
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-3">
                    {list.map(p => {
                      const gc = p.grade_counts
                      const total = gc ? gc.A + gc.B + gc.C : 0
                      const real = gc ? total : p.candidate_count
                      const closed = isClosed(p)
                      const o = outcomeOf(p)
                      return (
                        <div key={p.id}
                          onClick={() => router.push(`/project/${p.id}`)}
                          className={`cursor-pointer rounded-xl px-4 py-3.5 transition group hover:border-[#2f2f2f] ${closed ? "opacity-85" : ""}`}
                          style={{ background: "#131313", border: "1px solid #202020" }}>
                          <div className="flex items-start justify-between gap-2">
                            <span className="text-[14px] text-white group-hover:text-[#81e4c4] transition leading-snug line-clamp-2">{p.title}</span>
                            {closed ? (
                              <span className="text-[10px] font-semibold px-2 py-px rounded-full flex-shrink-0 whitespace-nowrap"
                                style={{ color: o.color, background: o.bg, border: `1px solid ${o.border}`, letterSpacing: "0.06em" }}>{o.tag}</span>
                            ) : (
                              <ArrowRight size={15} className="text-[#7b8aa0] group-hover:text-[#81e4c4] transition flex-shrink-0 mt-0.5" />
                            )}
                          </div>
                          <p className="text-[12px] text-[#94a3b8] mt-1">
                            {closed
                              ? `Closed ${p.closed_at ? new Date(p.closed_at).toLocaleDateString("en-GB", { day: "numeric", month: "short" }) : ""}${p.closed_candidate_name ? ` · placed ${p.closed_candidate_name}` : ""}`
                              : `${real} ${real === 1 ? "candidate" : "candidates"} · ${new Date(p.created_at).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}`}
                          </p>
                          {gc && total > 0 ? (
                            <>
                              <div className="flex gap-0.5 h-[5px] rounded-full overflow-hidden mt-3">
                                {gc.A > 0 && <div style={{ flex: gc.A, background: "#3dd47a" }} />}
                                {gc.B > 0 && <div style={{ flex: gc.B, background: "#f59e0b" }} />}
                                {gc.C > 0 && <div style={{ flex: gc.C, background: "#475569" }} />}
                              </div>
                              <div className="flex gap-3 text-[12px] mt-2">
                                {gc.A > 0 && <span style={{ color: "#3dd47a" }}>{gc.A} strong</span>}
                                {gc.B > 0 && <span style={{ color: "#f59e0b" }}>{gc.B} consider</span>}
                                {gc.C > 0 && <span style={{ color: "#94a3b8" }}>{gc.C} pass</span>}
                              </div>
                            </>
                          ) : (
                            <p className="text-[12px] text-[#7b8aa0] mt-3">No candidates yet</p>
                          )}
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>
            )
          })()}


        </div>
      </main>

      {/* ── Notification drawer ── */}
      {showNotifDrawer && (
        <>
          <div className="fixed inset-0 z-30" onClick={() => setShowNotifDrawer(false)} />
          <div className="fixed top-0 left-56 h-full w-80 z-40 bg-[#111111] border-r border-[#1f1f1f] flex flex-col shadow-2xl">
            <div className="flex items-center justify-between px-5 py-4 border-b border-[#1f1f1f]">
              <div className="flex items-center gap-2">
                <Bell size={14} className="text-[#81e4c4]" />
                <span className="text-[14px] font-medium text-white">Notifications</span>
              </div>
              <button onClick={() => setShowNotifDrawer(false)} aria-label="Close" className="text-[#7b8aa0] hover:text-white text-base leading-none">✕</button>
            </div>
            <div className="flex-1 overflow-y-auto">
              {notifications.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full gap-3 text-[#7b8aa0] px-6 text-center">
                  <Bell size={28} className="opacity-20" />
                  <p className="text-[13px]">No notifications yet. Hiring manager decisions will appear here.</p>
                </div>
              ) : (
                <div className="divide-y divide-[#1f1f1f]">
                  {notifications.map(n => {
                    const timeAgo = (() => {
                      const mins = Math.floor((Date.now() - new Date(n.created_at).getTime()) / 60000)
                      if (mins < 60) return `${mins}m ago`
                      const hrs = Math.floor(mins / 60)
                      if (hrs < 24) return `${hrs}h ago`
                      return `${Math.floor(hrs / 24)}d ago`
                    })()
                    const isMarketMap = n.type === "market_map_complete"
                    const typeColor = isMarketMap ? "#81e4c4"
                      : n.type === "hm_interested" ? "#3dd47a"
                      : n.type === "hm_rejected" ? "#ef4444"
                      : "#f59e0b"
                    return (
                      <div key={n.id}
                        onClick={() => {
                          if (isMarketMap && n.candidate_id) {
                            setShowNotifDrawer(false)
                            router.push(`/candidate/${n.candidate_id}?tab=market`)
                          } else if (n.project_id) {
                            setShowNotifDrawer(false)
                            router.push(`/project/${n.project_id}`)
                          }
                        }}
                        className={`px-5 py-4 cursor-pointer hover:bg-[#161616] transition ${!n.is_read ? "bg-[#131313]" : ""}`}>
                        <div className="flex items-start gap-3">
                          <div className="w-1.5 h-1.5 rounded-full mt-1.5 flex-shrink-0" style={{ background: n.is_read ? "transparent" : typeColor }} />
                          <div className="flex-1 min-w-0">
                            <p className="text-[13px] text-white leading-snug">{n.title}</p>
                            {n.body && <p className="text-[12px] text-[#94a3b8] mt-0.5 truncate">{n.body}</p>}
                            <div className="flex items-center justify-between mt-1">
                              <p className="text-[11px] text-[#7b8aa0]">{timeAgo}</p>
                              <div className="flex items-center gap-2">
                                {isMarketMap && (
                                  <span className="text-[11px] text-[#81e4c4]">View results →</span>
                                )}
                                {n.type === "hm_interested" && n.candidate_id && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(n.candidate_id) && (
                                  <button
                                    onClick={e => { e.stopPropagation(); setShowNotifDrawer(false); router.push(`/candidate/${n.candidate_id}`) }}
                                    className="flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-lg transition-colors hover:opacity-80"
                                    style={{ background: "#0d2e22", color: "#81e4c4", border: "1px solid #1a5c40" }}>
                                    <MapIcon size={11} /> Market map
                                  </button>
                                )}
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          </div>
        </>
      )}

      {/* ── Plans upsell banner (contextual, dismissable) ── */}
      {!plansBannerDismissed && !subscription?.subscription_plan && credits && credits.credits < 150 && (
        <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-40 w-full max-w-lg px-4">
          <div className="rounded-2xl px-5 py-4 shadow-2xl flex items-center gap-4"
               style={{ background: "#131313", border: "1px solid #1a5c40", backdropFilter: "blur(12px)" }}>
            <div className="w-[34px] h-[34px] rounded-[9px] flex items-center justify-center flex-shrink-0" style={{ background: "#0d2e22", border: "1px solid #1a5c40" }}>
              <Gem size={16} className="text-[#81e4c4]" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-[13px] text-white leading-snug">
                {credits.credits < 50
                  ? "Running low. A plan works out cheaper."
                  : "You're screening a lot. A plan could save you money."}
              </p>
              <p className="text-[11px] text-[#94a3b8] mt-0.5">From ${plansFor(accountType)[0].price} a month · {plansFor(accountType)[0].credits.toLocaleString()} {unit} · cancel anytime</p>
            </div>
            <button onClick={() => setShowPlansModal(true)}
              className="flex-shrink-0 bg-[#81e4c4] text-black text-[12px] font-medium px-3.5 py-2 rounded-lg hover:bg-[#6dd4b4] transition whitespace-nowrap">
              View plans
            </button>
            <button onClick={() => { setPlansBannerDismissed(true); localStorage.setItem("plansBannerDismissed", String(Date.now())) }}
              aria-label="Dismiss" className="text-[#7b8aa0] hover:text-white text-base leading-none flex-shrink-0">✕</button>
          </div>
        </div>
      )}

      {/* ── Plans modal ── */}
      {showPlansModal && (() => {
        const plans = plansFor(accountType)
        const chosen = plans.some(p => p.id === selectedPlan) ? selectedPlan : (plans.find(p => p.badge) ?? plans[0]).id
        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={() => { setShowPlansModal(false); setSubscribeError("") }} />
            <div className="relative rounded-2xl p-6 w-full max-w-md shadow-2xl" style={{ background: "#161616", border: "1px solid #2a2a2a" }}>
              <div className="flex items-center justify-between mb-1">
                <span className="text-[16px] font-medium text-white">Choose a plan</span>
                <button onClick={() => { setShowPlansModal(false); setSubscribeError("") }} aria-label="Close" className="text-[#7b8aa0] hover:text-white text-base leading-none">✕</button>
              </div>
              <p className="text-[12px] text-[#94a3b8] mb-4">
                {inhouse ? "Your CV allowance refreshes every month. Cancel anytime." : "Credits refresh every month. Cancel anytime."}
              </p>
              <div className="space-y-2">
                {plans.map(({ id, label, price, credits: cr, line, badge }) => {
                  const on = chosen === id
                  return (
                    <button key={id} type="button" onClick={() => { setSelectedPlan(id); setSubscribeError("") }}
                      className="w-full flex items-center gap-3 rounded-xl px-4 py-3 text-left transition"
                      style={{ background: "#131313", border: `1px solid ${on ? "#1a5c40" : "#202020"}` }}>
                      <span className="w-4 h-4 rounded-full flex-shrink-0 flex items-center justify-center"
                        style={{ border: `1px solid ${on ? "#81e4c4" : "#3a3a3a"}`, background: on ? "#0d2e22" : "transparent" }}>
                        {on && <span className="w-2 h-2 rounded-full bg-[#81e4c4]" />}
                      </span>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-[14px] text-white">{label}</span>
                          {badge && <span className="text-[10px] uppercase tracking-[0.06em] text-[#81e4c4] rounded-full px-2 py-px" style={{ background: "#0d2e22", border: "1px solid #1a5c40" }}>{badge}</span>}
                        </div>
                        <p className="text-[12px] text-[#94a3b8]">{cr.toLocaleString()} {unit} a month</p>
                        <p className="text-[11px] text-[#7b8aa0] mt-0.5">{line}</p>
                      </div>
                      <div className="text-[16px] font-medium text-white flex-shrink-0">${price}<span className="text-[11px] font-normal text-[#94a3b8]">/mo</span></div>
                    </button>
                  )
                })}
                {inhouse && (
                  <a href={TEAM_PLAN_MAILTO}
                    className="w-full flex items-center gap-3 rounded-xl px-4 py-3 transition hover:border-[#2f2f2f]"
                    style={{ background: "#131313", border: "1px solid #202020" }}>
                    <div className="flex-1 min-w-0">
                      <span className="text-[14px] text-white">Team</span>
                      <p className="text-[11px] text-[#7b8aa0] mt-0.5">Several people on one account, shared projects and a single invoice.</p>
                    </div>
                    <span className="text-[12px] text-[#81e4c4] flex-shrink-0">Talk to us</span>
                  </a>
                )}
              </div>
              {subscribeError && <p className="text-[12px] text-[#f87171] mt-3">{subscribeError}</p>}
              <button
                disabled={subscribing !== null}
                onClick={async () => {
                  setSubscribeError("")
                  setSubscribing(chosen)
                  try { const { url } = await createSubscription(chosen); window.location.href = url }
                  catch (e: unknown) { setSubscribeError(e instanceof Error ? e.message : "Checkout failed. Please try again.") }
                  finally { setSubscribing(null) }
                }}
                className="w-full mt-4 bg-[#81e4c4] hover:bg-[#6dd4b4] disabled:opacity-50 text-black text-[13px] font-medium py-2.5 rounded-[10px] transition">
                {subscribing ? "Redirecting…" : `Continue with ${planLabel(chosen)}`}
              </button>
              <p className="text-center text-[12px] text-[#94a3b8] mt-3">
                Need credits once?{" "}
                <button type="button" onClick={() => { setShowPlansModal(false); openTopUp() }}
                  className="text-[#81e4c4] hover:opacity-80">Top up instead</button>
              </p>
            </div>
          </div>
        )
      })()}

      {/* ── Referral modal ── */}
      {showReferral && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setShowReferral(false)} />
          <div className="relative rounded-2xl p-6 w-full max-w-sm shadow-2xl" style={{ background: "#161616", border: "1px solid #2a2a2a" }}>
            <div className="flex items-start justify-between mb-4">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#81e4c4] mb-1">Refer a friend</p>
                <h3 className="text-[18px] font-medium text-white leading-snug">Earn up to 220 credits free</h3>
              </div>
              <button onClick={() => setShowReferral(false)} aria-label="Close"
                className="text-[#7b8aa0] hover:text-white text-base leading-none ml-4 mt-0.5 flex-shrink-0">✕</button>
            </div>
            <div className="space-y-2 mb-5">
              {[
                { icon: <PartyPopper size={16} />, title: "+20 credits on signup", sub: "When your friend creates an account" },
                { icon: <CreditCard size={16} />,  title: "+50 credits on first purchase", sub: "When they top up credits" },
                { icon: <Star size={16} />,        title: "+150 credits on subscription", sub: "When they start a monthly plan" },
              ].map(r => (
                <div key={r.title} className="flex items-center gap-3 rounded-xl px-3.5 py-3" style={{ background: "#131313", border: "1px solid #202020" }}>
                  <div className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 text-[#81e4c4]" style={{ background: "#0d2e22", border: "1px solid #1a5c40" }}>{r.icon}</div>
                  <div>
                    <p className="text-[13px] text-white">{r.title}</p>
                    <p className="text-[11px] text-[#94a3b8]">{r.sub}</p>
                  </div>
                </div>
              ))}
            </div>
            <p className="text-[12px] text-[#94a3b8] mb-1.5">Your referral link</p>
            <div className="flex items-center gap-2 bg-[#0a0a0a] border border-[#2a2a2a] rounded-[10px] px-3.5 py-2.5 mb-4">
              <code className="flex-1 text-[12px] text-[#cbd5e1] truncate">
                {typeof window !== "undefined" ? `${window.location.origin}/signup?ref=${credits?.referral_code}` : `app.eljefe.tech/signup?ref=${credits?.referral_code}`}
              </code>
            </div>
            <button onClick={copyReferral}
              className={`w-full py-2.5 rounded-[10px] text-[13px] font-medium transition flex items-center justify-center gap-1.5 ${
                referralCopied
                  ? "bg-[#0d2e22] text-[#81e4c4] border border-[#1a5c40]"
                  : "bg-[#81e4c4] text-black hover:bg-[#6dd4b4]"
              }`}>
              {referralCopied ? <><Check size={14} /> Copied</> : "Copy link"}
            </button>
          </div>
        </div>
      )}

    </div>
  )
}
