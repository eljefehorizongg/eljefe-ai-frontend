import MarketMapView from "./MarketMapView"

export default function MarketMapSharePage({ params }: { params: { token: string } }) {
  return <MarketMapView token={params.token} />
}
