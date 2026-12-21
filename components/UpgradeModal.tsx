"use client"
import { useEffect } from "react"
import { useRouter } from "next/navigation"
import { Lock } from "lucide-react"
import { useAccountType, type Feature } from "@/lib/accountType"

const NAMES: Record<Feature, string> = { format_cv: "Format CV", market_map: "Market Map" }

// Shown when someone without a monthly plan opens a feature that needs one.
export default function UpgradeModal({ feature, onClose }: { feature: Feature | null; onClose: () => void }) {
  const router = useRouter()
  const inhouse = useAccountType() === "inhouse"

  useEffect(() => {
    if (!feature) return
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose() }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [feature, onClose])

  if (!feature) return null
  const name = NAMES[feature]
  const plan = inhouse ? "inhouse_solo" : "team"

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="upgrade-title">
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} />
      <div className="relative rounded-2xl p-6 w-full max-w-sm shadow-2xl" style={{ background: "#161616", border: "1px solid #2a2a2a" }}>
        <div className="w-9 h-9 rounded-full flex items-center justify-center mb-4" style={{ background: "#0d2e22", border: "1px solid #1a5c40", color: "#81e4c4" }}>
          <Lock size={16} />
        </div>
        <h2 id="upgrade-title" className="text-[16px] font-medium text-white">Upgrade to a monthly plan</h2>
        <p className="text-[13px] text-[#94a3b8] mt-2 leading-relaxed">
          To use {name}, you need a monthly plan. Free credits and credit top-ups don&apos;t include it.
        </p>
        <div className="flex gap-2 mt-5">
          <button onClick={() => router.push(`/dashboard?plan=${plan}`)}
            className="flex-1 bg-[#81e4c4] hover:bg-[#6dd4b4] text-black text-[13px] font-medium py-2.5 rounded-[10px] transition">
            View plans
          </button>
          <button onClick={onClose}
            className="px-4 text-[13px] text-[#cbd5e1] hover:text-white border border-[#262626] hover:border-[#3a3a3a] rounded-[10px] transition">
            Not now
          </button>
        </div>
      </div>
    </div>
  )
}
