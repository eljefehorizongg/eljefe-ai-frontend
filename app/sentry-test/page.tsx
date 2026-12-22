"use client"

// TEMPORARY: lets the owner confirm Sentry alerts arrive. Turned into a blank 404 once confirmed.
import * as Sentry from "@sentry/nextjs"
import { useState } from "react"
import { supabase } from "@/lib/supabase"

const API = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000"

export default function SentryTestPage() {
  const [status, setStatus] = useState<string>("")

  async function sendWebsiteError() {
    setStatus("Sending…")
    Sentry.captureException(new Error("Sentry test: website error (safe to ignore)"))
    await Sentry.flush(3000)
    setStatus("Website test error sent. It should appear in the javascript-nextjs project within a minute.")
  }

  async function sendApiError() {
    setStatus("Sending…")
    const { data } = await supabase.auth.getSession()
    const token = data.session?.access_token
    if (!token) {
      setStatus("Sign in first, then come back to this page.")
      return
    }
    const res = await fetch(`${API}/api/sentry-test`, { method: "POST", headers: { Authorization: `Bearer ${token}` } })
    setStatus(
      res.status === 500
        ? "API test error sent. It should appear in the eljefe-api project within a minute."
        : `Unexpected reply from the API (status ${res.status}).`
    )
  }

  const button: React.CSSProperties = {
    background: "#81e4c4", color: "#0a0a0a", border: "none", borderRadius: 8,
    padding: "10px 18px", fontSize: 14, fontWeight: 600, cursor: "pointer",
  }

  return (
    <div style={{ minHeight: "100vh", background: "#0a0a0a", color: "#ededed", padding: 32 }}>
      <div style={{ maxWidth: 520 }}>
        <h1 style={{ fontSize: 20, fontWeight: 600, margin: "0 0 8px" }}>Sentry test</h1>
        <p style={{ fontSize: 14, color: "#8a8a8a", lineHeight: 1.5, margin: "0 0 20px" }}>
          Each button sends one fake error to Sentry so you can see an alert arrive. No real data is included.
        </p>
        <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
          <button style={button} onClick={sendWebsiteError}>Send website test error</button>
          <button style={button} onClick={sendApiError}>Send API test error</button>
        </div>
        {status && <p style={{ fontSize: 14, marginTop: 20, lineHeight: 1.5 }}>{status}</p>}
      </div>
    </div>
  )
}
