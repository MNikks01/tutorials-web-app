import type { PricingModel } from '@docshub/shared'

/** Human-readable pricing label for an AI-tool card. `priceFrom` is in minor units (cents). */
export function pricingLabel(model: PricingModel, priceFrom?: number | null): string {
  switch (model) {
    case 'FREE':
      return 'Free'
    case 'FREEMIUM':
      return 'Freemium'
    case 'PAID':
      return priceFrom != null ? `From $${Math.round(priceFrom / 100)}/mo` : 'Paid'
  }
}

/** Title-case a SCREAMING_SNAKE enum value for display (e.g. CHATBOTS → Chatbots). */
export function titleCase(value: string): string {
  return value
    .toLowerCase()
    .split('_')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ')
}
