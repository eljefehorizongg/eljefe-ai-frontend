import { Suspense } from "react"
import { redirect } from "next/navigation"
import CandidateProfile from "./CandidateProfile"

export default async function CandidatePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id || "")
  if (!isUuid) redirect("/dashboard")

  return (
    <Suspense fallback={
      <div className="min-h-screen bg-[#111111] flex items-center justify-center">
        <span className="w-1.5 h-1.5 rounded-full bg-[#81e4c4] animate-pulse" />
      </div>
    }>
      <CandidateProfile id={id} />
    </Suspense>
  )
}
