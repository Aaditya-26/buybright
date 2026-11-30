/**
 * BuyBright Cart Drawer Component.
 * Displays server-fetched cart items, server-calculated subtotal and delivery fees,
 * and actions wired to /cart and /checkout.
 */

import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useCart } from '../../context/CartContext';
import { useAuth } from '../../context/AuthContext';

export const CartDrawer: React.FC = () => {
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();
  const {
    cart,
    cartCount,
    subtotal,
    deliveryFeeTotal,
    cartTotal,
    isCartOpen,
    closeCart,
    updateQuantity,
    removeFromCart,
    clearCart,
  } = useCart();

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isCartOpen) closeCart();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isCartOpen, closeCart]);

  useEffect(() => {
    document.body.style.overflow = isCartOpen ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [isCartOpen]);

  if (!isCartOpen) return null;

  return (
    <div className="cart-drawer-overlay" onClick={closeCart} role="dialog" aria-modal="true">
      <div className="cart-drawer-panel" onClick={(e) => e.stopPropagation()}>
        <div className="cart-drawer-header">
          <div className="cart-header-title">
            <i className="fa-solid fa-cart-shopping text-teal" />
            <h3>Shopping Cart</h3>
            <span className="cart-items-badge">{cartCount} items</span>
          </div>
          <button type="button" className="cart-close-btn" onClick={closeCart} aria-label="Close cart">
            <i className="fa-solid fa-xmark" />
          </button>
        </div>

        <div className="cart-drawer-body">
          {!isAuthenticated ? (
            <div className="cart-empty-state">
              <div className="empty-cart-icon">
                <i className="fa-solid fa-user-lock" />
              </div>
              <h4>Sign in to view your cart</h4>
              <p>Your cart is stored securely on your BuyBright account.</p>
              <button
                type="button"
                className="btn-continue-shopping"
                onClick={() => {
                  closeCart();
                  navigate('/login');
                }}
              >
                Sign In
              </button>
            </div>
          ) : cart.length === 0 ? (
            <div className="cart-empty-state">
              <div className="empty-cart-icon">
                <i className="fa-solid fa-basket-shopping" />
              </div>
              <h4>Your cart is currently empty</h4>
              <p>Explore our marketplace catalog and add items from verified sellers.</p>
              <button
                type="button"
                className="btn-continue-shopping"
                onClick={() => {
                  closeCart();
                  navigate('/shop');
                }}
              >
                Browse Catalog
              </button>
            </div>
          ) : (
            <div className="cart-items-list">
              {cart.map(({ product, quantity }) => (
                <div key={product.id} className="cart-item-row">
                  <div className="cart-item-img">
                    <img src={product.image} alt={product.name} />
                  </div>
                  <div className="cart-item-info">
                    <span className="cart-item-brand">{product.brand}</span>
                    <h4 className="cart-item-title">{product.name}</h4>
                    <div className="cart-item-pricing">
                      <span className="cart-item-unit-price">
                        INR {product.price.toLocaleString('en-IN')}
                      </span>
                      <span className="cart-item-line-total">
                        Line: INR {(product.price * quantity).toLocaleString('en-IN')}
                      </span>
                    </div>
                    <div className="cart-item-controls">
                      <div className="cart-qty-picker">
                        <button
                          type="button"
                          onClick={() => updateQuantity(product.id, quantity - 1)}
                          aria-label="Decrease quantity"
                        >
                          -
                        </button>
                        <span>{quantity}</span>
                        <button
                          type="button"
                          onClick={() => updateQuantity(product.id, quantity + 1)}
                          aria-label="Increase quantity"
                        >
                          +
                        </button>
                      </div>
                      <button
                        type="button"
                        className="btn-remove-item"
                        onClick={() => removeFromCart(product.id)}
                        aria-label="Remove item"
                      >
                        <i className="fa-solid fa-trash-can" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {isAuthenticated && cart.length > 0 && (
          <div className="cart-drawer-footer">
            <div className="mb-2" style={{ fontSize: '0.88rem' }}>
              <div className="d-flex justify-content-between">
                <span>Subtotal</span>
                <span>INR {subtotal.toLocaleString('en-IN')}</span>
              </div>
              <div className="d-flex justify-content-between text-muted">
                <span>Delivery Fee (Server)</span>
                <span>INR {deliveryFeeTotal.toLocaleString('en-IN')}</span>
              </div>
              <div className="d-flex justify-content-between fw-bold mt-1 pt-1 border-top">
                <span>Total</span>
                <span>INR {cartTotal.toLocaleString('en-IN')}</span>
              </div>
            </div>
            <button
              type="button"
              className="btn-checkout-primary"
              onClick={() => {
                closeCart();
                navigate('/checkout');
              }}
            >
              Proceed to Checkout
            </button>
            <button type="button" className="btn-clear-cart" onClick={clearCart}>
              Clear Cart
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
