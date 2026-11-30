import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';

export const CartPage: React.FC = () => {
  const navigate = useNavigate();
  const { isAuthenticated, user } = useAuth();
  const {
    cart,
    cartCount,
    subtotal,
    deliveryFeeTotal,
    cartTotal,
    sellerCount,
    isCartLoading,
    updateQuantity,
    removeFromCart,
    clearCart,
  } = useCart();

  if (!isAuthenticated || user?.role !== 'customer') {
    return (
      <div className="container py-5" style={{ minHeight: '60vh' }}>
        <div className="card shadow-sm border-0 p-4 mx-auto text-center" style={{ maxWidth: '560px' }}>
          <h1 className="h4 mb-2">Shopping Cart</h1>
          <p className="text-muted mb-3">
            Please sign in with a customer account to view and manage your cart.
          </p>
          <div className="d-flex justify-content-center gap-2">
            <Link to="/login" className="btn btn-primary">Sign In</Link>
            <Link to="/shop" className="btn btn-outline-secondary">Browse Shop</Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="container py-5" style={{ minHeight: '60vh' }}>
      <div className="d-flex align-items-center justify-content-between mb-4">
        <h1 className="h3 mb-0">Shopping Cart ({cartCount} items)</h1>
        {cart.length > 0 && (
          <button type="button" className="btn btn-outline-danger btn-sm" onClick={clearCart}>
            Clear Cart
          </button>
        )}
      </div>

      {isCartLoading ? (
        <div className="text-center py-5">
          <div className="spinner-border text-primary" role="status" />
        </div>
      ) : cart.length === 0 ? (
        <div className="card shadow-sm border-0 p-5 text-center">
          <h2 className="h5 mb-2">Your cart is empty</h2>
          <p className="text-muted mb-3">Add products from the storefront to get started.</p>
          <div>
            <Link to="/shop" className="btn btn-primary">Browse Shop</Link>
          </div>
        </div>
      ) : (
        <div className="row g-4">
          <div className="col-lg-8">
            <div className="card shadow-sm border-0">
              <ul className="list-group list-group-flush">
                {cart.map(({ product, quantity }) => (
                  <li key={product.id} className="list-group-item p-3 d-flex align-items-center gap-3">
                    <img
                      src={product.image}
                      alt={product.name}
                      style={{ width: '68px', height: '68px', objectFit: 'cover', borderRadius: '8px' }}
                    />
                    <div className="flex-grow-1">
                      <div className="text-muted small">{product.brand}</div>
                      <Link to={`/shop/${product.id}`} className="fw-semibold text-decoration-none text-dark">
                        {product.name}
                      </Link>
                      <div className="small mt-1">INR {product.price.toLocaleString('en-IN')} each</div>
                    </div>
                    <div className="d-flex align-items-center gap-2">
                      <button
                        type="button"
                        className="btn btn-outline-secondary btn-sm"
                        onClick={() => updateQuantity(product.id, quantity - 1)}
                      >
                        -
                      </button>
                      <span className="px-2 fw-semibold">{quantity}</span>
                      <button
                        type="button"
                        className="btn btn-outline-secondary btn-sm"
                        onClick={() => updateQuantity(product.id, quantity + 1)}
                      >
                        +
                      </button>
                    </div>
                    <div className="text-end" style={{ minWidth: '100px' }}>
                      <div className="fw-bold">
                        INR {(product.price * quantity).toLocaleString('en-IN')}
                      </div>
                      <button
                        type="button"
                        className="btn btn-link text-danger p-0 small"
                        onClick={() => removeFromCart(product.id)}
                      >
                        Remove
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="col-lg-4">
            <div className="card shadow-sm border-0 p-4">
              <h2 className="h5 mb-3">Order Summary (Server Verified)</h2>
              <div className="d-flex justify-content-between mb-2">
                <span>Subtotal</span>
                <span>INR {subtotal.toLocaleString('en-IN')}</span>
              </div>
              <div className="d-flex justify-content-between mb-2 text-muted">
                <span>Delivery ({sellerCount} {sellerCount === 1 ? 'seller' : 'sellers'})</span>
                <span>INR {deliveryFeeTotal.toLocaleString('en-IN')}</span>
              </div>
              <hr />
              <div className="d-flex justify-content-between fw-bold fs-5 mb-3">
                <span>Total</span>
                <span>INR {cartTotal.toLocaleString('en-IN')}</span>
              </div>
              <button
                type="button"
                className="btn btn-primary w-100"
                onClick={() => navigate('/checkout')}
              >
                Proceed to Checkout
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default CartPage;
