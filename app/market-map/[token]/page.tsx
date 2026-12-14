import { Suspense } from "react"
import MarketMapView from "./MarketMapView"

export default function MarketMapSharePage({ params }: { params: { token: string } }) {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-[#111111] flex items-center justify-center">
        <span className="w-1.5 h-1.5 rounded-full bg-[#81e4c4] animate-pulse" />
      </div>
    }>
      <MarketMapView token={params.token} />
    </Suspense>
  )
}
