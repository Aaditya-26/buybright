import { apiClient } from './api';

const BASE_URL = import.meta.env?.VITE_API_URL || '';

export interface PriceHistoryPoint {
  id: number;
  product_id: number;
  old_price: string | number | null;
  new_price: string | number;
  reason: string | null;
  created_at: string;
}

export interface PriceAlertItem {
  id: number;
  product_id: number;
  product_name: string;
  current_price: string | number;
  target_price: string | number | null;
  is_active: boolean;
  last_triggered_at: string | null;
  created_at: string;
}

export interface ProductReviewItem {
  id: number;
  product_id: number;
  user_id: number;
  author_name: string;
  rating: number;
  title: string;
  comment: string;
  is_verified_purchase: boolean;
  created_at: string;
}

export interface ProductReviewsSummary {
  average_rating: string | number;
  review_count: number;
  rating_breakdown: Record<number, number>;
  reviews: ProductReviewItem[];
}

export interface StockMovementItem {
  id: number;
  product_id: number;
  product_name: string;
  delta: number;
  stock_after: number;
  movement_type: string;
  reference_type: string | null;
  reference_id: number | null;
  actor_user_id: number | null;
  note: string | null;
  created_at: string;
}

export interface AuditLogItem {
  id: number;
  actor_user_id: number | null;
  actor_email: string | null;
  action: string;
  entity_type: string;
  entity_id: string;
  details: string | null;
  created_at: string;
}

export const engagementService = {
  async getPriceHistory(productId: number | string): Promise<PriceHistoryPoint[]> {
    const res = await apiClient.get<PriceHistoryPoint[]>(`/products/${productId}/price-history`, {
      baseURL: BASE_URL,
    });
    return res.data;
  },

  async listPriceAlerts(): Promise<PriceAlertItem[]> {
    const res = await apiClient.get<PriceAlertItem[]>('/price-alerts', { baseURL: BASE_URL });
    return res.data;
  },

  async upsertPriceAlert(productId: number | string, targetPrice?: number): Promise<PriceAlertItem> {
    const res = await apiClient.post<PriceAlertItem>(
      '/price-alerts',
      { product_id: Number(productId), target_price: targetPrice ?? null },
      { baseURL: BASE_URL }
    );
    return res.data;
  },

  async deletePriceAlert(productId: number | string): Promise<void> {
    await apiClient.delete(`/price-alerts/${productId}`, { baseURL: BASE_URL });
  },

  async getProductReviews(productId: number | string): Promise<ProductReviewsSummary> {
    const res = await apiClient.get<ProductReviewsSummary>(`/products/${productId}/reviews`, {
      baseURL: BASE_URL,
    });
    return res.data;
  },

  async submitReview(
    productId: number | string,
    payload: { rating: number; title: string; comment: string }
  ): Promise<ProductReviewItem> {
    const res = await apiClient.post<ProductReviewItem>(
      `/products/${productId}/reviews`,
      payload,
      { baseURL: BASE_URL }
    );
    return res.data;
  },

  async listSellerStockMovements(productId?: number): Promise<StockMovementItem[]> {
    const res = await apiClient.get<StockMovementItem[]>('/seller/stock-movements', {
      baseURL: BASE_URL,
      params: productId ? { product_id: productId } : undefined,
    });
    return res.data;
  },

  async listAdminStockMovements(productId?: number): Promise<StockMovementItem[]> {
    const res = await apiClient.get<StockMovementItem[]>('/admin/stock-movements', {
      baseURL: BASE_URL,
      params: productId ? { product_id: productId } : undefined,
    });
    return res.data;
  },

  async listAdminAuditLogs(action?: string): Promise<AuditLogItem[]> {
    const res = await apiClient.get<AuditLogItem[]>('/admin/audit-logs', {
      baseURL: BASE_URL,
      params: action ? { action } : undefined,
    });
    return res.data;
  },
};
