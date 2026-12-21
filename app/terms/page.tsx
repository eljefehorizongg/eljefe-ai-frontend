import type { Metadata } from "next"
import LegalPage, { type LegalSection } from "@/components/LegalPage"
import { LEGAL } from "@/lib/legal"

export const metadata: Metadata = { title: "Terms of Service · El Jefe AI" }

const sections: LegalSection[] = [
  {
    heading: "Who we are",
    body: (
      <p>
        {LEGAL.product} is operated by <strong>{LEGAL.company}</strong>, a company in Hong Kong (&ldquo;we&rdquo;, &ldquo;us&rdquo;).
        By creating an account or using the service you agree to these Terms. If you use it for your employer, you confirm you
        have authority to accept these Terms for them.
      </p>
    ),
  },
  {
    heading: "Your account",
    body: (
      <ul>
        <li>Sign up with your work email address. Personal email addresses are not accepted.</li>
        <li>Give accurate information and keep your password secure. You are responsible for activity on your account.</li>
        <li>An account is for one person. Do not share your login. Tell us straight away if you think it has been misused.</li>
      </ul>
    ),
  },
  {
    heading: "What the service does",
    body: (
      <p>
        {LEGAL.product} helps recruiters screen CVs against a job description, organise candidates and projects, draft messages and
        share shortlists with hiring managers. It is a tool to support your work, and we may improve or change it over time.
      </p>
    ),
  },
  {
    heading: "AI output and your decisions",
    body: (
      <>
        <p>
          Scores, grades, summaries, pitch points and drafts are produced by artificial intelligence. They can be incomplete or
          wrong. Check them against the candidate&apos;s CV before you rely on them.
        </p>
        <p>
          <strong>You make every hiring decision.</strong> Do not use the service to reject someone on its output alone. You are
          responsible for making sure your use complies with employment, equal opportunity and anti-discrimination laws.
        </p>
      </>
    ),
  },
  {
    heading: "Your content and candidate data",
    body: (
      <>
        <p>
          &ldquo;Your content&rdquo; means job descriptions, CVs, notes, contact details and anything else you upload or enter. You keep
          all rights in it. You give us permission to store and process it only to run the service for you, as described in our
          <a href="/privacy"> Privacy Policy</a>.
        </p>
        <p>
          CVs contain personal data about other people. You confirm that you are entitled to upload it, that you have told those
          people what you do with their data where the law requires, and that you will respond to their requests about it.
          For that data, you decide why and how it is used, and we process it on your behalf.
        </p>
      </>
    ),
  },
  {
    heading: "Acceptable use",
    body: (
      <>
        <p>Do not:</p>
        <ul>
          <li>use the service for anything unlawful, discriminatory or misleading;</li>
          <li>upload data you have no right to use, or data unrelated to recruitment;</li>
          <li>try to access another customer&apos;s data, probe or disrupt the service, or bypass its limits;</li>
          <li>copy, resell or reverse engineer the service, or use it to build a competing product;</li>
          <li>use automated tools to send requests in bulk without our written permission.</li>
        </ul>
      </>
    ),
  },
  {
    heading: "Credits, plans and payment",
    body: (
      <ul>
        <li>Actions such as screening a CV use credits. Your balance and the cost of each action are shown in the app.</li>
        <li>New accounts may receive free credits. They have no cash value and we may change or end that offer.</li>
        <li>Top-ups and monthly plans are paid through our payment provider, Stripe. We do not see or store your full card number.</li>
        <li>Prices are shown before you pay and may be changed for future purchases. You can cancel a monthly plan at any time; it then ends at the close of the period you have paid for.</li>
        <li>Purchased credits are not refundable, except where the law requires it or where we decide to as a gesture. If something went wrong with a charge, email us and we will look into it.</li>
      </ul>
    ),
  },
  {
    heading: "Shared links",
    body: (
      <p>
        When you share a shortlist, anyone who has the link can open it until it expires. Only send links to the people they are
        meant for. Hiring managers who use a link are not our customers; you are responsible for what you share with them.
      </p>
    ),
  },
  {
    heading: "Availability and changes",
    body: (
      <p>
        We work to keep the service running, but we do not promise it will always be available or error-free. Some features may be
        in beta. We may change, suspend or stop parts of the service, and we will give reasonable notice of changes that matter to you.
      </p>
    ),
  },
  {
    heading: "Our responsibility",
    body: (
      <>
        <p>
          The service is provided &ldquo;as is&rdquo;. To the extent the law allows, we are not liable for indirect or consequential
          loss, lost profits, lost placements or lost business, or for hiring decisions you make using the service.
        </p>
        <p>
          To the extent the law allows, our total liability to you for any claim is limited to the amount you paid us in the 12 months
          before the claim. Nothing in these Terms limits liability that cannot be limited by law, such as for fraud or for death or
          personal injury caused by negligence.
        </p>
      </>
    ),
  },
  {
    heading: "Ending your account",
    body: (
      <p>
        You can stop using the service at any time and ask us to delete your account and data. We may suspend or close an account that
        breaks these Terms or puts the service or other customers at risk. Sections that by their nature should continue will do so.
      </p>
    ),
  },
  {
    heading: "Changes to these Terms",
    body: (
      <p>
        We may update these Terms. If a change is significant we will tell you in the app or by email, and ask you to accept it.
        Using the service after a change means you accept the updated Terms.
      </p>
    ),
  },
  {
    heading: "Governing law",
    body: (
      <p>
        These Terms are governed by the laws of {LEGAL.jurisdiction}. The courts of {LEGAL.jurisdiction} have exclusive jurisdiction
        over any dispute about them or the service.
      </p>
    ),
  },
]

export default function TermsPage() {
  return (
    <LegalPage
      title="Terms of Service"
      intro={`These Terms are an agreement between you and ${LEGAL.company} about your use of ${LEGAL.product}. Please read them. They are written to be understood.`}
      sections={sections}
    />
  )
}
