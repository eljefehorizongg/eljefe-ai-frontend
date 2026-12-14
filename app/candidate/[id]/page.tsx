import { Suspense } from "react"
import CandidateProfile from "./CandidateProfile"

export default function CandidatePage({ params }: { params: { id: string } }) {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-[#111111] flex items-center justify-center">
        <span className="w-1.5 h-1.5 rounded-full bg-[#81e4c4] animate-pulse" />
      </div>
    }>
      <CandidateProfile id={params.id} />
    </Suspense>
  )
}
