import { apiClient } from './api';
import type { ServerSellerOrder } from './cartOrderService';

const BASE_URL = import.meta.env?.VITE_API_URL || '';

export interface SellerProfile {
  id: number;
  user_id: number;
  business_name: string;
  contact_phone: string | null;
  description: string | null;
  status: 'pending' | 'approved' | 'suspended' | 'expired';
  approved_at: string | null;
}

export interface SellerProduct {
  id: number;
  seller_id: number;
  category_id: number;
  name: string;
  description: string | null;
  price: string | number;
  stock: number;
  image_url: string | null;
  is_active: boolean;
  created_at: string;
  category: { id: number; name: string; slug: string };
  seller: { id: number; business_name: string };
}

export interface SellerEarnings {
  seller_id: number;
  business_name: string;
  total_orders: number;
  gross_subtotal: string | number;
  total_commission: string | number;
  net_earnings: string | number;
}

export interface AdminSeller {
  id: number;
  user_id: number;
  business_name: string;
  contact_phone: string | null;
  description: string | null;
  status: 'pending' | 'approved' | 'suspended' | 'expired';
  approved_by_id: number | null;
  approved_at: string | null;
  created_at: string;
}

export interface PlatformSetting {
  key: string;
  value: string;
  value_type: string;
  description: string | null;
  updated_at: string;
}

export interface AdminDashboard {
  total_users: number;
  total_customers: number;
  total_sellers: number;
  pending_sellers: number;
  approved_sellers: number;
  total_products: number;
  total_orders: number;
  paid_orders: number;
  gross_gmv: string | number;
  platform_commission_revenue: string | number;
  revenue_rule: string;
}

export interface WalletTransaction {
  id: number;
  tx_type: string;
  points_delta: number;
  cash_delta: string | number;
  reference_type: string | null;
  reference_id: number | null;
  description: string | null;
  created_at: string;
}

export interface WalletSummary {
  points_balance: number;
  cash_balance: string | number;
  point_value: string | number;
  points_redeem_cap_percent: number;
  transactions: WalletTransaction[];
}

export interface SellerPayout {
  id: number;
  seller_id: number;
  business_name: string;
  amount: string | number;
  status: 'pending' | 'approved' | 'rejected';
  notes: string | null;
  reviewed_by_id: number | null;
  reviewed_at: string | null;
  created_at: string;
}

export interface SellerPayoutsSummary {
  available_balance: string | number;
  payouts: SellerPayout[];
}

export const sellerAdminService = {
  // ── Seller ──
  async getSellerProfile(): Promise<SellerProfile> {
    const res = await apiClient.get<SellerProfile>('/seller/profile', { baseURL: BASE_URL });
    return res.data;
  },

  async applySellerProfile(data: {
    business_name: string;
    contact_phone?: string;
    description?: string;
  }): Promise<SellerProfile> {
    const res = await apiClient.post<SellerProfile>('/seller/profile', data, { baseURL: BASE_URL });
    return res.data;
  },

  async listSellerProducts(): Promise<SellerProduct[]> {
    const res = await apiClient.get<SellerProduct[]>('/seller/products', { baseURL: BASE_URL });
    return res.data;
  },

  async createSellerProduct(data: {
    category_id: number;
    name: string;
    description?: string;
    price: string | number;
    stock: number;
    image_url?: string;
  }): Promise<SellerProduct> {
    const res = await apiClient.post<SellerProduct>('/seller/products', data, { baseURL: BASE_URL });
    return res.data;
  },

  async updateSellerProduct(
    productId: number,
    data: Partial<{
      category_id: number;
      name: string;
      description: string;
      price: string | number;
      stock: number;
      image_url: string;
      is_active: boolean;
    }>
  ): Promise<SellerProduct> {
    const res = await apiClient.patch<SellerProduct>(`/seller/products/${productId}`, data, {
      baseURL: BASE_URL,
    });
    return res.data;
  },

  async deactivateSellerProduct(productId: number): Promise<void> {
    await apiClient.delete(`/seller/products/${productId}`, { baseURL: BASE_URL });
  },

  async listSellerOrders(): Promise<ServerSellerOrder[]> {
    const res = await apiClient.get<ServerSellerOrder[]>('/seller/orders', { baseURL: BASE_URL });
    return res.data;
  },

  async updateSellerOrderStatus(
    sellerOrderId: number,
    status: 'placed' | 'packed' | 'shipped' | 'delivered'
  ): Promise<ServerSellerOrder> {
    const res = await apiClient.patch<ServerSellerOrder>(
      `/seller/orders/${sellerOrderId}/status`,
      { status },
      { baseURL: BASE_URL }
    );
    return res.data;
  },

  async getSellerEarnings(): Promise<SellerEarnings> {
    const res = await apiClient.get<SellerEarnings>('/seller/earnings', { baseURL: BASE_URL });
    return res.data;
  },

  // ── Admin ──
  async listAdminSellers(statusFilter?: string): Promise<AdminSeller[]> {
    const params = statusFilter ? { status: statusFilter } : undefined;
    const res = await apiClient.get<AdminSeller[]>('/admin/sellers', {
      baseURL: BASE_URL,
      params,
    });
    return res.data;
  },

  async approveSeller(sellerId: number): Promise<AdminSeller> {
    const res = await apiClient.post<AdminSeller>(`/admin/sellers/${sellerId}/approve`, {}, {
      baseURL: BASE_URL,
    });
    return res.data;
  },

  async suspendSeller(sellerId: number): Promise<AdminSeller> {
    const res = await apiClient.post<AdminSeller>(`/admin/sellers/${sellerId}/suspend`, {}, {
      baseURL: BASE_URL,
    });
    return res.data;
  },

  async listSettings(): Promise<PlatformSetting[]> {
    const res = await apiClient.get<PlatformSetting[]>('/admin/settings', { baseURL: BASE_URL });
    return res.data;
  },

  async updateSetting(key: string, value: string): Promise<PlatformSetting> {
    const res = await apiClient.put<PlatformSetting>(
      `/admin/settings/${key}`,
      { value },
      { baseURL: BASE_URL }
    );
    return res.data;
  },

  async getAdminDashboard(): Promise<AdminDashboard> {
    const res = await apiClient.get<AdminDashboard>('/admin/dashboard', { baseURL: BASE_URL });
    return res.data;
  },

  // ── Wallet & Payouts ──
  async getWallet(): Promise<WalletSummary> {
    const res = await apiClient.get<WalletSummary>('/wallet', { baseURL: BASE_URL });
    return res.data;
  },

  async listSellerPayouts(): Promise<SellerPayoutsSummary> {
    const res = await apiClient.get<SellerPayoutsSummary>('/seller/payouts', { baseURL: BASE_URL });
    return res.data;
  },

  async requestSellerPayout(amount: string | number, notes?: string): Promise<SellerPayout> {
    const res = await apiClient.post<SellerPayout>(
      '/seller/payouts',
      { amount, notes },
      { baseURL: BASE_URL }
    );
    return res.data;
  },

  async listAdminPayouts(statusFilter?: string): Promise<SellerPayout[]> {
    const params = statusFilter ? { status: statusFilter } : undefined;
    const res = await apiClient.get<SellerPayout[]>('/admin/payouts', {
      baseURL: BASE_URL,
      params,
    });
    return res.data;
  },

  async approvePayout(payoutId: number): Promise<SellerPayout> {
    const res = await apiClient.post<SellerPayout>(`/admin/payouts/${payoutId}/approve`, {}, {
      baseURL: BASE_URL,
    });
    return res.data;
  },

  async rejectPayout(payoutId: number): Promise<SellerPayout> {
    const res = await apiClient.post<SellerPayout>(`/admin/payouts/${payoutId}/reject`, {}, {
      baseURL: BASE_URL,
    });
    return res.data;
  },
};
