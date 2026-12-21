"use client"
import { useEffect, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { supabase } from "@/lib/supabase"
import { getProjects, getCredits, getSubscription } from "@/lib/api"
import { isClosed } from "@/lib/projectStatus"
import { useAccountType } from "@/lib/accountType"
import { allowanceFor, planLabel } from "@/lib/plans"
import { Home, Inbox, Settings, FolderOpen, LogOut, ChevronUp } from "lucide-react"

interface Project { id: string; title: string; status?: string | null }

export default function AppSidebar({ active }: { active: "settings" | "cv-inbox" }) {
  const router = useRouter()
  const accountType = useAccountType() ?? "agency"
  const [projects, setProjects] = useState<Project[]>([])
  const [credits, setCredits] = useState<number>(0)
  const [plan, setPlan] = useState("")
  const [userName, setUserName] = useState("")
  const [userEmail, setUserEmail] = useState("")
  const [showUserMenu, setShowUserMenu] = useState(false)

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      const user = data.session?.user
      if (!user) return
      const meta = user.user_metadata
      const email = user.email || ""
      const emailFirst = email.split("@")[0].split(/\d/)[0]
      const capitalized = emailFirst.charAt(0).toUpperCase() + emailFirst.slice(1).toLowerCase()
      setUserName(meta?.full_name?.split(" ")[0] || meta?.name?.split(" ")[0] || capitalized || "there")
      setUserEmail(email)
    })
    getProjects().then((p: Project[] | null) => setProjects((p || []).filter(x => !isClosed(x)))).catch(() => {})
    getCredits().then(c => setCredits(c?.credits ?? 0)).catch(() => {})
    getSubscription().then(s => setPlan((s?.subscription_plan || "").toLowerCase())).catch(() => {})
  }, [])

  async function handleLogout() {
    await supabase.auth.signOut()
    router.replace("/login")
  }

  const allowance = allowanceFor(plan)
  const pct = allowance ? Math.max(0, Math.min(100, (credits / allowance) * 100)) : 0

  const navItem = (isActive: boolean) =>
    `relative flex items-center gap-2.5 px-3 py-2 rounded-lg text-[13px] transition ${
      isActive ? "text-white bg-[#161616]" : "text-[#94a3b8] hover:text-white hover:bg-[#161616]"}`

  return (
    <aside className="w-56 flex-shrink-0 bg-black border-r border-[#1a1a1a] flex flex-col fixed h-screen z-10">
      <div className="px-5 py-5 border-b border-[#1a1a1a]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo.png" alt="El Jefe AI" className="h-6" />
      </div>

      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        <Link href="/dashboard" className={navItem(false)}>
          <Home size={15} /> Home
        </Link>
        <Link href="/cv-inbox" className={navItem(active === "cv-inbox")}>
          {active === "cv-inbox" && <span className="absolute left-0 top-2 bottom-2 w-0.5 rounded-full bg-[#81e4c4]" />}
          <Inbox size={15} className={active === "cv-inbox" ? "text-[#81e4c4]" : ""} /> CV Inbox
        </Link>
        <Link href="/settings" className={navItem(active === "settings")}>
          {active === "settings" && <span className="absolute left-0 top-2 bottom-2 w-0.5 rounded-full bg-[#81e4c4]" />}
          <Settings size={15} className={active === "settings" ? "text-[#81e4c4]" : ""} /> Settings
        </Link>

        <div className="pt-4 pb-1 px-3">
          <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#7b8aa0]">Projects</span>
        </div>
        {projects.slice(0, 6).map(p => (
          <Link key={p.id} href={`/project/${p.id}`}
            className="flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-[12px] text-[#94a3b8] hover:text-white hover:bg-[#161616] transition truncate">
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
                  <p className="text-[12px] text-white truncate">{userName}</p>
                  <p className="text-[11px] text-[#94a3b8] truncate">{userEmail}</p>
                </div>
                <button onClick={() => { setShowUserMenu(false); handleLogout() }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 text-[12px] text-[#94a3b8] hover:text-[#f87171] hover:bg-[#1a1a1a] transition text-left">
                  <LogOut size={12} /> Log out
                </button>
              </div>
            </>
          )}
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
              <span>{accountType === "inhouse" ? "CVs" : "Credits"}</span>
              <span className="text-[#81e4c4] tabular-nums">{credits} left</span>
            </div>
            {allowance > 0 && (
              <div className="h-1 rounded-full mt-1.5 overflow-hidden" style={{ background: "#202020" }}>
                <div className="h-full" style={{ width: `${pct}%`, background: "#81e4c4" }} />
              </div>
            )}
          </button>
        </div>
      </div>
    </aside>
  )
}
