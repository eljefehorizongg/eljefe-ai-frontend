import type { Metadata } from "next"
import LegalDocument from "@/components/LegalDocument"
import { TERMS_BLOCKS } from "@/lib/legalTerms"

export const metadata: Metadata = { title: "Terms of Service · El Jefe AI" }

export default function TermsPage() {
  return (
    <LegalDocument
      title="Terms of Service"
      intro="El Jefe AI is a business-to-business software tool for recruitment professionals. It is not available to consumers. Please read these terms carefully before creating an account. By creating an account or using the service you agree to Part A and Annexure A (the Data Processing Terms). Part B, the Privacy Policy, explains how we handle personal data. Operator: Horizon Recruitment Group Limited, a company incorporated in Hong Kong. Governing law: Hong Kong SAR."
      blocks={TERMS_BLOCKS}
      otherHref="/privacy"
      otherLabel="Read the Privacy Policy (Part B)."
    />
  )
}
