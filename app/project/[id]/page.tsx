import { Suspense } from "react"
import ProjectContent from "./ProjectContent"

export default function Page() {
  return (
    <Suspense fallback={
      <div className="min-h-screen flex items-center justify-center bg-[#0d0d0d]">
        <div className="flex items-center gap-2 text-[#475569] text-sm">
          <span className="w-1.5 h-1.5 rounded-full bg-[#81e4c4] animate-pulse" />Loading
        </div>
      </div>
    }>
      <ProjectContent />
    </Suspense>
  )
}
