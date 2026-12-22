import type { ErrorEvent } from "@sentry/nextjs"

// Share and market-map links work for anyone holding the link, so the token in the URL is
// treated like a password and never sent to Sentry.
const TOKEN_PATHS = /\/(share|market-map)\/[^/?#\s"']+/g
const MAX_MESSAGE = 300

function redact(text: string): string {
  return text.replace(TOKEN_PATHS, "/$1/[redacted]")
}

// Sentry's defaults collect user details, cookies, headers, request bodies and variable values.
// Everything is switched off here so only the error and its stack trace are sent.
export const SENTRY_OPTIONS = {
  enabled: Boolean(process.env.NEXT_PUBLIC_SENTRY_DSN),
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
  tracesSampleRate: 0,
  maxBreadcrumbs: 0,
  dataCollection: {
    userInfo: false,
    cookies: false,
    httpHeaders: false,
    httpBodies: [] as [],
    urlQueryParams: false,
    graphQL: { document: false, variables: false },
    genAI: { inputs: false, outputs: false },
    mcp: { inputs: false, outputs: false },
    databaseQueryData: false,
    queues: false,
    stackFrameVariables: false,
    frameContextLines: 0,
  },
}

// Runs on every event before it leaves the app. Keeps the error type, message and stack trace
// and removes everything that could carry candidate or customer data: user details, cookies,
// headers, request bodies, query strings and breadcrumbs.
export function scrubEvent(event: ErrorEvent): ErrorEvent {
  delete event.user
  delete event.breadcrumbs
  delete event.extra

  if (event.request) {
    const scrubbed: NonNullable<ErrorEvent["request"]> = {}
    if (event.request.url) scrubbed.url = redact(event.request.url.split("?")[0])
    if (event.request.method) scrubbed.method = event.request.method
    event.request = scrubbed
  }
  if (event.transaction) event.transaction = redact(event.transaction)
  if (event.message) event.message = redact(event.message).slice(0, MAX_MESSAGE)
  for (const ex of event.exception?.values ?? []) {
    if (ex.value) ex.value = redact(ex.value).slice(0, MAX_MESSAGE)
  }
  return event
}
