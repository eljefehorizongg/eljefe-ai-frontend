"use client"

import * as Sentry from "@sentry/nextjs"
import { useEffect } from "react"

// Last-resort screen if the whole page crashes. Reports the crash and offers a reload.
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    Sentry.captureException(error)
  }, [error])

  return (
    <html lang="en">
      <body style={{ margin: 0, background: "#0a0a0a", color: "#ededed", fontFamily: "system-ui, sans-serif" }}>
        <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", padding: 24 }}>
          <div style={{ maxWidth: 420, textAlign: "center" }}>
            <h1 style={{ fontSize: 20, fontWeight: 600, margin: "0 0 8px" }}>Something went wrong</h1>
            <p style={{ fontSize: 14, color: "#8a8a8a", margin: "0 0 20px", lineHeight: 1.5 }}>
              The page hit an unexpected error. Your work is saved. Reload to try again, or email support@eljefe.tech if it keeps happening.
            </p>
            <button
              onClick={reset}
              style={{ background: "#81e4c4", color: "#0a0a0a", border: "none", borderRadius: 8, padding: "10px 18px", fontSize: 14, fontWeight: 600, cursor: "pointer" }}
            >
              Reload
            </button>
          </div>
        </div>
      </body>
    </html>
  )
}
