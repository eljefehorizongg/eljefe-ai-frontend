"use client"
import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { supabase } from "@/lib/supabase"
import AppSidebar from "@/components/AppSidebar"
import { useAccountType } from "@/lib/accountType"
import { allowanceFor, plansFor, planLabel, TEAM_PLAN_MAILTO } from "@/lib/plans"
import { getCredits, getSubscription, openBillingPortal, getTemplates, saveTemplate, uploadCVTemplate, getPreferences, savePreferences } from "@/lib/api"
import {
  User, CreditCard, FileText, Mail, MessageSquare, FileCheck, Briefcase, Check, Save, Upload, X, Globe, ChevronDown
} from "lucide-react"

const FIELD = "w-full bg-[#0a0a0a] border border-[#2a2a2a] rounded-[10px] px-3.5 py-2.5 text-[14px] text-[#e2e8f0] placeholder:text-[#7b8aa0] focus:outline-none focus:border-[#81e4c4] transition"
const LABEL = "block text-[12px] text-[#94a3b8] mb-1.5"
const CARD  = "rounded-2xl p-6 space-y-5"
const cardStyle = { background: "#131313", border: "1px solid #202020" }
const PRIMARY = "flex items-center gap-2 bg-[#81e4c4] hover:bg-[#6dd4b4] text-black text-[13px] font-medium px-5 py-2.5 rounded-[10px] transition disabled:opacity-50"

function SelectBox({ value, onChange, children }: { value: string; onChange: (v: string) => void; children: React.ReactNode }) {
  return (
    <div className="relative">
      <select value={value} onChange={e => onChange(e.target.value)} className={`${FIELD} appearance-none pr-9`}>{children}</select>
      <ChevronDown size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-[#7b8aa0] pointer-events-none" />
    </div>
  )
}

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
  const [managing, setManaging] = useState(false)
  const [manageError, setManageError] = useState("")
  const accountType = useAccountType() ?? "agency"
  const [tab, setTab] = useState("profile")
  const [credits, setCredits] = useState<Credits | null>(null)
  const [userEmail, setUserEmail] = useState("")
  const [loading, setLoading] = useState(true)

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
      setFullName(name)
      setUserEmail(email)
      Promise.all([
        getCredits().catch(() => null),
        getSubscription().catch(() => ({ subscription_plan: null, subscription_status: null })),
        getTemplates().catch(() => ({})),
        getPreferences().catch(() => ({} as { language?: string | null; currency?: string | null })),
      ]).then(([c, s, t, prefs]) => {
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

  if (loading) return (
    <div className="min-h-screen flex items-center justify-center text-[#7b8aa0] text-sm">Loading…</div>
  )

  const plan = subscription?.subscription_plan || ""
  const inhouse = accountType === "inhouse"
  const allowance = allowanceFor(plan)
  const creditsLeft = credits?.credits ?? 0
  const pct = allowance ? Math.max(0, Math.min(100, (creditsLeft / allowance) * 100)) : 0

  const iconTile = (icon: React.ReactNode) => (
    <div className="w-[34px] h-[34px] rounded-[9px] flex items-center justify-center flex-shrink-0 text-[#81e4c4]"
      style={{ background: "#0d2e22", border: "1px solid #1a5c40" }}>{icon}</div>
  )

  return (
    <div className="flex min-h-screen bg-[#0a0a0a]">
      <AppSidebar active="settings" />

      <main className="ml-56 flex-1 min-h-screen">

        {/* Header + tabs */}
        <div className="border-b border-[#1a1a1a] px-10">
          <div className="max-w-3xl mx-auto pt-8">
            <h1 className="text-[22px] font-medium text-white mb-5">Settings</h1>
            <div className="flex gap-7">
              {TABS.map(t => (
                <button key={t.id} onClick={() => setTab(t.id)}
                  className={`flex items-center gap-2 pb-3 text-[13px] border-b-2 transition whitespace-nowrap ${
                    tab === t.id ? "border-[#81e4c4] text-white font-medium" : "border-transparent text-[#94a3b8] hover:text-white"}`}>
                  <span className={tab === t.id ? "text-[#81e4c4]" : ""}>{t.icon}</span>
                  {t.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="px-10 py-8">
          <div className="max-w-3xl mx-auto">

            {/* ── My Profile ── */}
            {tab === "profile" && (
              <div className="space-y-5">
                <div className={CARD} style={cardStyle}>
                  <h3 className="text-[15px] font-medium text-white">Personal details</h3>
                  <div className="space-y-4 max-w-sm">
                    <div>
                      <label htmlFor="st-name" className={LABEL}>Full name</label>
                      <input id="st-name" value={fullName} onChange={e => setFullName(e.target.value)} className={FIELD} />
                    </div>
                    <div>
                      <label htmlFor="st-email" className={LABEL}>Email</label>
                      <input id="st-email" value={userEmail} disabled className={`${FIELD} text-[#7b8aa0] cursor-not-allowed`} />
                    </div>
                    {profileError && <p className="text-[13px] text-[#f87171]">{profileError}</p>}
                    <button onClick={handleSaveProfile} disabled={savingProfile} className={PRIMARY}>
                      {profileSaved ? <><Check size={14} /> Saved</> : savingProfile ? "Saving…" : "Save changes"}
                    </button>
                  </div>
                  <div className="border-t border-[#202020] pt-5">
                    <p className="text-[13px] text-[#94a3b8] mb-2">Want to reset your password?</p>
                    {resetSent ? (
                      <p className="text-[13px] text-[#81e4c4]">Reset instructions sent to {userEmail}</p>
                    ) : (
                      <button onClick={handleResetPassword} className="text-[13px] text-[#81e4c4] hover:opacity-80 transition">
                        Send me reset instructions
                      </button>
                    )}
                  </div>
                </div>

                <div className={CARD} style={cardStyle}>
                  <div className="flex items-center gap-3">
                    {iconTile(<Globe size={16} />)}
                    <h3 className="text-[15px] font-medium text-white">Preferences</h3>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-lg">
                    <div>
                      <label className={LABEL}>Output language</label>
                      <SelectBox value={prefLanguage} onChange={setPrefLanguage}>
                        {LANGUAGES.map(l => <option key={l} value={l}>{l}</option>)}
                      </SelectBox>
                      <p className="text-[11px] text-[#7b8aa0] mt-1.5">El Jefe writes emails and InMails in this language</p>
                    </div>
                    <div>
                      <label className={LABEL}>Currency</label>
                      <SelectBox value={prefCurrency} onChange={v => { setPrefCurrency(v); setCurrencyDetected(false) }}>
                        {CURRENCIES.map(c => <option key={c.code} value={c.code}>{c.label}</option>)}
                      </SelectBox>
                      {currencyDetected && <p className="text-[11px] text-[#81e4c4] mt-1.5">✦ Detected from your location</p>}
                    </div>
                  </div>
                  <button onClick={handleSavePrefs} disabled={savingPrefs} className={PRIMARY}>
                    {savedPrefs ? <><Check size={14} /> Saved</> : savingPrefs ? "Saving…" : "Save preferences"}
                  </button>
                </div>
              </div>
            )}

            {/* ── Payments & Subscription ── */}
            {tab === "payments" && (
              <div className="space-y-6">
                <div className={CARD} style={cardStyle}>
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#81e4c4] mb-1.5">Current plan</p>
                      <p className="text-[20px] font-medium text-white">{plan ? `${planLabel(plan) || plan} plan` : "Free"}</p>
                      <p className="text-[13px] text-[#94a3b8] mt-0.5">
                        <span className="text-[#81e4c4] tabular-nums">{creditsLeft}</span> credits remaining
                      </p>
                    </div>
                    {!plan && (
                      <span className="text-[11px] text-[#81e4c4] rounded-full px-3 py-1 flex-shrink-0" style={{ background: "#0d2e22", border: "1px solid #1a5c40" }}>
                        Upgrade available
                      </span>
                    )}
                    {plan && (
                      <div className="flex flex-col items-end gap-1 flex-shrink-0">
                        <button disabled={managing}
                          onClick={async () => {
                            setManageError(""); setManaging(true)
                            try { const { url } = await openBillingPortal(); window.location.href = url }
                            catch (e: unknown) { setManageError(e instanceof Error ? e.message : "Could not open the subscription page."); setManaging(false) }
                          }}
                          className="text-[12px] font-medium text-[#cbd5e1] bg-[#161616] hover:bg-[#1c1c1c] border border-[#262626] hover:border-[#3a3a3a] px-3.5 py-1.5 rounded-lg transition disabled:opacity-50">
                          {managing ? "Opening…" : "Manage subscription"}
                        </button>
                        {manageError && <span className="text-[11px] text-[#f87171] max-w-[220px] text-right">{manageError}</span>}
                      </div>
                    )}
                  </div>
                  {allowance > 0 && (
                    <div>
                      <div className="h-1.5 rounded-full overflow-hidden" style={{ background: "#202020" }}>
                        <div className="h-full" style={{ width: `${pct}%`, background: "#81e4c4" }} />
                      </div>
                      <p className="text-[11px] text-[#7b8aa0] mt-1.5">of {allowance.toLocaleString()} credits a month</p>
                    </div>
                  )}
                </div>

                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#81e4c4] mb-3">Subscription plans</p>
                  <div className={`grid grid-cols-1 gap-3 ${inhouse ? "sm:grid-cols-2" : "sm:grid-cols-3"}`}>
                    {plansFor(accountType).map(p => {
                      const active = subscription?.subscription_plan === p.id
                      return (
                        <div key={p.id} className="rounded-xl p-5 flex flex-col gap-3"
                          style={{ background: "#131313", border: `1px solid ${active ? "#1a5c40" : "#202020"}` }}>
                          <div className="flex items-center justify-between">
                            <span className="text-[14px] text-white">{p.label}</span>
                            {active && <span className="text-[10px] uppercase tracking-[0.06em] text-[#81e4c4] rounded-full px-2 py-px" style={{ background: "#0d2e22", border: "1px solid #1a5c40" }}>Active</span>}
                          </div>
                          <div>
                            <span className="text-[24px] font-medium text-white">${p.price}</span>
                            <span className="text-[12px] text-[#94a3b8]">/mo</span>
                          </div>
                          <p className="text-[12px] text-[#94a3b8]">{p.credits.toLocaleString()} credits a month</p>
                          {!active && (
                            <button onClick={() => router.push(`/dashboard?plan=${p.id}`)}
                              className="mt-auto w-full text-[12px] font-medium text-[#cbd5e1] bg-[#161616] hover:bg-[#81e4c4] hover:text-black border border-[#262626] hover:border-[#81e4c4] py-2 rounded-lg transition">
                              Upgrade
                            </button>
                          )}
                        </div>
                      )
                    })}
                    {inhouse && (
                      <div className="rounded-xl p-5 flex flex-col gap-3" style={{ background: "#131313", border: "1px solid #202020" }}>
                        <span className="text-[14px] text-white">Team</span>
                        <p className="text-[12px] text-[#94a3b8]">Several people on one account, shared projects and a single invoice.</p>
                        <a href={TEAM_PLAN_MAILTO}
                          className="mt-auto w-full text-center text-[12px] font-medium text-[#cbd5e1] bg-[#161616] hover:bg-[#81e4c4] hover:text-black border border-[#262626] hover:border-[#81e4c4] py-2 rounded-lg transition">
                          Talk to us
                        </a>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* ── Templates ── */}
            {tab === "templates" && (
              <div className="space-y-4">
                <p className="text-[13px] text-[#94a3b8] max-w-xl leading-relaxed">
                  Your templates teach El Jefe your style, so every email, InMail and CV sounds like you.
                </p>

                {TEMPLATE_DEFS.filter(d => !(inhouse && d.type === "client_sellin_email")).map(def => {
                  const value = templates[def.type] || ""
                  return (
                    <div key={def.type} className={CARD} style={cardStyle}>
                      <div className="flex items-start gap-3">
                        {iconTile(def.icon)}
                        <div>
                          <h4 className="text-[14px] text-white">{def.label}</h4>
                          <p className="text-[12px] text-[#94a3b8] mt-0.5 leading-relaxed">{def.description}</p>
                        </div>
                      </div>
                      <textarea
                        value={value}
                        onChange={e => setTemplates(prev => ({ ...prev, [def.type]: e.target.value }))}
                        rows={10}
                        placeholder={def.placeholder}
                        aria-label={def.label}
                        className="w-full bg-[#0a0a0a] border border-[#2a2a2a] rounded-xl px-4 py-3 text-[13px] text-[#cbd5e1] placeholder:text-[#566478] focus:outline-none focus:border-[#81e4c4] resize-none leading-relaxed transition"
                      />
                      <div className="flex items-center justify-between">
                        <p className="text-[12px] text-[#7b8aa0]">{value.length > 0 ? `${value.length} characters` : "No template saved yet"}</p>
                        <button onClick={() => handleSaveTemplate(def.type)} disabled={savingTemplate === def.type}
                          className={`flex items-center gap-1.5 text-[12px] font-medium px-4 py-2 rounded-lg transition disabled:opacity-50 ${
                            savedTemplate === def.type ? "bg-[#0d2e22] text-[#81e4c4] border border-[#1a5c40]" : "bg-[#81e4c4] hover:bg-[#6dd4b4] text-black"}`}>
                          {savedTemplate === def.type ? <><Check size={12} /> Saved</> : savingTemplate === def.type ? "Saving…" : <><Save size={12} /> Save template</>}
                        </button>
                      </div>
                    </div>
                  )
                })}

                {CV_TEMPLATE_DEFS.filter(d => !(inhouse && d.type === "sellin_cv")).map(def => {
                  const filename = templates[`${def.type}_filename`]
                  const chars = templates[`${def.type}_chars`]
                  const uploading = cvUploading[def.type]
                  const dragging = cvDragging[def.type]
                  const error = cvError[def.type]
                  const hasFile = !!filename || (!!templates[def.type] && !filename)

                  return (
                    <div key={def.type} className={CARD} style={cardStyle}>
                      <div className="flex items-start gap-3">
                        {iconTile(def.icon)}
                        <div>
                          <h4 className="text-[14px] text-white">{def.label}</h4>
                          <p className="text-[12px] text-[#94a3b8] mt-0.5 leading-relaxed">{def.description}</p>
                        </div>
                      </div>

                      {hasFile && !uploading ? (
                        <div className="flex items-center gap-3 rounded-xl px-4 py-3.5" style={{ background: "#0a0a0a", border: "1px solid #1a5c40" }}>
                          <div className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0" style={{ background: "#0d2e22" }}>
                            <FileText size={15} className="text-[#81e4c4]" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-[13px] text-white truncate">{filename || "Template uploaded"}</p>
                            <p className="text-[12px] text-[#94a3b8] mt-0.5">
                              {chars ? `${Number(chars).toLocaleString()} characters extracted` : "Style saved"}
                              {" · "}
                              <span className="text-[#81e4c4]">Active</span>
                            </p>
                          </div>
                          <label className="flex-shrink-0 text-[12px] text-[#94a3b8] hover:text-white cursor-pointer transition">
                            Replace
                            <input type="file" accept=".docx,.pdf" className="hidden"
                              onChange={e => { const f = e.target.files?.[0]; if (f) handleCVUpload(def.type, f); e.target.value = "" }} />
                          </label>
                        </div>
                      ) : (
                        <label
                          onDragOver={e => { e.preventDefault(); setCvDragging(p => ({ ...p, [def.type]: true })) }}
                          onDragLeave={() => setCvDragging(p => ({ ...p, [def.type]: false }))}
                          onDrop={e => handleCVDrop(def.type, e)}
                          className={`flex flex-col items-center justify-center gap-2.5 border border-dashed rounded-xl py-8 cursor-pointer transition ${
                            dragging ? "border-[#81e4c4] bg-[#81e4c4]/5" : "border-[#2a2a2a] hover:border-[#3a3a3a] bg-[#0a0a0a]"
                          } ${uploading ? "pointer-events-none opacity-60" : ""}`}>
                          <input type="file" accept=".docx,.pdf" className="hidden"
                            onChange={e => { const f = e.target.files?.[0]; if (f) handleCVUpload(def.type, f); e.target.value = "" }} />
                          {uploading
                            ? <div className="w-4 h-4 border-2 border-[#81e4c4] border-t-transparent rounded-full animate-spin" />
                            : <Upload size={18} className={dragging ? "text-[#81e4c4]" : "text-[#7b8aa0]"} />}
                          <div className="text-center">
                            <p className="text-[13px] text-[#cbd5e1]">{uploading ? "Uploading…" : dragging ? "Drop to upload" : "Drop your file here"}</p>
                            <p className="text-[12px] text-[#7b8aa0] mt-0.5">or <span className="text-[#81e4c4]">browse</span> · .docx or .pdf</p>
                          </div>
                        </label>
                      )}

                      {error && (
                        <p className="text-[12px] text-[#f87171] flex items-center gap-1.5"><X size={12} /> {error}</p>
                      )}
                    </div>
                  )
                })}

                <p className="text-[12px] text-[#7b8aa0] leading-relaxed px-1">
                  When you upload a .docx template, El Jefe pulls your agency header and footer images out of it, so your formatted CV PDFs are branded without extra steps.
                </p>
              </div>
            )}

          </div>
        </div>
      </main>
    </div>
  )
}
