"use client"
import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { supabase } from "@/lib/supabase"
import { getProjects, getCredits, getSubscription, getTemplates, saveTemplate, uploadCVTemplate, uploadBrandingImage, getPreferences, savePreferences } from "@/lib/api"
import {
  Home, FolderOpen, LogOut, Settings, ChevronUp,
  User, CreditCard, FileText, Mail, MessageSquare, FileCheck, Briefcase, Check, Save, Upload, X, Globe, Image
} from "lucide-react"

const LANGUAGES = ["English","Spanish","French","German","Portuguese","Dutch","Italian","Mandarin","Japanese","Korean","Arabic"]

const CURRENCIES = [
  { code: "USD", label: "USD — US Dollar", symbol: "$" },
  { code: "AUD", label: "AUD — Australian Dollar", symbol: "A$" },
  { code: "GBP", label: "GBP — British Pound", symbol: "£" },
  { code: "EUR", label: "EUR — Euro", symbol: "€" },
  { code: "SGD", label: "SGD — Singapore Dollar", symbol: "S$" },
  { code: "HKD", label: "HKD — Hong Kong Dollar", symbol: "HK$" },
  { code: "NZD", label: "NZD — New Zealand Dollar", symbol: "NZ$" },
  { code: "CAD", label: "CAD — Canadian Dollar", symbol: "C$" },
  { code: "JPY", label: "JPY — Japanese Yen", symbol: "¥" },
  { code: "AED", label: "AED — UAE Dirham", symbol: "AED" },
  { code: "INR", label: "INR — Indian Rupee", symbol: "₹" },
]

function detectCurrencyFromTimezone(): string {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone
    if (tz.startsWith("Australia/")) return "AUD"
    if (tz.startsWith("Pacific/Auckland") || tz.startsWith("Pacific/Chatham")) return "NZD"
    if (tz === "Europe/London" || tz === "Europe/Belfast") return "GBP"
    if (tz.startsWith("Europe/")) return "EUR"
    if (tz.startsWith("Asia/Singapore")) return "SGD"
    if (tz.startsWith("Asia/Hong_Kong")) return "HKD"
    if (tz.startsWith("Asia/Tokyo")) return "JPY"
    if (tz.startsWith("Asia/Dubai") || tz.startsWith("Asia/Muscat")) return "AED"
    if (tz.startsWith("Asia/Kolkata") || tz.startsWith("Asia/Calcutta")) return "INR"
    if (["America/Toronto","America/Vancouver","America/Montreal","America/Winnipeg","America/Halifax","America/Edmonton"].some(z => tz.startsWith(z))) return "CAD"
    return "USD"
  } catch { return "USD" }
}

interface Project { id: string; title: string }
interface Credits { credits: number; referral_code: string; subscription_plan?: string | null; subscription_status?: string | null }

const TEMPLATE_DEFS = [
  {
    type: "email_outreach",
    label: "Candidate Email Outreach",
    icon: <Mail size={16} />,
    description: "Paste your typical candidate outreach email. El Jefe will match your tone, structure, and style when drafting emails.",
    placeholder: `Hi [Name],

I came across your profile and was impressed by your background in [X]. I'm currently working on an exciting opportunity with [Company] that could be a great fit.

The role is [Title] and involves [brief description]. Given your experience with [specific skill], I think you'd be a strong candidate.

Would you be open to a quick call this week?

Best,
[Your name]`,
  },
  {
    type: "client_sellin_email",
    label: "Client Sell-in Email",
    icon: <Briefcase size={16} />,
    description: "Paste your typical client pitch email. El Jefe will follow your format when presenting candidates to clients.",
    placeholder: `Hi [Client name],

As discussed, I wanted to share a shortlist of candidates for the [Role] position.

I've attached their CVs for your review. Here's a quick summary:

1. [Candidate A] — [2-line pitch]
2. [Candidate B] — [2-line pitch]

Happy to arrange interviews at your earliest convenience.

Best,
[Your name]`,
  },
  {
    type: "inmail",
    label: "LinkedIn InMail",
    icon: <MessageSquare size={16} />,
    description: "Paste your typical InMail message. El Jefe will follow this style when generating InMails from the extension.",
    placeholder: `Hi [Name],

Your background in [X] caught my eye — I'm working on a [seniority] [function] search for a [industry] business that I think could be a great fit.

[One compelling detail about the role or company.]

Worth a quick chat?

[Your name]`,
  },
]

const CV_TEMPLATE_DEFS = [
  {
    type: "formatted_cv",
    label: "Formatted CV Layout",
    icon: <FileText size={16} />,
    description: "Upload a sample formatted CV (.docx or .pdf). El Jefe will extract your layout and style to reformat candidate CVs consistently.",
  },
  {
    type: "sellin_cv",
    label: "Sell-in CV Style",
    icon: <FileCheck size={16} />,
    description: "Upload a sample sell-in CV (.docx or .pdf). El Jefe will follow your anonymisation style and presentation format.",
  },
]

const TABS = [
  { id: "profile", label: "My Profile", icon: <User size={14} /> },
  { id: "payments", label: "Payments & Subscription", icon: <CreditCard size={14} /> },
  { id: "templates", label: "Templates", icon: <FileText size={14} /> },
]

export default function SettingsPage() {
  const router = useRouter()
  const [tab, setTab] = useState("profile")
  const [projects, setProjects] = useState<Project[]>([])
  const [credits, setCredits] = useState<Credits | null>(null)
  const [userName, setUserName] = useState("")
  const [userEmail, setUserEmail] = useState("")
  const [loading, setLoading] = useState(true)
  const [showUserMenu, setShowUserMenu] = useState(false)

  // Profile tab
  const [fullName, setFullName] = useState("")
  const [savingProfile, setSavingProfile] = useState(false)
  const [profileSaved, setProfileSaved] = useState(false)
  const [profileError, setProfileError] = useState("")
  const [resetSent, setResetSent] = useState(false)

  // Templates tab
  const [templates, setTemplates] = useState<Record<string, string>>({})
  const [savingTemplate, setSavingTemplate] = useState<string | null>(null)
  const [savedTemplate, setSavedTemplate] = useState<string | null>(null)

  // Preferences
  const [prefLanguage, setPrefLanguage] = useState("English")
  const [prefCurrency, setPrefCurrency] = useState("")
  const [currencyDetected, setCurrencyDetected] = useState(false)
  const [savingPrefs, setSavingPrefs]   = useState(false)
  const [savedPrefs, setSavedPrefs]     = useState(false)

  // CV file upload state
  const [cvUploading, setCvUploading] = useState<Record<string, boolean>>({})
  const [cvError, setCvError] = useState<Record<string, string>>({})
  const [cvDragging, setCvDragging] = useState<Record<string, boolean>>({})

  // Branding image upload state
  const [brandingUploading, setBrandingUploading] = useState<Record<string, boolean>>({})
  const [brandingError, setBrandingError] = useState<Record<string, string>>({})
  const [brandingDragging, setBrandingDragging] = useState<Record<string, boolean>>({})

  // Subscription
  const [subscription, setSubscription] = useState<{ subscription_plan: string | null; subscription_status: string | null } | null>(null)

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (!data.session) { router.replace("/login"); return }
      const meta = data.session.user.user_metadata
      const email = data.session.user.email || ""
      const emailFirst = email.split("@")[0].split(/\d/)[0]
      const capitalized = emailFirst.charAt(0).toUpperCase() + emailFirst.slice(1).toLowerCase()
      const name = meta?.full_name || meta?.name || capitalized || ""
      setUserName(name.split(" ")[0] || "there")
      setFullName(name)
      setUserEmail(email)
      Promise.all([
        getProjects().catch(() => []),
        getCredits().catch(() => null),
        getSubscription().catch(() => ({ subscription_plan: null, subscription_status: null })),
        getTemplates().catch(() => ({})),
        getPreferences().catch(() => ({} as { language?: string | null; currency?: string | null })),
      ]).then(([p, c, s, t, prefs]) => {
        setProjects(p)
        setCredits(c)
        setSubscription(s)
        setTemplates(t)
        if (prefs.language) setPrefLanguage(prefs.language)
        if (prefs.currency) {
          setPrefCurrency(prefs.currency)
        } else {
          const detected = detectCurrencyFromTimezone()
          setPrefCurrency(detected)
          setCurrencyDetected(true)
        }
        setLoading(false)
      })
    })
  }, [router])

  async function handleSaveProfile() {
    setSavingProfile(true); setProfileError(""); setProfileSaved(false)
    const { error } = await supabase.auth.updateUser({ data: { full_name: fullName } })
    setSavingProfile(false)
    if (error) { setProfileError(error.message); return }
    setProfileSaved(true)
    setUserName(fullName.split(" ")[0] || userName)
    setTimeout(() => setProfileSaved(false), 3000)
  }

  async function handleResetPassword() {
    await supabase.auth.resetPasswordForEmail(userEmail)
    setResetSent(true)
  }

  async function handleSaveTemplate(type: string) {
    setSavingTemplate(type)
    try {
      await saveTemplate(type, templates[type] || "")
      setSavedTemplate(type)
      setTimeout(() => setSavedTemplate(null), 2500)
    } catch { /* silent */ }
    setSavingTemplate(null)
  }

  async function handleCVUpload(type: string, file: File) {
    const ext = file.name.split(".").pop()?.toLowerCase()
    if (ext !== "docx" && ext !== "pdf") {
      setCvError(prev => ({ ...prev, [type]: "Only .docx and .pdf files are supported." }))
      return
    }
    setCvUploading(prev => ({ ...prev, [type]: true }))
    setCvError(prev => ({ ...prev, [type]: "" }))
    try {
      const { chars } = await uploadCVTemplate(type, file)
      setTemplates(prev => ({ ...prev, [`${type}_filename`]: file.name, [`${type}_chars`]: String(chars) }))
    } catch (e: unknown) {
      setCvError(prev => ({ ...prev, [type]: e instanceof Error ? e.message : "Upload failed" }))
    }
    setCvUploading(prev => ({ ...prev, [type]: false }))
  }

  function handleCVDrop(type: string, e: React.DragEvent) {
    e.preventDefault()
    setCvDragging(prev => ({ ...prev, [type]: false }))
    const file = e.dataTransfer.files[0]
    if (file) handleCVUpload(type, file)
  }

  async function handleBrandingUpload(type: "cv_header_image" | "cv_footer_image", file: File) {
    if (!file.type.startsWith("image/")) {
      setBrandingError(prev => ({ ...prev, [type]: "Only PNG or JPG images are supported." }))
      return
    }
    setBrandingUploading(prev => ({ ...prev, [type]: true }))
    setBrandingError(prev => ({ ...prev, [type]: "" }))
    try {
      await uploadBrandingImage(type, file)
      const reader = new FileReader()
      reader.onload = (ev) => {
        setTemplates(prev => ({ ...prev, [type]: ev.target?.result as string, [`${type}_filename`]: file.name }))
      }
      reader.readAsDataURL(file)
    } catch (e: unknown) {
      setBrandingError(prev => ({ ...prev, [type]: e instanceof Error ? e.message : "Upload failed" }))
    }
    setBrandingUploading(prev => ({ ...prev, [type]: false }))
  }

  function handleBrandingDrop(type: "cv_header_image" | "cv_footer_image", e: React.DragEvent) {
    e.preventDefault()
    setBrandingDragging(prev => ({ ...prev, [type]: false }))
    const file = e.dataTransfer.files[0]
    if (file) handleBrandingUpload(type, file)
  }

  async function handleSavePrefs() {
    setSavingPrefs(true)
    try {
      await savePreferences({ language: prefLanguage, currency: prefCurrency })
      setCurrencyDetected(false)
      setSavedPrefs(true)
      setTimeout(() => setSavedPrefs(false), 2500)
    } catch { /* silent */ }
    setSavingPrefs(false)
  }

  async function handleLogout() {
    await supabase.auth.signOut()
    router.replace("/login")
  }

  if (loading) return (
    <div className="min-h-screen flex items-center justify-center text-[#475569] text-sm">Loading…</div>
  )

  return (
    <div className="flex min-h-screen bg-[#0a0a0a]">

      {/* ── Sidebar ── */}
      <aside className="w-56 flex-shrink-0 bg-black border-r border-[#1a1a1a] flex flex-col fixed h-screen z-10">
        <div className="px-5 py-5 border-b border-[#1a1a1a]">
          <img src="/logo.png" alt="El Jefe AI" className="h-6" />
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          <Link href="/dashboard"
            className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm text-[#64748b] hover:text-[#e2e8f0] hover:bg-[#1a1a1a] transition">
            <Home size={15} />
            Home
          </Link>
          <Link href="/settings"
            className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium text-[#e2e8f0] bg-[#1a1a1a]">
            <Settings size={15} className="text-[#81e4c4]" />
            Settings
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

        <div className="px-3 py-3 border-t border-[#1a1a1a]">
          <div className="relative">
            {showUserMenu && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setShowUserMenu(false)} />
                <div className="absolute bottom-full left-0 right-0 mb-2 bg-[#161616] border border-[#2a2a2a] rounded-xl shadow-2xl py-1.5 z-50 overflow-hidden">
                  <div className="px-3 py-2 border-b border-[#2a2a2a] mb-1">
                    <p className="text-xs font-semibold text-[#e2e8f0] truncate">{userName}</p>
                    <p className="text-[10px] text-[#475569] truncate">{userEmail}</p>
                  </div>
                  <div className="border-t border-[#2a2a2a] mt-1 pt-1">
                    <button onClick={() => { setShowUserMenu(false); handleLogout() }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 text-xs text-[#475569] hover:text-[#f87171] hover:bg-[#1a1a1a] transition text-left">
                      <LogOut size={12} />
                      Log out
                    </button>
                  </div>
                </div>
              </>
            )}
            <button onClick={() => setShowUserMenu(v => !v)}
              className="w-full flex items-center gap-2.5 px-2 py-2 rounded-xl hover:bg-[#1a1a1a] transition group">
              <div className="w-8 h-8 rounded-full bg-[#81e4c4]/15 border border-[#81e4c4]/25 flex items-center justify-center flex-shrink-0">
                <span className="text-[#81e4c4] text-[11px] font-bold">{userName.slice(0, 2).toUpperCase()}</span>
              </div>
              <div className="flex-1 min-w-0 text-left">
                <p className="text-xs font-semibold text-[#e2e8f0] truncate leading-tight">{userName}</p>
                <p className="text-[10px] text-[#64748b] truncate leading-tight mt-0.5">
                  <span className="text-[#81e4c4] font-semibold">{credits?.credits ?? 0}</span> credits
                </p>
              </div>
              <ChevronUp size={12} className={`text-[#475569] transition-transform ${showUserMenu ? "" : "rotate-180"}`} />
            </button>
          </div>
        </div>
      </aside>

      {/* ── Main ── */}
      <main className="ml-56 flex-1 min-h-screen">

        {/* Top tabs */}
        <div className="border-b border-[#1a1a1a] bg-black px-10">
          <div className="max-w-3xl mx-auto flex items-end gap-0 pt-8 pb-0">
            <h2 className="text-lg font-semibold text-[#e2e8f0] mr-10 pb-4">Settings</h2>
            {TABS.map(t => (
              <button key={t.id} onClick={() => setTab(t.id)}
                className={`flex items-center gap-2 px-4 py-3.5 text-sm font-medium border-b-2 transition whitespace-nowrap ${
                  tab === t.id
                    ? "border-[#81e4c4] text-[#81e4c4]"
                    : "border-transparent text-[#64748b] hover:text-[#94a3b8]"
                }`}>
                {t.icon}
                {t.label}
              </button>
            ))}
          </div>
        </div>

        <div className="px-10 py-10">
          <div className="max-w-3xl mx-auto">

            {/* ── My Profile ── */}
            {tab === "profile" && (
              <div className="space-y-6">
              <div className="bg-[#111111] border border-[#1a1a1a] rounded-2xl p-8 space-y-6">
                <h3 className="text-base font-semibold text-[#e2e8f0]">Personal Details</h3>

                <div className="space-y-5 max-w-sm">
                  <div>
                    <label className="block text-xs font-medium text-[#64748b] mb-1.5">Full Name</label>
                    <input
                      value={fullName}
                      onChange={e => setFullName(e.target.value)}
                      className="w-full bg-[#1a1a1a] border border-[#2a2a2a] rounded-lg px-4 py-2.5 text-sm text-[#e2e8f0] placeholder:text-[#475569] focus:outline-none focus:border-[#81e4c4]/60 transition"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#64748b] mb-1.5">Email</label>
                    <input
                      value={userEmail}
                      disabled
                      className="w-full bg-[#111111] border border-[#1a1a1a] rounded-lg px-4 py-2.5 text-sm text-[#475569] cursor-not-allowed"
                    />
                  </div>

                  {profileError && <p className="text-xs text-[#f87171]">{profileError}</p>}

                  <button onClick={handleSaveProfile} disabled={savingProfile}
                    className="flex items-center gap-2 bg-[#81e4c4] hover:bg-[#6dd4b4] text-black text-sm font-semibold px-5 py-2.5 rounded-lg transition disabled:opacity-50">
                    {profileSaved ? <><Check size={14} /> Saved</> : savingProfile ? "Saving…" : "Save Changes"}
                  </button>
                </div>

                <div className="border-t border-[#1a1a1a] pt-6">
                  <p className="text-sm text-[#64748b] mb-3">Want to reset your password?</p>
                  {resetSent ? (
                    <p className="text-sm text-[#81e4c4]">Reset instructions sent to {userEmail}</p>
                  ) : (
                    <button onClick={handleResetPassword}
                      className="text-sm text-[#81e4c4] hover:text-[#6dd4b4] transition underline underline-offset-2">
                      Send me reset instructions
                    </button>
                  )}
                </div>
              </div>

              {/* Preferences */}
              <div className="bg-[#111111] border border-[#1a1a1a] rounded-2xl p-8 space-y-6">
                <div className="flex items-center gap-2.5">
                  <Globe size={16} className="text-[#81e4c4]" />
                  <h3 className="text-base font-semibold text-[#e2e8f0]">Preferences</h3>
                </div>

                <div className="grid grid-cols-2 gap-5 max-w-sm">
                  <div>
                    <label className="block text-xs font-medium text-[#64748b] mb-1.5">Output Language</label>
                    <select
                      value={prefLanguage}
                      onChange={e => setPrefLanguage(e.target.value)}
                      className="w-full bg-[#1a1a1a] border border-[#2a2a2a] rounded-lg px-3 py-2.5 text-sm text-[#e2e8f0] focus:outline-none focus:border-[#81e4c4]/60 transition appearance-none">
                      {LANGUAGES.map(l => <option key={l} value={l}>{l}</option>)}
                    </select>
                    <p className="text-[10px] text-[#475569] mt-1">El Jefe writes emails and InMails in this language</p>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#64748b] mb-1.5">Currency</label>
                    <select
                      value={prefCurrency}
                      onChange={e => { setPrefCurrency(e.target.value); setCurrencyDetected(false) }}
                      className="w-full bg-[#1a1a1a] border border-[#2a2a2a] rounded-lg px-3 py-2.5 text-sm text-[#e2e8f0] focus:outline-none focus:border-[#81e4c4]/60 transition appearance-none">
                      {CURRENCIES.map(c => <option key={c.code} value={c.code}>{c.label}</option>)}
                    </select>
                    {currencyDetected && (
                      <p className="text-[10px] text-[#81e4c4] mt-1">✦ Detected from your location</p>
                    )}
                  </div>
                </div>

                <button onClick={handleSavePrefs} disabled={savingPrefs}
                  className="flex items-center gap-2 bg-[#81e4c4] hover:bg-[#6dd4b4] text-black text-sm font-semibold px-5 py-2.5 rounded-lg transition disabled:opacity-50">
                  {savedPrefs ? <><Check size={14} /> Saved</> : savingPrefs ? "Saving…" : "Save Preferences"}
                </button>
              </div>
              </div>
            )}

            {/* ── Payments & Subscription ── */}
            {tab === "payments" && (
              <div className="space-y-6">
                {/* Current plan */}
                <div className="bg-[#111111] border border-[#1a1a1a] rounded-2xl p-6">
                  <h3 className="text-base font-semibold text-[#e2e8f0] mb-4">Current Plan</h3>
                  <div className="flex items-center gap-4">
                    <div>
                      <p className="text-sm text-[#94a3b8]">
                        {subscription?.subscription_plan
                          ? <span className="text-[#81e4c4] font-semibold capitalize">{subscription.subscription_plan} Plan</span>
                          : <span className="text-[#64748b]">Free</span>}
                      </p>
                      <p className="text-xs text-[#475569] mt-0.5">
                        <span className="text-[#81e4c4] font-semibold">{credits?.credits ?? 0}</span> credits remaining
                      </p>
                    </div>
                    {!subscription?.subscription_plan && (
                      <span className="ml-auto text-[10px] font-bold bg-[#81e4c4]/10 text-[#81e4c4] border border-[#81e4c4]/20 px-2.5 py-1 rounded-full uppercase tracking-wider">
                        Upgrade available
                      </span>
                    )}
                  </div>
                </div>

                {/* Plans */}
                <div>
                  <h3 className="text-sm font-semibold text-[#94a3b8] mb-3">Subscription Plans</h3>
                  <div className="grid grid-cols-3 gap-4">
                    {[
                      { id: "solo", label: "Solo", credits: 500, price: "$49", period: "/mo" },
                      { id: "team", label: "Team", credits: 1500, price: "$99", period: "/mo" },
                      { id: "agency", label: "Agency", credits: 5000, price: "$249", period: "/mo" },
                    ].map(plan => {
                      const active = subscription?.subscription_plan === plan.id
                      return (
                        <div key={plan.id} className={`bg-[#111111] border rounded-xl p-5 flex flex-col gap-3 ${active ? "border-[#81e4c4]/40" : "border-[#1a1a1a]"}`}>
                          <div className="flex items-center justify-between">
                            <span className="text-sm font-semibold text-[#e2e8f0]">{plan.label}</span>
                            {active && <span className="text-[9px] font-bold text-[#81e4c4] bg-[#81e4c4]/10 px-2 py-0.5 rounded-full uppercase tracking-wider">Active</span>}
                          </div>
                          <div>
                            <span className="text-2xl font-bold text-[#e2e8f0]">{plan.price}</span>
                            <span className="text-xs text-[#475569]">{plan.period}</span>
                          </div>
                          <p className="text-xs text-[#64748b]">{plan.credits.toLocaleString()} credits / month</p>
                          {!active && (
                            <button className="mt-auto w-full text-xs font-semibold bg-[#1a1a1a] hover:bg-[#81e4c4] hover:text-black text-[#94a3b8] border border-[#2a2a2a] hover:border-[#81e4c4] py-2 rounded-lg transition">
                              Upgrade
                            </button>
                          )}
                        </div>
                      )
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* ── Templates ── */}
            {tab === "templates" && (
              <div className="space-y-5">
                <p className="text-sm text-[#64748b] mb-2">
                  Your templates teach El Jefe your style — every email, InMail, and CV output will sound like you, not a robot.
                </p>

                {/* Text-based templates */}
                {TEMPLATE_DEFS.map(def => (
                  <div key={def.type} className="bg-[#111111] border border-[#1a1a1a] rounded-2xl p-6 space-y-4">
                    <div className="flex items-start gap-3">
                      <div className="w-8 h-8 rounded-lg bg-[#81e4c4]/10 border border-[#81e4c4]/20 flex items-center justify-center flex-shrink-0 text-[#81e4c4] mt-0.5">
                        {def.icon}
                      </div>
                      <div>
                        <h4 className="text-sm font-semibold text-[#e2e8f0]">{def.label}</h4>
                        <p className="text-xs text-[#64748b] mt-0.5 leading-relaxed">{def.description}</p>
                      </div>
                    </div>
                    <textarea
                      value={templates[def.type] || ""}
                      onChange={e => setTemplates(prev => ({ ...prev, [def.type]: e.target.value }))}
                      rows={10}
                      placeholder={def.placeholder}
                      className="w-full bg-[#0d0d0d] border border-[#2a2a2a] rounded-xl px-4 py-3 text-sm text-[#cbd5e1] placeholder:text-[#2a2a2a] focus:outline-none focus:border-[#81e4c4]/50 resize-none font-mono leading-relaxed transition"
                    />
                    <div className="flex items-center justify-between">
                      <p className="text-[11px] text-[#475569]">
                        {(templates[def.type] || "").length > 0
                          ? `${(templates[def.type] || "").length} characters`
                          : "No template saved yet"}
                      </p>
                      <button
                        onClick={() => handleSaveTemplate(def.type)}
                        disabled={savingTemplate === def.type}
                        className={`flex items-center gap-1.5 text-xs font-semibold px-4 py-2 rounded-lg transition ${
                          savedTemplate === def.type
                            ? "bg-[#81e4c4]/20 text-[#81e4c4] border border-[#81e4c4]/30"
                            : "bg-[#81e4c4] hover:bg-[#6dd4b4] text-black"
                        } disabled:opacity-50`}>
                        {savedTemplate === def.type ? <><Check size={12} /> Saved</> : savingTemplate === def.type ? "Saving…" : <><Save size={12} /> Save template</>}
                      </button>
                    </div>
                  </div>
                ))}

                {/* CV file-upload templates */}
                {CV_TEMPLATE_DEFS.map(def => {
                  const filename = templates[`${def.type}_filename`]
                  const chars = templates[`${def.type}_chars`]
                  const uploading = cvUploading[def.type]
                  const dragging = cvDragging[def.type]
                  const error = cvError[def.type]
                  const hasFile = !!filename || (!!templates[def.type] && !filename)

                  return (
                    <div key={def.type} className="bg-[#111111] border border-[#1a1a1a] rounded-2xl p-6 space-y-4">
                      <div className="flex items-start gap-3">
                        <div className="w-8 h-8 rounded-lg bg-[#81e4c4]/10 border border-[#81e4c4]/20 flex items-center justify-center flex-shrink-0 text-[#81e4c4] mt-0.5">
                          {def.icon}
                        </div>
                        <div>
                          <h4 className="text-sm font-semibold text-[#e2e8f0]">{def.label}</h4>
                          <p className="text-xs text-[#64748b] mt-0.5 leading-relaxed">{def.description}</p>
                        </div>
                      </div>

                      {/* Saved file state */}
                      {hasFile && !uploading ? (
                        <div className="flex items-center gap-3 bg-[#0d0d0d] border border-[#81e4c4]/20 rounded-xl px-4 py-3.5">
                          <div className="w-8 h-8 rounded-lg bg-[#81e4c4]/10 flex items-center justify-center flex-shrink-0">
                            <FileText size={15} className="text-[#81e4c4]" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium text-[#e2e8f0] truncate">
                              {filename || "Template uploaded"}
                            </p>
                            <p className="text-[11px] text-[#475569] mt-0.5">
                              {chars ? `${Number(chars).toLocaleString()} characters extracted` : "Style saved"}
                              {" · "}
                              <span className="text-[#81e4c4]">Active</span>
                            </p>
                          </div>
                          <label className="flex-shrink-0 text-xs text-[#64748b] hover:text-[#94a3b8] cursor-pointer transition underline underline-offset-2">
                            Replace
                            <input type="file" accept=".docx,.pdf" className="hidden"
                              onChange={e => { const f = e.target.files?.[0]; if (f) handleCVUpload(def.type, f); e.target.value = "" }} />
                          </label>
                        </div>
                      ) : (
                        /* Drop zone */
                        <label
                          onDragOver={e => { e.preventDefault(); setCvDragging(p => ({ ...p, [def.type]: true })) }}
                          onDragLeave={() => setCvDragging(p => ({ ...p, [def.type]: false }))}
                          onDrop={e => handleCVDrop(def.type, e)}
                          className={`flex flex-col items-center justify-center gap-3 border-2 border-dashed rounded-xl py-10 cursor-pointer transition ${
                            dragging
                              ? "border-[#81e4c4]/60 bg-[#81e4c4]/5"
                              : "border-[#2a2a2a] hover:border-[#3a3a3a] bg-[#0d0d0d]"
                          } ${uploading ? "pointer-events-none opacity-60" : ""}`}>
                          <input type="file" accept=".docx,.pdf" className="hidden"
                            onChange={e => { const f = e.target.files?.[0]; if (f) handleCVUpload(def.type, f); e.target.value = "" }} />
                          <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${dragging ? "bg-[#81e4c4]/20" : "bg-[#1a1a1a]"}`}>
                            {uploading
                              ? <div className="w-4 h-4 border-2 border-[#81e4c4] border-t-transparent rounded-full animate-spin" />
                              : <Upload size={18} className={dragging ? "text-[#81e4c4]" : "text-[#475569]"} />}
                          </div>
                          <div className="text-center">
                            <p className="text-sm font-medium text-[#94a3b8]">
                              {uploading ? "Uploading…" : dragging ? "Drop to upload" : "Drop your file here"}
                            </p>
                            <p className="text-xs text-[#475569] mt-1">or <span className="text-[#81e4c4] underline underline-offset-2">browse</span> · .docx or .pdf</p>
                          </div>
                        </label>
                      )}

                      {error && (
                        <p className="text-xs text-[#f87171] flex items-center gap-1.5">
                          <X size={12} /> {error}
                        </p>
                      )}
                    </div>
                  )
                })}

                {/* CV Branding images */}
                <div className="bg-[#111111] border border-[#1a1a1a] rounded-2xl p-6 space-y-5">
                  <div className="flex items-start gap-3">
                    <div className="w-8 h-8 rounded-lg bg-[#81e4c4]/10 border border-[#81e4c4]/20 flex items-center justify-center flex-shrink-0 text-[#81e4c4] mt-0.5">
                      <Image size={16} />
                    </div>
                    <div>
                      <h4 className="text-sm font-semibold text-[#e2e8f0]">CV Branding</h4>
                      <p className="text-xs text-[#64748b] mt-0.5 leading-relaxed">
                        Upload your agency header and footer banners (PNG or JPG). These will be stamped on every page of the formatted CV PDF — just like El Jefe Pro.
                      </p>
                    </div>
                  </div>

                  {(["cv_header_image", "cv_footer_image"] as const).map(imgType => {
                    const label = imgType === "cv_header_image" ? "Header Banner" : "Footer Banner"
                    const hint  = imgType === "cv_header_image" ? "top of every page" : "bottom of every page"
                    const dataUrl = templates[imgType]
                    const filename = templates[`${imgType}_filename`]
                    const uploading = brandingUploading[imgType]
                    const dragging  = brandingDragging[imgType]
                    const error     = brandingError[imgType]

                    return (
                      <div key={imgType} className="space-y-2">
                        <p className="text-xs font-semibold text-[#94a3b8]">{label} <span className="font-normal text-[#475569]">— {hint}</span></p>

                        {dataUrl && !uploading ? (
                          <div className="bg-[#0d0d0d] border border-[#81e4c4]/20 rounded-xl p-3 flex items-center gap-3">
                            <img src={dataUrl} alt={label} className="h-12 object-contain rounded bg-white/5 border border-[#2a2a2a]" style={{ maxWidth: 220 }} />
                            <div className="flex-1 min-w-0">
                              <p className="text-xs font-medium text-[#e2e8f0] truncate">{filename || label}</p>
                              <p className="text-[10px] text-[#81e4c4] mt-0.5">Active</p>
                            </div>
                            <label className="flex-shrink-0 text-xs text-[#64748b] hover:text-[#94a3b8] cursor-pointer transition underline underline-offset-2">
                              Replace
                              <input type="file" accept="image/png,image/jpeg,image/jpg" className="hidden"
                                onChange={e => { const f = e.target.files?.[0]; if (f) handleBrandingUpload(imgType, f); e.target.value = "" }} />
                            </label>
                          </div>
                        ) : (
                          <label
                            onDragOver={e => { e.preventDefault(); setBrandingDragging(p => ({ ...p, [imgType]: true })) }}
                            onDragLeave={() => setBrandingDragging(p => ({ ...p, [imgType]: false }))}
                            onDrop={e => handleBrandingDrop(imgType, e)}
                            className={`flex flex-col items-center justify-center gap-2 border-2 border-dashed rounded-xl py-7 cursor-pointer transition ${
                              dragging ? "border-[#81e4c4]/60 bg-[#81e4c4]/5" : "border-[#2a2a2a] hover:border-[#3a3a3a] bg-[#0d0d0d]"
                            } ${uploading ? "pointer-events-none opacity-60" : ""}`}>
                            <input type="file" accept="image/png,image/jpeg,image/jpg" className="hidden"
                              onChange={e => { const f = e.target.files?.[0]; if (f) handleBrandingUpload(imgType, f); e.target.value = "" }} />
                            <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${dragging ? "bg-[#81e4c4]/20" : "bg-[#1a1a1a]"}`}>
                              {uploading
                                ? <div className="w-4 h-4 border-2 border-[#81e4c4] border-t-transparent rounded-full animate-spin" />
                                : <Image size={16} className={dragging ? "text-[#81e4c4]" : "text-[#475569]"} />}
                            </div>
                            <div className="text-center">
                              <p className="text-sm font-medium text-[#94a3b8]">
                                {uploading ? "Uploading…" : dragging ? "Drop to upload" : `Drop ${label.toLowerCase()}`}
                              </p>
                              <p className="text-xs text-[#475569] mt-0.5">or <span className="text-[#81e4c4] underline underline-offset-2">browse</span> · PNG or JPG</p>
                            </div>
                          </label>
                        )}

                        {error && (
                          <p className="text-xs text-[#f87171] flex items-center gap-1.5">
                            <X size={12} /> {error}
                          </p>
                        )}
                      </div>
                    )
                  })}
                </div>
              </div>
            )}

          </div>
        </div>
      </main>
    </div>
  )
}
