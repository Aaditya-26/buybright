/**
 * BuyBright Formatting Utilities.
 * Standardizes currency, discount calculations, and text truncations across the app.
 */

export function formatCurrency(amount: number): string {
  return `INR ${amount.toLocaleString('en-IN')}`;
}

export function calculateDiscount(price: number, oldPrice?: number): string | null {
  if (!oldPrice || oldPrice <= price) return null;
  const pct = Math.round(((oldPrice - price) / oldPrice) * 100);
  return `-${pct}%`;
}

export function truncateText(text: string, maxLength: number = 32): string {
  if (text.length <= maxLength) return text;
  return `${text.slice(0, maxLength)}...`;
}

export function getProductExpiryDate(product: { expiry_date?: string }): string {
  return product.expiry_date || '';
}
