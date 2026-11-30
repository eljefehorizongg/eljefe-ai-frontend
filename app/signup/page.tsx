"use client"
import { useState } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { supabase } from "@/lib/supabase"

export default function Signup() {
  const router = useRouter()
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [error, setError] = useState("")
  const [loading, setLoading] = useState(false)
  const [done, setDone] = useState(false)

  async function handleSignup(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError("")
    const { error } = await supabase.auth.signUp({ email, password, options: { emailRedirectTo: `${window.location.origin}/dashboard` } })
    if (error) { setError(error.message); setLoading(false) }
    else setDone(true)
  }

  async function handleGoogle() {
    await supabase.auth.signInWithOAuth({ provider: "google", options: { redirectTo: `${window.location.origin}/dashboard` } })
  }

  if (done) return (
    <div className="min-h-screen flex items-center justify-center px-4">
      <div className="text-center max-w-sm">
        <div className="text-4xl mb-4">✉️</div>
        <h2 className="text-xl font-semibold text-[#e2e8f0] mb-2">Check your email</h2>
        <p className="text-[#94a3b8] text-sm">We sent a confirmation link to <strong className="text-[#e2e8f0]">{email}</strong>. Click it to activate your account and get your 50 free credits.</p>
      </div>
    </div>
  )

  return (
    <div className="min-h-screen flex items-center justify-center px-4">
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <img src="/logo.png" alt="El Jefe" className="h-8 mx-auto mb-3" />
          <p className="text-[#94a3b8] text-sm">Start free — 50 credits, no card required</p>
        </div>
        <form onSubmit={handleSignup} className="space-y-4">
          <input
            type="email" placeholder="Work email" value={email} onChange={e => setEmail(e.target.value)}
            className="w-full bg-[#2a2a2a] border border-[#3a3a3a] rounded-lg px-4 py-3 text-sm focus:outline-none focus:border-[#81e4c4] text-[#e2e8f0] placeholder:text-[#475569]"
            required
          />
          <input
            type="password" placeholder="Password (min 8 chars)" value={password} onChange={e => setPassword(e.target.value)}
            className="w-full bg-[#2a2a2a] border border-[#3a3a3a] rounded-lg px-4 py-3 text-sm focus:outline-none focus:border-[#81e4c4] text-[#e2e8f0] placeholder:text-[#475569]"
            minLength={8} required
          />
          {error && <p className="text-[#f87171] text-sm">{error}</p>}
          <button type="submit" disabled={loading}
            className="w-full bg-[#81e4c4] hover:bg-[#6dd4b4] text-black font-semibold py-3 rounded-lg text-sm transition disabled:opacity-50">
            {loading ? "Creating account…" : "Create free account"}
          </button>
        </form>
        <div className="my-4 flex items-center gap-3">
          <div className="flex-1 h-px bg-[#3a3a3a]" />
          <span className="text-[#475569] text-xs">or</span>
          <div className="flex-1 h-px bg-[#3a3a3a]" />
        </div>
        <button onClick={handleGoogle}
          className="w-full bg-[#2a2a2a] border border-[#3a3a3a] hover:border-[#81e4c4] text-[#e2e8f0] font-medium py-3 rounded-lg text-sm transition">
          Continue with Google
        </button>
        <p className="text-center text-[#94a3b8] text-sm mt-6">
          Already have an account? <Link href="/login" className="text-[#81e4c4] hover:opacity-80">Sign in</Link>
        </p>
      </div>
    </div>
  )
}
