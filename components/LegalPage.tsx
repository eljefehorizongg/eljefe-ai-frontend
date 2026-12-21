import Link from "next/link"
import { ArrowLeft } from "lucide-react"
import { LEGAL } from "@/lib/legal"

export interface LegalSection {
  heading: string
  body: React.ReactNode
}

// Shared layout for the Terms of Service and Privacy Policy pages.
export default function LegalPage({ title, intro, sections }: { title: string; intro: string; sections: LegalSection[] }) {
  return (
    <div className="min-h-screen" style={{ background: "#0a0a0a" }}>
      <header className="border-b border-white/[0.05]">
        <div className="max-w-3xl mx-auto px-6 h-16 flex items-center justify-between">
          <Link href="/" aria-label="El Jefe home"><img src="/logo.png" alt="El Jefe" className="h-6" /></Link>
          <nav className="flex items-center gap-5 text-[13px]">
            <Link href="/terms" className="text-[#94a3b8] hover:text-white transition">Terms</Link>
            <Link href="/privacy" className="text-[#94a3b8] hover:text-white transition">Privacy</Link>
          </nav>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-6 py-12">
        <Link href="/signup" className="inline-flex items-center gap-1.5 text-[13px] text-[#94a3b8] hover:text-white transition mb-6">
          <ArrowLeft size={14} /> Back
        </Link>
        <h1 className="text-[30px] font-medium text-white tracking-tight">{title}</h1>
        <p className="text-[13px] text-[#7b8aa0] mt-1.5">Last updated {LEGAL.updated}</p>
        <p className="text-[15px] text-[#cbd5e1] leading-relaxed mt-6 max-w-[65ch]">{intro}</p>

        <div className="mt-10 space-y-9">
          {sections.map((s, i) => (
            <section key={s.heading}>
              <h2 className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#81e4c4] mb-2.5">{i + 1}. {s.heading}</h2>
              <div className="text-[14px] text-[#cbd5e1] leading-relaxed space-y-3 max-w-[65ch]
                [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:space-y-1.5 [&_a]:text-[#81e4c4] [&_a:hover]:opacity-80 [&_strong]:text-white [&_strong]:font-medium">
                {s.body}
              </div>
            </section>
          ))}
        </div>

        <p className="text-[13px] text-[#7b8aa0] mt-14 pt-6 border-t border-[#202020]">
          Questions about this page? Email <a href={`mailto:${LEGAL.contactEmail}`} className="text-[#81e4c4]">{LEGAL.contactEmail}</a>.
        </p>
      </main>
    </div>
  )
}
