import type { Metadata } from "next"
import { Alata } from "next/font/google"
import "./globals.css"

const alata = Alata({ subsets: ["latin"], weight: "400", display: "swap", variable: "--font-alata" })

export const metadata: Metadata = {
  title: "El Jefe AI",
  description: "Your AI-powered candidate screening and talent database",
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className={`${alata.variable} ${alata.className} bg-gray-950 text-gray-100 min-h-screen`}>
        {children}
      </body>
    </html>
  )
}
