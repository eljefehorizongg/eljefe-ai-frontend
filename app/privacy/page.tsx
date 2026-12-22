import type { Metadata } from "next"
import LegalDocument from "@/components/LegalDocument"
import { PRIVACY_BLOCKS } from "@/lib/legalPrivacy"

export const metadata: Metadata = { title: "Privacy Policy · El Jefe AI" }

export default function PrivacyPage() {
  return (
    <LegalDocument
      title="Privacy Policy"
      intro="This is Part B of the El Jefe AI terms: our Privacy Policy and Personal Information Collection Statement, published by Horizon Recruitment Group Limited, a company incorporated in Hong Kong."
      blocks={PRIVACY_BLOCKS}
      otherHref="/terms"
      otherLabel="Read the Terms of Service (Part A and Annexure A)."
    />
  )
}
