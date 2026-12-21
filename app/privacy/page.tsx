import type { Metadata } from "next"
import LegalPage, { type LegalSection } from "@/components/LegalPage"
import { LEGAL } from "@/lib/legal"

export const metadata: Metadata = { title: "Privacy Policy · El Jefe AI" }

const sections: LegalSection[] = [
  {
    heading: "Who is responsible",
    body: (
      <p>
        <strong>{LEGAL.company}</strong> operates {LEGAL.product}. For your own account details we decide how they are used. For the CVs
        and candidate information you upload, <strong>you</strong> decide why and how it is used and we process it on your behalf,
        only to provide the service.
      </p>
    ),
  },
  {
    heading: "What we collect",
    body: (
      <ul>
        <li><strong>Account details:</strong> your work email address and password (stored securely by our sign-in provider, never in readable form).</li>
        <li><strong>Your content:</strong> job descriptions, CVs and the personal details in them, notes, contact details, project settings, feedback from hiring managers, and the scores and summaries we generate.</li>
        <li><strong>Usage information:</strong> your credit balance and activity, such as screenings and shared links, so we can run billing and the service.</li>
        <li><strong>Payments:</strong> handled by Stripe. We receive confirmation of a payment and the plan or pack bought, not your full card number.</li>
        <li><strong>Messages to us:</strong> emails you send to our support address.</li>
      </ul>
    ),
  },
  {
    heading: "How we use it",
    body: (
      <ul>
        <li>to provide, secure and improve the service, including screening CVs and drafting messages;</li>
        <li>to manage your account, credits, plans and payments;</li>
        <li>to send service emails such as sign-up confirmation and security notices;</li>
        <li>to answer your questions and fix problems;</li>
        <li>to meet our legal duties.</li>
      </ul>
    ),
  },
  {
    heading: "AI processing",
    body: (
      <p>
        To screen a CV or write a draft, the relevant text is sent to Anthropic&apos;s Claude API. Anthropic&apos;s commercial terms state
        that content sent through its API is not used to train its models. We send only what is needed for the task. The output is
        stored in your account so you can see it again.
      </p>
    ),
  },
  {
    heading: "Who else handles data",
    body: (
      <>
        <p>We use trusted providers to run the service, and they handle data only for that purpose:</p>
        <ul>
          <li><strong>Supabase</strong>: database and sign-in</li>
          <li><strong>Railway</strong> and <strong>Vercel</strong>: hosting of the service and website</li>
          <li><strong>Anthropic</strong>: AI processing</li>
          <li><strong>Stripe</strong>: payments</li>
          <li><strong>Resend</strong>: sending service emails</li>
        </ul>
        <p>
          Some of these providers process data outside Hong Kong. We do not sell personal data or share it for advertising, and one
          customer&apos;s content is never shown to another.
        </p>
      </>
    ),
  },
  {
    heading: "Shared links",
    body: (
      <p>
        When you share a shortlist with a hiring manager, anyone with that link can see the candidate details you chose to include
        until the link expires. If a hiring manager leaves a comment or decision, we store it with your project.
      </p>
    ),
  },
  {
    heading: "Candidates’ data",
    body: (
      <p>
        If you are a candidate and want to see, correct or delete data about you, please contact the recruiter who has it, since they
        decide how it is used. You can also email <a href={`mailto:${LEGAL.contactEmail}`}>{LEGAL.contactEmail}</a> and we will pass
        your request to the right customer or help directly where we can.
      </p>
    ),
  },
  {
    heading: "How long we keep it",
    body: (
      <p>
        We keep your account and content while your account is open. You can delete projects and candidates yourself. If you ask us to
        close your account, we delete your content within a reasonable period afterwards, except where we must keep something to meet a
        legal duty (for example payment records).
      </p>
    ),
  },
  {
    heading: "Security",
    body: (
      <p>
        Data travels over encrypted connections. Each account&apos;s content is kept separate, and access to it requires signing in. No
        online service is completely secure, so please use a strong password and tell us at once if you suspect a problem.
      </p>
    ),
  },
  {
    heading: "Cookies and similar storage",
    body: (
      <p>
        We use only the storage needed to keep you signed in and to remember small choices, such as a dismissed banner. We do not use
        advertising or tracking cookies.
      </p>
    ),
  },
  {
    heading: "Your rights",
    body: (
      <p>
        Under the Personal Data (Privacy) Ordinance of Hong Kong, and other laws that apply to you, you can ask to see, correct or delete
        your personal data. Email <a href={`mailto:${LEGAL.contactEmail}`}>{LEGAL.contactEmail}</a>. We may need to confirm who you are first.
      </p>
    ),
  },
  {
    heading: "Who the service is for",
    body: <p>{LEGAL.product} is for business use by adults. It is not meant for children.</p>,
  },
  {
    heading: "Changes to this policy",
    body: (
      <p>
        We may update this policy. If a change is significant we will tell you in the app or by email. The date at the top shows when it
        was last changed.
      </p>
    ),
  },
]

export default function PrivacyPage() {
  return (
    <LegalPage
      title="Privacy Policy"
      intro={`This explains what personal data ${LEGAL.product} collects, why, and who can see it. We keep it short and plain on purpose.`}
      sections={sections}
    />
  )
}
