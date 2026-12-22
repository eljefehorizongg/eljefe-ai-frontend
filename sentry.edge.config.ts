import * as Sentry from "@sentry/nextjs"
import { SENTRY_OPTIONS, scrubEvent } from "./lib/sentryScrub"

// Error alerts only. Does nothing until NEXT_PUBLIC_SENTRY_DSN is set.
Sentry.init({
  ...SENTRY_OPTIONS,
  beforeSend: scrubEvent,
})
