// Generated from the owner's Word document (version 2.1) with the agreed edits applied.
// Edit the wording here directly; the page components only render it.
import type { LegalBlock } from "@/components/LegalDocument"

export const PRIVACY_BLOCKS: LegalBlock[] = [
 {
  "k": "p",
  "text": "This policy explains what Personal Data El Jefe AI collects, why, and who can see it. It is written under the Personal Data (Privacy) Ordinance (Cap. 486) (**PDPO**) of Hong Kong. We have tried to keep it short and plain. Defined terms have the meaning given in Part A."
 },
 {
  "k": "h2",
  "text": "1. Who is responsible",
  "id": "p-1"
 },
 {
  "k": "p",
  "text": "Horizon Recruitment Group Limited, Rooms 1120 & 1122, 11/F, Leighton Centre, 77 Leighton Road, Causeway Bay, Hong Kong operates El Jefe AI. Email: support@eljefe.tech (marked for the attention of the Data Protection Officer)."
 },
 {
  "k": "p",
  "text": "We act in two different roles:"
 },
 {
  "k": "table",
  "head": [
   "Role",
   "Personal Data",
   "What this means"
  ],
  "rows": [
   [
    "Data user (we decide how it is used)",
    "Your Account details, usage and billing information, messages to us, and website and sign-in technical data.",
    "This policy applies directly. You can make requests to us under section 13."
   ],
   [
    "Data processor (the recruiter decides)",
    "CVs and other Candidate Data that recruiters and their organisations upload, including notes, scores and summaries about candidates.",
    "We process it only for the recruiter, who decides why and how it is used. Candidates should contact the recruiter (section 9)."
   ]
  ]
 },
 {
  "k": "h2",
  "text": "2. What we collect, and why we need it",
  "id": "p-2"
 },
 {
  "k": "table",
  "head": [
   "Category",
   "Examples",
   "Source"
  ],
  "rows": [
   [
    "Account details",
    "Work email address, name, organisation and password. Passwords are handled by our sign-in provider and are never stored in readable form.",
    "You"
   ],
   [
    "Customer Content (including Candidate Data)",
    "Job descriptions, CVs and the personal details in them, notes, contact details, project settings, feedback from Hiring Managers, and the scores and summaries we generate.",
    "You and your organisation; Hiring Managers"
   ],
   [
    "Usage information",
    "Credit balance and activity, such as screenings, drafts and Shared Links created; login times; IP address, browser and device type; error logs.",
    "Automatically"
   ],
   [
    "Payment information",
    "Confirmation of a payment and the plan or pack purchased. Card payments are handled by Stripe. We do not receive your full card number.",
    "You; Stripe"
   ],
   [
    "Hiring Manager information",
    "Name and email where you provide them, and comments or decisions entered.",
    "The recruiter; the Hiring Manager"
   ],
   [
    "Messages to us",
    "Emails to our support address and their content.",
    "You"
   ]
  ]
 },
 {
  "k": "p",
  "text": "Supplying a work email address and password is necessary to create an Account. If you do not supply them we cannot provide the Service. Other details are provided by you voluntarily, but some features will not work without them."
 },
 {
  "k": "h2",
  "text": "3. How we use Personal Data",
  "id": "p-3"
 },
 {
  "k": "p",
  "text": "We use Personal Data for these purposes, and for directly related purposes:"
 },
 {
  "k": "li",
  "text": "to provide, secure, support and improve the Service, including screening CVs and drafting messages for you;"
 },
 {
  "k": "li",
  "text": "to manage your Account, Credits, plans and payments, and to prevent fraud and misuse;"
 },
 {
  "k": "li",
  "text": "to send service emails such as sign-up confirmations, receipts and security notices;"
 },
 {
  "k": "li",
  "text": "to answer your questions and fix problems;"
 },
 {
  "k": "li",
  "text": "to compile statistics that do not identify any person; and"
 },
 {
  "k": "li",
  "text": "to meet our legal and regulatory obligations and to establish, exercise or defend legal claims."
 },
 {
  "k": "p",
  "text": "We will not use your Personal Data for direct marketing unless you have given your consent, as the PDPO requires, and you can withdraw that consent at any time at no charge. We do not sell Personal Data and do not use or share it for advertising."
 },
 {
  "k": "p",
  "text": "As a data processor, we use Candidate Data only to provide the Service to the recruiter and for no other purpose. We do not use it to train any AI model."
 },
 {
  "k": "h2",
  "text": "4. AI processing",
  "id": "p-4"
 },
 {
  "k": "p",
  "text": "To screen a CV or write a draft, the relevant text is sent to Anthropic’s Claude API. Under Anthropic’s commercial terms, content sent through the API is not used to train its models. Anthropic may keep inputs and outputs on its systems for a limited period, currently up to 30 days, or longer where it needs to enforce its usage policy or comply with the law. We send only what is needed for the task. The output is stored in your Account so you can see it again, and it is subject to the retention rules in section 10."
 },
 {
  "k": "p",
  "text": "AI Output can be wrong or biased, so it supports decisions and does not replace them. Our customers must apply human review and must not reject a candidate on AI Output alone (Terms, clause 5). We aim to follow the PCPD’s guidance on the ethical development and use of artificial intelligence. If you are a candidate and want a person to review a decision, please contact the recruiter."
 },
 {
  "k": "h2",
  "text": "5. Who else handles Personal Data",
  "id": "p-5"
 },
 {
  "k": "p",
  "text": "We use trusted providers to run the Service. Each handles Personal Data only for the purposes shown, under written terms that require them to protect it:"
 },
 {
  "k": "table",
  "head": [
   "Provider",
   "Purpose",
   "Where data may be processed"
  ],
  "rows": [
   [
    "Supabase",
    "Database and sign-in",
    "Australia (Sydney)"
   ],
   [
    "Railway",
    "Hosting of the application",
    "United States (West)"
   ],
   [
    "Vercel",
    "Hosting of the website",
    "United States, and a global network of edge servers"
   ],
   [
    "Anthropic",
    "AI processing (Claude API)",
    "United States"
   ],
   [
    "Stripe",
    "Payments. Stripe is also independently responsible for its own use of payment data under its privacy policy.",
    "United States and other countries where Stripe operates"
   ],
   [
    "Resend",
    "Sending service emails",
    "United States"
   ],
   [
    "Sentry",
    "Error monitoring. Receives technical error reports only (error type, a shortened message and a stack trace). It does not receive Candidate Data, account details, cookies or request contents.",
    "United States"
   ]
  ]
 },
 {
  "k": "p",
  "text": "We may also disclose Personal Data (a) to professional advisers, auditors and insurers under duties of confidentiality; (b) to courts, regulators and law enforcement where the law requires or permits; (c) to a buyer or successor in a business transaction, who must protect it on terms at least as protective as this policy; and (d) with your consent. One customer’s content is never shown to another customer. We do not sell Personal Data."
 },
 {
  "k": "h2",
  "text": "6. Transfers outside Hong Kong",
  "id": "p-6"
 },
 {
  "k": "p",
  "text": "Our providers process data outside Hong Kong, including in the places listed above. Section 33 of the PDPO, on cross-border transfers, is not yet in force, but we take reasonable steps, including contractual terms based on the PCPD’s recommended model clauses, so that data is protected to a standard comparable to the PDPO. Recruiters who use El Jefe AI are responsible for telling candidates about these transfers."
 },
 {
  "k": "h2",
  "text": "7. Shared Links",
  "id": "p-7"
 },
 {
  "k": "p",
  "text": "When a recruiter shares a shortlist with a Hiring Manager, anyone with that link can see the candidate details the recruiter chose to include until the link expires. A link expires 14 days after it is created, and a recruiter can ask us to disable it sooner. If a Hiring Manager leaves a comment or a decision, we store it with the recruiter’s project and the recruiter can see it. If you are a Hiring Manager and have questions about the data you see or enter, please contact the recruiter who sent you the link."
 },
 {
  "k": "h2",
  "text": "8. Security",
  "id": "p-8"
 },
 {
  "k": "p",
  "text": "Data travels over encrypted connections and is encrypted at rest by our providers. Each account’s content is kept separate and access to it requires signing in, and we limit internal access to those who need it. We keep our systems and providers under review. No online service is completely secure, so please use a strong password and tell us at once at support@eljefe.tech if you suspect a problem. If a breach affects Personal Data for which we are the data user and creates a real risk of harm, we will notify the PCPD and affected individuals as appropriate."
 },
 {
  "k": "h2",
  "text": "9. Candidates",
  "id": "p-9"
 },
 {
  "k": "p",
  "text": "If you are a candidate and want to see, correct or ask about the data held about you, please contact the recruiter or organisation that has it, because they decide how it is used. You can also email support@eljefe.tech. Where we can identify the relevant customer, we will pass your request to them within five business days. We cannot normally give you the data ourselves, because we hold it only on a customer’s behalf. We never contact candidates on our own account or use their data for our own purposes."
 },
 {
  "k": "h2",
  "text": "10. How long we keep Personal Data",
  "id": "p-10"
 },
 {
  "k": "table",
  "head": [
   "Data",
   "Retention"
  ],
  "rows": [
   [
    "Account details",
    "While your Account is open and for up to 90 days after it closes."
   ],
   [
    "Customer Content and Candidate Data",
    "Until the customer asks us to delete it, or for 30 days after the Account closes. Deleted items are removed from backups within 90 days."
   ],
   [
    "Usage and log information",
    "Up to 12 months."
   ],
   [
    "Payment and billing records",
    "Seven years after the transaction, as Hong Kong law requires business records to be kept."
   ],
   [
    "Support emails",
    "Up to two years after the matter is closed."
   ]
  ]
 },
 {
  "k": "p",
  "text": "We may keep data longer where the law requires or to deal with a legal claim, and then only for as long as needed."
 },
 {
  "k": "h2",
  "text": "11. Cookies and similar storage",
  "id": "p-11"
 },
 {
  "k": "p",
  "text": "We use only the storage needed to keep you signed in and to remember small choices, such as a dismissed banner. We do not use advertising or tracking cookies. If we introduce analytics or other optional cookies, we will update this policy and ask for your consent first."
 },
 {
  "k": "h2",
  "text": "12. Who the Service is for",
  "id": "p-12"
 },
 {
  "k": "p",
  "text": "El Jefe AI is for business use by adults. It is not meant for children, and we do not knowingly collect their data for our own purposes. The Service is currently offered for recruitment in the Asia-Pacific region and is not yet available for use in the European Union, the European Economic Area or the United Kingdom."
 },
 {
  "k": "h2",
  "text": "13. Your rights",
  "id": "p-13"
 },
 {
  "k": "p",
  "text": "Under the PDPO, and other laws that apply to you, you may:"
 },
 {
  "k": "li",
  "text": "ask whether we hold Personal Data about you and request a copy (a data access request), using the PCPD’s prescribed form where applicable;"
 },
 {
  "k": "li",
  "text": "ask us to correct data that is inaccurate;"
 },
 {
  "k": "li",
  "text": "ask about our policies and practices and the kinds of Personal Data we hold;"
 },
 {
  "k": "li",
  "text": "withdraw consent you have given, and opt out of direct marketing at any time; and"
 },
 {
  "k": "li",
  "text": "ask us to delete data we no longer need. We will do so unless we must keep it for a legal reason."
 },
 {
  "k": "p",
  "text": "Please email support@eljefe.tech. We may need to confirm who you are first. We will respond within 40 days of receiving a valid access or correction request, as the PDPO requires, and may charge a reasonable fee for copying that does not exceed the actual cost. We may refuse a request in the cases that the PDPO allows, and will tell you why. If you are not satisfied you may complain to the PCPD (www.pcpd.org.hk)."
 },
 {
  "k": "h2",
  "text": "14. Changes to this policy",
  "id": "p-14"
 },
 {
  "k": "p",
  "text": "We may update this policy. If a change is significant we will tell you in the app or by email before it takes effect. The effective date at the top shows when it was last changed."
 }
]
