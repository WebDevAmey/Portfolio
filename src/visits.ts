import { inject } from '@vercel/analytics'
import { injectSpeedInsights } from '@vercel/speed-insights'
/** Visitor counts and page speed, shown in the Vercel dashboard. */
if (import.meta.env.PROD) { inject(); injectSpeedInsights() }
