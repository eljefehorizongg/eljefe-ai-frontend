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

  async function handleGoogle() {
    await supabase.auth.signInWithOAuth({ provider: "google", options: { redirectTo: `${window.location.origin}/dashboard` } })
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-4">
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <img src="/logo.png" alt="El Jefe" className="h-8 mx-auto mb-3" />
          <p className="text-[#94a3b8] text-sm">Sign in to your account</p>
        </div>
        <form onSubmit={handleLogin} className="space-y-4">
          <input
            type="email" placeholder="Email" value={email} onChange={e => setEmail(e.target.value)}
            className="w-full bg-[#2a2a2a] border border-[#3a3a3a] rounded-lg px-4 py-3 text-sm focus:outline-none focus:border-[#81e4c4] text-[#e2e8f0] placeholder:text-[#475569]"
            required
          />
          <input
            type="password" placeholder="Password" value={password} onChange={e => setPassword(e.target.value)}
            className="w-full bg-[#2a2a2a] border border-[#3a3a3a] rounded-lg px-4 py-3 text-sm focus:outline-none focus:border-[#81e4c4] text-[#e2e8f0] placeholder:text-[#475569]"
            required
          />
          {error && <p className="text-[#f87171] text-sm">{error}</p>}
          <button type="submit" disabled={loading}
            className="w-full bg-[#81e4c4] hover:bg-[#6dd4b4] text-black font-semibold py-3 rounded-lg text-sm transition disabled:opacity-50">
            {loading ? "Signing in…" : "Sign in"}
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
          No account? <Link href="/signup" className="text-[#81e4c4] hover:opacity-80">Sign up free</Link>
        </p>
      </div>
    </div>
  )
}
