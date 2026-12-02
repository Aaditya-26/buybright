/**
 * BuyBright Global Application Constants.
 */

export const APP_CONFIG = {
  name: 'BuyBright',
  tagline: "India's Smart Multi-Seller Marketplace",
  freeShippingThreshold: 499,
  supportPhone: '+91 98765 43210',
  supportEmail: 'support@buybright.com',
  b2bInvoicingEnabled: true,
} as const;

export const CATEGORY_SLUGS = [
  'electronics',
  'fashion',
  'home-kitchen',
  'beauty',
  'sports',
  'books',
] as const;
