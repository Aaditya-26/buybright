import { apiClient } from './api';

const BASE_URL = import.meta.env?.VITE_API_URL || '';

export interface ServerCartItem {
  id: number;
  product_id: number;
  product_name: string;
  seller_id: number;
  seller_name: string;
  unit_price: string | number;
  quantity: number;
  line_total: string | number;
  stock: number;
  image_url: string | null;
}

export interface ServerCart {
  items: ServerCartItem[];
  item_count: number;
  seller_count: number;
  subtotal: string | number;
  delivery_fee_per_seller: string | number;
  delivery_fee_total: string | number;
  total_amount: string | number;
}

export interface ServerOrderItem {
  id: number;
  product_id: number;
  product_name: string;
  unit_price: string | number;
  quantity: number;
  line_total: string | number;
}

export interface ServerSellerOrder {
  id: number;
  seller_id: number;
  seller_name: string;
  status: string;
  subtotal: string | number;
  delivery_fee: string | number;
  commission_percent: string | number;
  commission_amount: string | number;
  seller_earnings: string | number;
  items: ServerOrderItem[];
}

export interface ServerPaymentAttempt {
  id: number;
  order_id: number;
  user_id: number;
  method: string;
  provider: string;
  amount: string | number;
  status: 'initiated' | 'succeeded' | 'failed';
  gateway_ref: string;
  payment_reference?: string | null;
  failure_reason?: string | null;
  verified_at?: string | null;
  verification_token?: string | null;
  created_at: string;
}

export interface ServerOrder {
  id: number;
  user_id: number;
  idempotency_key: string;
  status: 'pending_payment' | 'paid' | 'cancelled';
  payment_method: string;
  payment_status: string;
  shipping_address: string;
  subtotal: string | number;
  delivery_fee_total: string | number;
  points_redeemed?: number;
  points_discount?: string | number;
  coupon_code?: string | null;
  coupon_discount?: string | number;
  total_amount: string | number;
  points_rate_snapshot: number;
  points_earned: number;
  created_at: string;
  seller_orders: ServerSellerOrder[];
  latest_payment_attempt?: ServerPaymentAttempt | null;
}

export const cartOrderService = {
  async getCart(): Promise<ServerCart> {
    const res = await apiClient.get<ServerCart>('/cart', { baseURL: BASE_URL });
    return res.data;
  },

  async addItem(productId: number, quantity: number = 1): Promise<ServerCart> {
    const res = await apiClient.post<ServerCart>(
      '/cart/items',
      { product_id: productId, quantity },
      { baseURL: BASE_URL }
    );
    return res.data;
  },

  async updateItem(productId: number, quantity: number): Promise<ServerCart> {
    const res = await apiClient.patch<ServerCart>(
      `/cart/items/${productId}`,
      { quantity },
      { baseURL: BASE_URL }
    );
    return res.data;
  },

  async removeItem(productId: number): Promise<ServerCart> {
    const res = await apiClient.delete<ServerCart>(`/cart/items/${productId}`, {
      baseURL: BASE_URL,
    });
    return res.data;
  },

  async clearCart(): Promise<void> {
    await apiClient.delete('/cart', { baseURL: BASE_URL });
  },

  async checkout(
    shippingAddress: string,
    paymentMethod: 'upi' | 'card' | 'cod',
    idempotencyKey: string,
    redeemPoints: number = 0,
    couponCode?: string
  ): Promise<ServerOrder> {
    const res = await apiClient.post<ServerOrder>(
      '/checkout',
      {
        shipping_address: shippingAddress,
        payment_method: paymentMethod,
        redeem_points: redeemPoints,
        coupon_code: couponCode?.trim() || undefined,
      },
      {
        baseURL: BASE_URL,
        headers: { 'Idempotency-Key': idempotencyKey },
      }
    );
    return res.data;
  },

  async listOrders(): Promise<ServerOrder[]> {
    const res = await apiClient.get<ServerOrder[]>('/orders', { baseURL: BASE_URL });
    return res.data;
  },

  async getOrder(orderId: number | string): Promise<ServerOrder> {
    const res = await apiClient.get<ServerOrder>(`/orders/${orderId}`, { baseURL: BASE_URL });
    return res.data;
  },

  async getPaymentAttempt(attemptId: number | string): Promise<ServerPaymentAttempt> {
    const res = await apiClient.get<ServerPaymentAttempt>(`/payments/${attemptId}`, {
      baseURL: BASE_URL,
    });
    return res.data;
  },

  async verifyPayment(
    attemptId: number | string,
    verificationToken: string,
    paymentReference?: string
  ): Promise<ServerPaymentAttempt> {
    const res = await apiClient.post<ServerPaymentAttempt>(
      `/payments/${attemptId}/verify`,
      {
        verification_token: verificationToken,
        payment_reference: paymentReference?.trim() || undefined,
      },
      { baseURL: BASE_URL }
    );
    return res.data;
  },

  async failPayment(
    attemptId: number | string,
    reason: string
  ): Promise<ServerPaymentAttempt> {
    const res = await apiClient.post<ServerPaymentAttempt>(
      `/payments/${attemptId}/fail`,
      { reason },
      { baseURL: BASE_URL }
    );
    return res.data;
  },
};
