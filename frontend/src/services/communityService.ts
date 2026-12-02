import { apiClient } from './api';

const BASE_URL = import.meta.env?.VITE_API_URL || '';

export interface WishlistServerItem {
  id: number;
  product_id: number;
  product_name: string;
  price: string | number;
  stock: number;
  image_url: string | null;
  category_slug: string;
  seller_name: string;
  created_at: string;
}

export interface TicketMessageItem {
  id: number;
  ticket_id: number;
  sender_user_id: number | null;
  sender_role: string;
  message: string;
  created_at: string;
}

export interface SupportTicketItem {
  id: number;
  ticket_number: string;
  user_id: number | null;
  requester_name: string;
  requester_email: string;
  category: string;
  subject: string;
  status: 'open' | 'in_progress' | 'resolved' | 'closed';
  order_id: number | null;
  created_at: string;
  messages: TicketMessageItem[];
}

export interface OrderReturnItem {
  id: number;
  return_number: string;
  order_id: number;
  user_id: number;
  reason: string;
  notes: string | null;
  refund_amount: string | number;
  status: 'requested' | 'approved' | 'rejected' | 'refunded';
  created_at: string;
}

export interface SellerPlanItem {
  id: number;
  name: string;
  slug: string;
  monthly_price: string | number;
  commission_percent: string | number;
  max_products: number;
  description: string | null;
  is_active: boolean;
}

export interface PrimePlanItem {
  id: number;
  name: string;
  slug: string;
  price: string | number;
  duration_days: number;
  free_delivery: boolean;
  bonus_points_multiplier: number;
  description: string | null;
  is_active: boolean;
}

export interface SellerSubscriptionItem {
  id: number;
  seller_id: number;
  plan: SellerPlanItem;
  status: 'active' | 'expired' | 'cancelled';
  started_at: string;
  expires_at: string;
}

export interface PrimeSubscriptionItem {
  id: number;
  user_id: number;
  plan: PrimePlanItem;
  status: 'active' | 'expired' | 'cancelled';
  started_at: string;
  expires_at: string;
}

export interface CouponValidationResult {
  code: string;
  valid: boolean;
  discount_amount: string | number;
  message: string;
}

export const communityService = {
  async listWishlist(): Promise<WishlistServerItem[]> {
    const res = await apiClient.get<WishlistServerItem[]>('/wishlist', { baseURL: BASE_URL });
    return res.data;
  },

  async addWishlist(productId: number | string): Promise<WishlistServerItem> {
    const res = await apiClient.post<WishlistServerItem>(
      '/wishlist',
      { product_id: Number(productId) },
      { baseURL: BASE_URL }
    );
    return res.data;
  },

  async removeWishlist(productId: number | string): Promise<void> {
    await apiClient.delete(`/wishlist/${productId}`, { baseURL: BASE_URL });
  },

  async createTicket(payload: {
    requester_name: string;
    requester_email: string;
    category?: string;
    subject: string;
    message: string;
    order_id?: number;
  }): Promise<SupportTicketItem> {
    const res = await apiClient.post<SupportTicketItem>('/tickets', payload, {
      baseURL: BASE_URL,
    });
    return res.data;
  },

  async listMyTickets(): Promise<SupportTicketItem[]> {
    const res = await apiClient.get<SupportTicketItem[]>('/tickets', { baseURL: BASE_URL });
    return res.data;
  },

  async replyToTicket(ticketId: number, message: string): Promise<SupportTicketItem> {
    const res = await apiClient.post<SupportTicketItem>(
      `/tickets/${ticketId}/messages`,
      { message },
      { baseURL: BASE_URL }
    );
    return res.data;
  },

  async adminListTickets(statusFilter?: string): Promise<SupportTicketItem[]> {
    const res = await apiClient.get<SupportTicketItem[]>('/admin/tickets', {
      baseURL: BASE_URL,
      params: statusFilter ? { status: statusFilter } : undefined,
    });
    return res.data;
  },

  async adminUpdateTicketStatus(
    ticketId: number,
    status: 'open' | 'in_progress' | 'resolved' | 'closed'
  ): Promise<SupportTicketItem> {
    const res = await apiClient.patch<SupportTicketItem>(
      `/admin/tickets/${ticketId}`,
      { status },
      { baseURL: BASE_URL }
    );
    return res.data;
  },

  async requestOrderReturn(
    orderId: number,
    reason: string,
    notes?: string
  ): Promise<OrderReturnItem> {
    const res = await apiClient.post<OrderReturnItem>(
      `/orders/${orderId}/returns`,
      { reason, notes: notes || undefined },
      { baseURL: BASE_URL }
    );
    return res.data;
  },

  async listMyReturns(): Promise<OrderReturnItem[]> {
    const res = await apiClient.get<OrderReturnItem[]>('/orders/returns/mine', {
      baseURL: BASE_URL,
    });
    return res.data;
  },

  async listPlans(): Promise<{ seller_plans: SellerPlanItem[]; prime_plans: PrimePlanItem[] }> {
    const res = await apiClient.get<{ seller_plans: SellerPlanItem[]; prime_plans: PrimePlanItem[] }>(
      '/plans',
      { baseURL: BASE_URL }
    );
    return res.data;
  },

  async getSellerSubscription(): Promise<SellerSubscriptionItem | null> {
    const res = await apiClient.get<SellerSubscriptionItem | null>('/seller/subscription', {
      baseURL: BASE_URL,
    });
    return res.data;
  },

  async subscribeSellerPlan(planId: number): Promise<SellerSubscriptionItem> {
    const res = await apiClient.post<SellerSubscriptionItem>(
      '/seller/subscription',
      { plan_id: planId },
      { baseURL: BASE_URL }
    );
    return res.data;
  },

  async getPrimeSubscription(): Promise<PrimeSubscriptionItem | null> {
    const res = await apiClient.get<PrimeSubscriptionItem | null>('/prime/subscription', {
      baseURL: BASE_URL,
    });
    return res.data;
  },

  async subscribePrimePlan(planId: number): Promise<PrimeSubscriptionItem> {
    const res = await apiClient.post<PrimeSubscriptionItem>(
      '/prime/subscribe',
      { plan_id: planId },
      { baseURL: BASE_URL }
    );
    return res.data;
  },

  async validateCoupon(code: string, subtotal: number): Promise<CouponValidationResult> {
    const res = await apiClient.get<CouponValidationResult>('/coupons/validate', {
      baseURL: BASE_URL,
      params: { code, subtotal },
    });
    return res.data;
  },
};
