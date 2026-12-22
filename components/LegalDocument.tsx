import Link from "next/link"
import { ArrowLeft } from "lucide-react"
import { LEGAL } from "@/lib/legal"

// One piece of a legal document. The text of a block may contain **bold** markers.
export type LegalBlock =
  | { k: "h1"; text: string }
  | { k: "h2"; text: string; id: string }
  | { k: "p"; text: string }
  | { k: "clause"; num: string; text: string; sub: boolean }
  | { k: "li"; text: string }
  | { k: "table"; head: string[]; rows: string[][] }

function Rich({ text }: { text: string }) {
  return (
    <>
      {text.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
        part.startsWith("**") ? <strong key={i}>{part.slice(2, -2)}</strong> : <span key={i}>{part}</span>
      )}
    </>
  )
}

type Group = LegalBlock | { k: "ul"; items: string[] }

// Consecutive list items become one bulleted list.
function group(blocks: LegalBlock[]): Group[] {
  const out: Group[] = []
  for (const b of blocks) {
    if (b.k === "li") {
      const last = out[out.length - 1]
      if (last && last.k === "ul") last.items.push(b.text)
      else out.push({ k: "ul", items: [b.text] })
    } else out.push(b)
  }
  return out
}

// Shared layout for the Terms of Service and the Privacy Policy.
export default function LegalDocument({
  title, intro, blocks, otherHref, otherLabel,
}: { title: string; intro: string; blocks: LegalBlock[]; otherHref: string; otherLabel: string }) {
  const toc = blocks.filter((b): b is Extract<LegalBlock, { k: "h1" | "h2" }> => b.k === "h1" || b.k === "h2")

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
        <p className="text-[13px] text-[#7b8aa0] mt-1.5">Version {LEGAL.termsVersion} · Effective {LEGAL.effective}</p>
        <p className="text-[15px] text-[#cbd5e1] leading-relaxed mt-6 max-w-[65ch]">{intro}</p>

        <nav aria-label="Contents" className="mt-8 rounded-[10px] border border-[#202020] bg-[#111111] p-5">
          <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#81e4c4] mb-3">Contents</p>
          <ul className="grid gap-x-8 gap-y-1.5 sm:grid-cols-2 text-[13px]">
            {toc.map(b =>
              b.k === "h1" ? (
                <li key={b.text} className="sm:col-span-2 mt-2 first:mt-0 text-white font-medium">{b.text}</li>
              ) : (
                <li key={b.id}>
                  <a href={`#${b.id}`} className="text-[#94a3b8] hover:text-white transition">{b.text}</a>
                </li>
              )
            )}
          </ul>
        </nav>

        <div className="mt-10 space-y-4 text-[14px] text-[#cbd5e1] leading-relaxed
          [&_a]:text-[#81e4c4] [&_a:hover]:opacity-80 [&_strong]:text-white [&_strong]:font-medium">
          {group(blocks).map((b, i) => {
            switch (b.k) {
              case "h1":
                return <h2 key={i} className="text-[22px] font-medium text-white tracking-tight pt-10 mt-6 border-t border-[#202020]">{b.text}</h2>
              case "h2":
                return <h3 key={i} id={b.id} className="scroll-mt-6 pt-5 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#81e4c4]">{b.text}</h3>
              case "p":
                return <p key={i} className="max-w-[68ch]"><Rich text={b.text} /></p>
              case "clause":
                return (
                  <div key={i} className={`flex gap-3 max-w-[68ch] ${b.sub ? "pl-9" : ""}`}>
                    <span className="w-9 flex-shrink-0 text-[#7b8aa0] tabular-nums">{b.num}</span>
                    <p className="flex-1"><Rich text={b.text} /></p>
                  </div>
                )
              case "ul":
                return (
                  <ul key={i} className="list-disc pl-5 space-y-1.5 max-w-[68ch]">
                    {b.items.map((t, j) => <li key={j}><Rich text={t} /></li>)}
                  </ul>
                )
              case "table":
                return (
                  <div key={i} className="overflow-x-auto rounded-[10px] border border-[#202020]">
                    <table className="w-full text-[13px] text-left">
                      <thead>
                        <tr className="bg-[#111111]">
                          {b.head.map(h => <th key={h} className="px-3.5 py-2.5 font-medium text-white align-top">{h}</th>)}
                        </tr>
                      </thead>
                      <tbody>
                        {b.rows.map((r, ri) => (
                          <tr key={ri} className="border-t border-[#202020]">
                            {r.map((c, ci) => <td key={ci} className={`px-3.5 py-2.5 align-top ${ci === 0 ? "text-white" : ""}`}>{c}</td>)}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )
            }
          })}
        </div>

        <p className="text-[13px] text-[#7b8aa0] mt-14 pt-6 border-t border-[#202020]">
          Questions? Email <a href={`mailto:${LEGAL.contactEmail}`} className="text-[#81e4c4]">{LEGAL.contactEmail}</a>.{" "}
          <Link href={otherHref} className="text-[#81e4c4]">{otherLabel}</Link>
        </p>
      </main>
    </div>
  )
}
