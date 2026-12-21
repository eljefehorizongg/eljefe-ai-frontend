"use client"
import { useState } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { supabase } from "@/lib/supabase"

export default function Login() {
  const router = useRouter()
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [error, setError] = useState("")
  const [loading, setLoading] = useState(false)

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError("")
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) { setError(error.message); setLoading(false) }
    else router.replace("/dashboard")
  }

  const field = "w-full bg-[#0a0a0a] border border-[#2a2a2a] rounded-[10px] px-3.5 py-2.5 text-[14px] text-[#e2e8f0] placeholder:text-[#7b8aa0] focus:outline-none focus:border-[#81e4c4] transition"

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-sm rounded-2xl px-7 py-8" style={{ background: "#111111", border: "1px solid #202020" }}>
        <div className="text-center mb-7">
          <img src="/logo.png" alt="El Jefe" className="h-8 mx-auto mb-5" />
          <h1 className="text-[20px] font-medium text-white">Welcome back</h1>
          <p className="text-[13px] text-[#94a3b8] mt-1">Sign in with your company email</p>
        </div>

        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label htmlFor="email" className="block text-[12px] text-[#94a3b8] mb-1.5">Email</label>
            <input id="email" type="email" autoComplete="email" placeholder="you@company.com"
              value={email} onChange={e => setEmail(e.target.value)} className={field} required />
          </div>
          <div>
            <label htmlFor="password" className="block text-[12px] text-[#94a3b8] mb-1.5">Password</label>
            <input id="password" type="password" autoComplete="current-password" placeholder="Your password"
              value={password} onChange={e => setPassword(e.target.value)} className={field} required />
          </div>
          {error && <p className="text-[13px] text-[#f87171]">{error}</p>}
          <button type="submit" disabled={loading}
            className="w-full bg-[#81e4c4] hover:bg-[#6dd4b4] text-black text-[14px] font-medium py-2.5 rounded-[10px] transition disabled:opacity-50">
            {loading ? "Signing in…" : "Sign in"}
          </button>
        </form>

        <p className="text-center text-[13px] text-[#94a3b8] mt-6">
          No account? <Link href="/signup" className="text-[#81e4c4] hover:opacity-80">Sign up free</Link>
        </p>
        <p className="text-center text-[11px] text-[#7b8aa0] mt-4">
          <Link href="/terms" className="hover:text-white transition">Terms</Link> · <Link href="/privacy" className="hover:text-white transition">Privacy</Link>
        </p>
      </div>
    </div>
  )
}
