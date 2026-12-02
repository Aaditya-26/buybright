/**
 * BuyBright Global Wishlist Context.
 * Syncs with PostgreSQL /wishlist API when logged in as customer, with guest localStorage cache.
 */

import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import type { Product } from '../types';
import { useAuth } from './AuthContext';
import { useToast } from './ToastContext';
import { communityService, type WishlistServerItem } from '../services/communityService';

interface WishlistContextType {
  wishlist: Product[];
  wishlistCount: number;
  isInWishlist: (productId: string) => boolean;
  addToWishlist: (product: Product) => void;
  removeFromWishlist: (productId: string) => void;
  toggleWishlist: (product: Product) => void;
  clearWishlist: () => void;
}

export const DEFAULT_WISHLIST_ITEMS: Product[] = [];
const WISHLIST_STORAGE_KEY = 'buybright_wishlist_v1';

const WishlistContext = createContext<WishlistContextType | undefined>(undefined);

function mapServerWishlistItem(item: WishlistServerItem): Product {
  return {
    id: String(item.product_id),
    name: item.product_name,
    brand: item.seller_name,
    category: item.category_slug,
    price: Number(item.price),
    image:
      item.image_url ||
      'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=600&auto=format&fit=crop&q=80',
    rating: 0,
    reviews_count: 0,
    is_bestseller: false,
    in_stock: item.stock > 0,
    stock_count: item.stock,
  };
}

export const WishlistProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const { isAuthenticated, user } = useAuth();
  const isCustomer = isAuthenticated && user?.role === 'customer';

  const [wishlist, setWishlist] = useState<Product[]>(() => {
    try {
      const stored = localStorage.getItem(WISHLIST_STORAGE_KEY);
      return stored ? JSON.parse(stored) : [];
    } catch {
      return [];
    }
  });

  const { showToast } = useToast();

  // Sync with backend whenever customer session becomes active
  useEffect(() => {
    if (!isCustomer) return;
    let active = true;
    communityService
      .listWishlist()
      .then((items) => {
        if (active) {
          setWishlist(items.map(mapServerWishlistItem));
        }
      })
      .catch(() => {
        // Keep current state if transient network failure
      });
    return () => {
      active = false;
    };
  }, [isCustomer, user?.id]);

  useEffect(() => {
    if (isCustomer) return;
    try {
      localStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify(wishlist));
    } catch {
      // Ignore storage errors
    }
  }, [wishlist, isCustomer]);

  const isInWishlist = (productId: string): boolean => {
    return wishlist.some((item) => String(item.id) === String(productId));
  };

  const addToWishlist = (product: Product) => {
    if (isInWishlist(product.id)) return;
    setWishlist((prev) => [product, ...prev]);

    if (isCustomer && /^\d+$/.test(String(product.id))) {
      communityService.addWishlist(product.id).catch(() => {
        // Revert optimistic update on failure
        setWishlist((prev) => prev.filter((p) => String(p.id) !== String(product.id)));
      });
    }
    showToast(
      `Added "${product.name.slice(0, 24)}..." to your wishlist.`,
      'success',
      'Saved to Wishlist'
    );
  };

  const removeFromWishlist = (productId: string) => {
    const previous = wishlist;
    setWishlist((prev) => prev.filter((item) => String(item.id) !== String(productId)));
    if (isCustomer && /^\d+$/.test(String(productId))) {
      communityService.removeWishlist(productId).catch(() => {
        setWishlist(previous);
      });
    }
    showToast('Item removed from your wishlist.', 'info');
  };

  const toggleWishlist = (product: Product) => {
    if (isInWishlist(product.id)) {
      removeFromWishlist(product.id);
    } else {
      addToWishlist(product);
    }
  };

  const clearWishlist = () => {
    const items = [...wishlist];
    setWishlist([]);
    if (isCustomer) {
      Promise.all(
        items
          .filter((i) => /^\d+$/.test(String(i.id)))
          .map((i) => communityService.removeWishlist(i.id).catch(() => undefined))
      );
    }
    showToast('Wishlist has been cleared.', 'info');
  };

  return (
    <WishlistContext.Provider
      value={{
        wishlist,
        wishlistCount: wishlist.length,
        isInWishlist,
        addToWishlist,
        removeFromWishlist,
        toggleWishlist,
        clearWishlist,
      }}
    >
      {children}
    </WishlistContext.Provider>
  );
};

export const useWishlist = (): WishlistContextType => {
  const context = useContext(WishlistContext);
  if (!context) {
    throw new Error('useWishlist must be used within a WishlistProvider');
  }
  return context;
};
