"use client"
import { useState } from "react"
import Link from "next/link"
import { Mail, Briefcase, Building2 } from "lucide-react"
import { supabase } from "@/lib/supabase"
import { isFreeEmail } from "@/lib/workEmail"
import { LEGAL } from "@/lib/legal"

export default function Signup() {
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [error, setError] = useState("")
  const [loading, setLoading] = useState(false)
  const [done, setDone] = useState(false)
  const [agreed, setAgreed] = useState(false)
  const [kind, setKind] = useState<"" | "agency" | "inhouse">("")

  async function handleSignup(e: React.FormEvent) {
    e.preventDefault()
    setError("")
    if (isFreeEmail(email)) {
      setError("Please use your company email address. Personal addresses like Gmail or Outlook can't be used to sign up.")
      return
    }
    if (!kind) {
      setError("Choose whether you are an agency recruiter or part of an in-house talent team.")
      return
    }
    if (!agreed) {
      setError("Please tick the box to accept the Terms of Service (including the Data Processing Terms) and the Privacy Policy.")
      return
    }
    setLoading(true)
    const { error } = await supabase.auth.signUp({
      email: email.trim(), password,
      options: {
        emailRedirectTo: `${window.location.origin}/dashboard`,
        // Record what was accepted and when, on the user's account
        data: { accepted_terms_at: new Date().toISOString(), accepted_terms_version: LEGAL.termsVersion, account_type: kind },
      },
    })
    if (error) { setError(error.message); setLoading(false) }
    else setDone(true)
  }

  const field = "w-full bg-[#0a0a0a] border border-[#2a2a2a] rounded-[10px] px-3.5 py-2.5 text-[14px] text-[#e2e8f0] placeholder:text-[#7b8aa0] focus:outline-none focus:border-[#81e4c4] transition"

  if (done) return (
    <div className="min-h-screen flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-sm rounded-2xl px-7 py-9 text-center" style={{ background: "#111111", border: "1px solid #202020" }}>
        <div className="w-11 h-11 rounded-xl mx-auto mb-4 flex items-center justify-center" style={{ background: "#0d2e22", border: "1px solid #1a5c40" }}>
          <Mail size={20} className="text-[#81e4c4]" />
        </div>
        <h2 className="text-[20px] font-medium text-white mb-2">Check your email</h2>
        <p className="text-[13px] text-[#94a3b8] leading-relaxed">
          We sent a confirmation link to <span className="text-[#e2e8f0]">{email}</span>. Click it to activate your account and get your 50 free credits.
        </p>
      </div>
    </div>
  )

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-sm rounded-2xl px-7 py-8" style={{ background: "#111111", border: "1px solid #202020" }}>
        <div className="text-center mb-7">
          <img src="/logo.png" alt="El Jefe" className="h-8 mx-auto mb-5" />
          <h1 className="text-[20px] font-medium text-white">Create your account</h1>
          <span className="inline-block text-[12px] text-[#81e4c4] rounded-full px-3 py-0.5 mt-2.5" style={{ background: "#0d2e22", border: "1px solid #1a5c40" }}>
            50 free credits · no card needed
          </span>
        </div>

        <form onSubmit={handleSignup} className="space-y-4">
          <fieldset>
            <legend className="block text-[12px] text-[#94a3b8] mb-1.5">I am</legend>
            <div className="grid grid-cols-2 gap-2">
              {([
                { id: "agency",  icon: <Briefcase size={16} />, title: "Agency recruiter", sub: "I place candidates with clients" },
                { id: "inhouse", icon: <Building2 size={16} />, title: "In-house talent team", sub: "I hire for my own company" },
              ] as const).map(o => {
                const on = kind === o.id
                return (
                  <label key={o.id} htmlFor={`kind-${o.id}`}
                    className="cursor-pointer rounded-[10px] px-3 py-2.5 transition"
                    style={{ background: on ? "#0d2e22" : "#0a0a0a", border: `1px solid ${on ? "#1a5c40" : "#2a2a2a"}` }}>
                    <input id={`kind-${o.id}`} type="radio" name="kind" value={o.id} checked={on}
                      onChange={() => { setKind(o.id); if (error) setError("") }} className="sr-only" />
                    <span className="flex items-center gap-1.5 text-[13px]" style={{ color: on ? "#81e4c4" : "#e2e8f0" }}>{o.icon}{o.title}</span>
                    <span className="block text-[11px] text-[#94a3b8] mt-1 leading-snug">{o.sub}</span>
                  </label>
                )
              })}
            </div>
          </fieldset>
          <div>
            <label htmlFor="email" className="block text-[12px] text-[#94a3b8] mb-1.5">Company email</label>
            <input id="email" type="email" autoComplete="email" placeholder="you@yourcompany.com"
              value={email} onChange={e => { setEmail(e.target.value); if (error) setError("") }} className={field} required />
            <p className="text-[11px] text-[#7b8aa0] mt-1.5">Use your work address. Gmail, Outlook and other personal emails aren&apos;t accepted.</p>
          </div>
          <div>
            <label htmlFor="password" className="block text-[12px] text-[#94a3b8] mb-1.5">Password</label>
            <input id="password" type="password" autoComplete="new-password" placeholder="At least 8 characters"
              value={password} onChange={e => setPassword(e.target.value)} className={field} minLength={8} required />
          </div>
          <label htmlFor="agree" className="flex items-start gap-2.5 cursor-pointer">
            <input id="agree" type="checkbox" checked={agreed} onChange={e => { setAgreed(e.target.checked); if (error) setError("") }}
              className="mt-0.5 w-4 h-4 flex-shrink-0 accent-[#81e4c4] cursor-pointer" />
            <span className="text-[12px] text-[#94a3b8] leading-relaxed">
              I agree to the <Link href="/terms" target="_blank" className="text-[#81e4c4] hover:opacity-80">Terms of Service (including the Data Processing Terms)</Link> and
              the <Link href="/privacy" target="_blank" className="text-[#81e4c4] hover:opacity-80">Privacy Policy</Link>.
            </span>
          </label>
          {error && <p className="text-[13px] text-[#f87171]">{error}</p>}
          <button type="submit" disabled={loading}
            className="w-full bg-[#81e4c4] hover:bg-[#6dd4b4] text-black text-[14px] font-medium py-2.5 rounded-[10px] transition disabled:opacity-50">
            {loading ? "Creating account…" : "Create free account"}
          </button>
        </form>

        <p className="text-center text-[13px] text-[#94a3b8] mt-6">
          Already have an account? <Link href="/login" className="text-[#81e4c4] hover:opacity-80">Sign in</Link>
        </p>
      </div>
    </div>
  )
}
