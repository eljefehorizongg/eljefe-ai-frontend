import { Suspense } from "react"
import SharePageContent from "./SharePageContent"

export const instant = false

export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-[#0d0d0d] flex items-center justify-center">
        <div className="flex items-center gap-2 text-[#475569] text-sm">
          <span className="w-1.5 h-1.5 rounded-full bg-[#81e4c4] animate-pulse" />Loading…
        </div>
      </div>
    }>
      <SharePageContent token={token} />
    </Suspense>
  )
}
