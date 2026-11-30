/**
 * BuyBright Cart Context.
 * Syncs with the live FastAPI /cart API when authenticated as a customer.
 * All totals, delivery fees, and stock checks are owned by the server.
 */

import React, { createContext, useCallback, useContext, useEffect, useState, ReactNode } from 'react';
import type { Product, CartItem } from '../types';
import { useAuth } from './AuthContext';
import { useToast } from './ToastContext';
import { cartOrderService, type ServerCart } from '../services/cartOrderService';

interface CartContextType {
  cart: CartItem[];
  cartCount: number;
  cartTotal: number;
  subtotal: number;
  deliveryFeeTotal: number;
  sellerCount: number;
  isCartLoading: boolean;
  isCartOpen: boolean;
  openCart: () => void;
  closeCart: () => void;
  toggleCart: () => void;
  refreshCart: () => Promise<void>;
  addToCart: (product: Product, quantity?: number) => Promise<void>;
  updateQuantity: (productId: string, quantity: number) => Promise<void>;
  removeFromCart: (productId: string) => Promise<void>;
  clearCart: () => Promise<void>;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

const DEFAULT_IMAGE =
  'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=600&auto=format&fit=crop&q=80';

function mapServerCartToItems(serverCart: ServerCart): CartItem[] {
  return serverCart.items.map((it) => ({
    product: {
      id: String(it.product_id),
      brand: it.seller_name,
      name: it.product_name,
      category: '',
      price: Number(it.unit_price),
      is_bestseller: false,
      rating: 0,
      reviews_count: 0,
      image: it.image_url || DEFAULT_IMAGE,
      in_stock: it.stock > 0,
      stock_count: it.stock,
    } as Product,
    quantity: it.quantity,
  }));
}

function getApiErrorMessage(err: any, fallback: string): string {
  const detail = err?.response?.data?.detail;
  if (typeof detail === 'string' && detail.trim()) return detail;
  return err?.message || fallback;
}

export const CartProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const { isAuthenticated, user } = useAuth();
  const { showToast } = useToast();

  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartCount, setCartCount] = useState(0);
  const [subtotal, setSubtotal] = useState(0);
  const [deliveryFeeTotal, setDeliveryFeeTotal] = useState(0);
  const [cartTotal, setCartTotal] = useState(0);
  const [sellerCount, setSellerCount] = useState(0);
  const [isCartLoading, setIsCartLoading] = useState(false);
  const [isCartOpen, setIsCartOpen] = useState(false);

  const applyServerCart = useCallback((data: ServerCart) => {
    setCart(mapServerCartToItems(data));
    setCartCount(data.item_count);
    setSubtotal(Number(data.subtotal));
    setDeliveryFeeTotal(Number(data.delivery_fee_total));
    setCartTotal(Number(data.total_amount));
    setSellerCount(data.seller_count);
  }, []);

  const resetLocalState = useCallback(() => {
    setCart([]);
    setCartCount(0);
    setSubtotal(0);
    setDeliveryFeeTotal(0);
    setCartTotal(0);
    setSellerCount(0);
  }, []);

  const refreshCart = useCallback(async () => {
    if (!isAuthenticated || user?.role !== 'customer') {
      resetLocalState();
      return;
    }
    setIsCartLoading(true);
    try {
      const data = await cartOrderService.getCart();
      applyServerCart(data);
    } catch {
      // Keep current state cleanly on transient errors
    } finally {
      setIsCartLoading(false);
    }
  }, [isAuthenticated, user?.role, applyServerCart, resetLocalState]);

  useEffect(() => {
    refreshCart();
  }, [refreshCart]);

  const openCart = () => setIsCartOpen(true);
  const closeCart = () => setIsCartOpen(false);
  const toggleCart = () => setIsCartOpen((prev) => !prev);

  const ensureCustomer = (): boolean => {
    if (!isAuthenticated) {
      showToast('Please sign in as a customer to manage your cart.', 'warning', 'Sign In Required');
      return false;
    }
    if (user?.role !== 'customer') {
      showToast('Only customer accounts can use the shopping cart.', 'warning', 'Customer Account Required');
      return false;
    }
    return true;
  };

  const addToCart = async (product: Product, quantity = 1) => {
    if (!ensureCustomer()) return;
    try {
      const data = await cartOrderService.addItem(Number(product.id), quantity);
      applyServerCart(data);
      showToast(`Added "${product.name.slice(0, 32)}" to your cart.`, 'success', 'Cart Updated');
    } catch (err: any) {
      showToast(getApiErrorMessage(err, 'Could not add item to cart.'), 'danger', 'Cart Error');
    }
  };

  const updateQuantity = async (productId: string, quantity: number) => {
    if (!ensureCustomer()) return;
    try {
      const data = await cartOrderService.updateItem(Number(productId), Math.max(0, quantity));
      applyServerCart(data);
    } catch (err: any) {
      showToast(getApiErrorMessage(err, 'Could not update quantity.'), 'danger', 'Cart Error');
    }
  };

  const removeFromCart = async (productId: string) => {
    if (!ensureCustomer()) return;
    try {
      const data = await cartOrderService.removeItem(Number(productId));
      applyServerCart(data);
      showToast('Item removed from cart.', 'info');
    } catch (err: any) {
      showToast(getApiErrorMessage(err, 'Could not remove item.'), 'danger', 'Cart Error');
    }
  };

  const clearCart = async () => {
    if (!ensureCustomer()) return;
    try {
      await cartOrderService.clearCart();
      resetLocalState();
      showToast('Cart cleared.', 'info');
    } catch (err: any) {
      showToast(getApiErrorMessage(err, 'Could not clear cart.'), 'danger', 'Cart Error');
    }
  };

  return (
    <CartContext.Provider
      value={{
        cart,
        cartCount,
        cartTotal,
        subtotal,
        deliveryFeeTotal,
        sellerCount,
        isCartLoading,
        isCartOpen,
        openCart,
        closeCart,
        toggleCart,
        refreshCart,
        addToCart,
        updateQuantity,
        removeFromCart,
        clearCart,
      }}
    >
      {children}
    </CartContext.Provider>
  );
};

export const useCart = (): CartContextType => {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return context;
};
