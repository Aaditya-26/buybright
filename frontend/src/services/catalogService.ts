/**
 * BuyBright Marketplace Catalogue Service Layer.
 * Connects directly to the live FastAPI backend (/categories, /products, /products/{id}).
 */

import { apiClient } from './api';
import type { Category, Product, ShowcaseItem, ApiResponse, DashboardStats } from '../types';

const CATALOG_BASE_URL = import.meta.env?.VITE_API_URL || '';

const CATEGORY_ACCENTS = [
  'var(--color-cyan-teal)',
  'var(--color-coral-red)',
  'var(--color-golden-yellow)',
  'var(--color-teal-blue)',
];

const CATEGORY_IMAGES: Record<string, string> = {
  electronics: 'https://images.unsplash.com/photo-1498049794561-7780e7231661?w=600&auto=format&fit=crop&q=80',
  fashion: 'https://images.unsplash.com/photo-1445205170230-053b83016050?w=600&auto=format&fit=crop&q=80',
  'home-kitchen': 'https://images.unsplash.com/photo-1556911220-e15b29be8c8f?w=600&auto=format&fit=crop&q=80',
  beauty: 'https://images.unsplash.com/photo-1596462502278-27bfdc403348?w=600&auto=format&fit=crop&q=80',
  sports: 'https://images.unsplash.com/photo-1517838277536-f5f99be501cd?w=600&auto=format&fit=crop&q=80',
  books: 'https://images.unsplash.com/photo-1497633762265-9d179a990aa6?w=600&auto=format&fit=crop&q=80',
};

const DEFAULT_PRODUCT_IMAGE =
  'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=600&auto=format&fit=crop&q=80';

export interface BackendCategory {
  id: number;
  name: string;
  slug: string;
  description?: string | null;
  is_active: boolean;
  product_count?: number;
}

export interface BackendProduct {
  id: number;
  seller_id: number;
  category_id: number;
  name: string;
  description?: string | null;
  price: string | number;
  stock: number;
  image_url?: string | null;
  is_active: boolean;
  category?: { id: number; name: string; slug: string };
  seller?: { id: number; business_name: string };
  average_rating?: string | number;
  reviews_count?: number;
}

export interface BackendProductListResponse {
  items: BackendProduct[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}

function mapCategory(cat: BackendCategory, index: number): Category {
  const count = cat.product_count ?? 0;
  return {
    id: String(cat.id),
    title: cat.name,
    count: `${count} ${count === 1 ? 'Product' : 'Products'}`,
    item_num: String(index + 1).padStart(2, '0'),
    image: CATEGORY_IMAGES[cat.slug] || DEFAULT_PRODUCT_IMAGE,
    accent_color: CATEGORY_ACCENTS[index % CATEGORY_ACCENTS.length],
    slug: cat.slug,
  };
}

function mapProduct(p: BackendProduct): Product {
  return {
    id: String(p.id),
    brand: p.seller?.business_name || 'Verified Seller',
    name: p.name,
    category: p.category?.slug || String(p.category_id),
    price: Number(p.price),
    is_bestseller: false,
    rating: p.average_rating !== undefined ? Number(p.average_rating) : 0,
    reviews_count: p.reviews_count ?? 0,
    image: p.image_url || DEFAULT_PRODUCT_IMAGE,
    in_stock: p.stock > 0,
    description: p.description || undefined,
    stock_count: p.stock,
  } as Product;
}

export const catalogService = {
  /** Fetch all active categories from backend */
  async getCategories(): Promise<Category[]> {
    const res = await apiClient.get<BackendCategory[]>('/categories', {
      baseURL: CATALOG_BASE_URL,
    });
    const list = Array.isArray(res.data) ? res.data : [];
    return list.map(mapCategory);
  },

  /** Fetch products with optional category and search filters */
  async getFeaturedProducts(category?: string, search?: string): Promise<Product[]> {
    const params: Record<string, string | number> = { page_size: 100 };
    if (category && category !== 'all') params.category = category;
    if (search && search.trim()) params.search = search.trim();

    const res = await apiClient.get<BackendProductListResponse>('/products', {
      baseURL: CATALOG_BASE_URL,
      params,
    });
    const items = res.data?.items ?? [];
    return items.map(mapProduct);
  },

  /** Fetch newest products for secondary storefront sections */
  async getSuperendoProducts(): Promise<Product[]> {
    const res = await apiClient.get<BackendProductListResponse>('/products', {
      baseURL: CATALOG_BASE_URL,
      params: { sort: 'newest', page_size: 12 },
    });
    const items = res.data?.items ?? [];
    return items.map(mapProduct);
  },

  /** Showcase banners (managed by frontend promo props until backend CMS exists) */
  async getShowcaseItems(): Promise<ShowcaseItem[]> {
    return [];
  },

  /** Fetch product detail by ID */
  async getProductById(id: string): Promise<Product | null> {
    const res = await apiClient.get<BackendProduct>(`/products/${id}`, {
      baseURL: CATALOG_BASE_URL,
    });
    return res.data ? mapProduct(res.data) : null;
  },

  /** Fetch related products in the same category */
  async getRelatedProducts(category: string, currentId: string, limit: number = 8): Promise<Product[]> {
    const res = await apiClient.get<BackendProductListResponse>('/products', {
      baseURL: CATALOG_BASE_URL,
      params: { category, page_size: limit + 1 },
    });
    const items = (res.data?.items ?? []).map(mapProduct);
    return items.filter((p) => p.id !== currentId).slice(0, limit);
  },

  /** Admin Authentication */
  async loginAdmin(credentials: { username: string; password: string }): Promise<{ token?: string }> {
    const res = await apiClient.post<ApiResponse<{ token?: string }>>('/admin/login/', {
      email: credentials.username,
      password: credentials.password,
    });
    const token = res.data?.data?.token;
    if (!token) {
      throw new Error('Authentication failed: no token returned by server.');
    }
    return { token };
  },

  /** Admin Dashboard Statistics */
  async getDashboardStats(): Promise<DashboardStats> {
    const res = await apiClient.get<ApiResponse<DashboardStats>>('/admin/stats/');
    if (!res.data?.data) {
      throw new Error('Dashboard statistics unavailable from server.');
    }
    return res.data.data;
  },
};

// Aliases for backwards compatibility with any remaining template references
export const dentalService = catalogService;
export const buybrightService = catalogService;
export const ecommerceService = catalogService;
export default catalogService;
