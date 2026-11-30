import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { useToast } from '../../context/ToastContext';
import { cartOrderService } from '../../services/cartOrderService';

export const CheckoutPage: React.FC = () => {
  const navigate = useNavigate();
  const { isAuthenticated, user } = useAuth();
  const { cart, subtotal, deliveryFeeTotal, cartTotal, sellerCount, refreshCart } = useCart();
  const { showToast } = useToast();

  const [shippingAddress, setShippingAddress] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'upi' | 'card' | 'cod'>('upi');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Stable idempotency key per checkout form mount to prevent duplicate orders on retry
  const idempotencyKey = useMemo(() => {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return `chk-${crypto.randomUUID()}`;
    }
    return `chk-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  }, []);

  if (!isAuthenticated || user?.role !== 'customer') {
    return (
      <div className="container py-5" style={{ minHeight: '60vh' }}>
        <div className="card shadow-sm border-0 p-4 mx-auto text-center" style={{ maxWidth: '560px' }}>
          <h1 className="h4 mb-2">Checkout</h1>
          <p className="text-muted mb-3">Sign in with a customer account to place an order.</p>
          <Link to="/login" className="btn btn-primary">Sign In</Link>
        </div>
      </div>
    );
  }

  if (cart.length === 0) {
    return (
      <div className="container py-5" style={{ minHeight: '60vh' }}>
        <div className="card shadow-sm border-0 p-4 mx-auto text-center" style={{ maxWidth: '560px' }}>
          <h1 className="h4 mb-2">Your cart is empty</h1>
          <p className="text-muted mb-3">Add products before proceeding to checkout.</p>
          <Link to="/shop" className="btn btn-primary">Browse Shop</Link>
        </div>
      </div>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (shippingAddress.trim().length < 5) {
      setErrorMsg('Please enter a complete delivery address (at least 5 characters).');
      return;
    }

    setIsSubmitting(true);
    try {
      const order = await cartOrderService.checkout(
        shippingAddress.trim(),
        paymentMethod,
        idempotencyKey
      );
      await refreshCart();
      showToast(`Order #${order.id} placed successfully!`, 'success', 'Order Confirmed');
      navigate(`/order-success?orderId=${order.id}`, { state: { order } });
    } catch (err: any) {
      const detail = err?.response?.data?.detail || err?.message || 'Checkout failed. Please try again.';
      setErrorMsg(typeof detail === 'string' ? detail : 'Checkout validation error.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="container py-5" style={{ minHeight: '60vh' }}>
      <h1 className="h3 mb-4">Checkout</h1>
      <div className="row g-4">
        <div className="col-lg-7">
          <form className="card shadow-sm border-0 p-4" onSubmit={handleSubmit}>
            <h2 className="h5 mb-3">1. Delivery Address</h2>
            <div className="mb-4">
              <label htmlFor="shippingAddress" className="form-label fw-semibold">
                Full Shipping Address
              </label>
              <textarea
                id="shippingAddress"
                className="form-control"
                rows={3}
                placeholder="House/Flat No., Street, Landmark, City, State, PIN Code"
                value={shippingAddress}
                onChange={(e) => setShippingAddress(e.target.value)}
                required
              />
            </div>

            <h2 className="h5 mb-3">2. Payment Method (Server-Verified Simulator)</h2>
            <div className="d-flex flex-column gap-2 mb-4">
              <label className="border rounded p-3 d-flex align-items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="paymentMethod"
                  checked={paymentMethod === 'upi'}
                  onChange={() => setPaymentMethod('upi')}
                />
                <span><strong>UPI</strong> — Instant simulated online payment (marks order Paid)</span>
              </label>
              <label className="border rounded p-3 d-flex align-items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="paymentMethod"
                  checked={paymentMethod === 'card'}
                  onChange={() => setPaymentMethod('card')}
                />
                <span><strong>Debit / Credit Card</strong> — Simulated card payment (marks order Paid)</span>
              </label>
              <label className="border rounded p-3 d-flex align-items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="paymentMethod"
                  checked={paymentMethod === 'cod'}
                  onChange={() => setPaymentMethod('cod')}
                />
                <span><strong>Cash on Delivery (COD)</strong> — Pending payment on delivery</span>
              </label>
            </div>

            {errorMsg && (
              <div className="alert alert-danger mb-3" role="alert">
                {errorMsg}
              </div>
            )}

            <button type="submit" className="btn btn-primary w-100" disabled={isSubmitting}>
              {isSubmitting ? 'Placing Order...' : `Place Order (INR ${cartTotal.toLocaleString('en-IN')})`}
            </button>
          </form>
        </div>

        <div className="col-lg-5">
          <div className="card shadow-sm border-0 p-4">
            <h2 className="h5 mb-3">Summary ({cart.length} line items)</h2>
            <ul className="list-group list-group-flush mb-3">
              {cart.map(({ product, quantity }) => (
                <li key={product.id} className="list-group-item px-0 d-flex justify-content-between">
                  <span>
                    {product.name} <span className="text-muted">x{quantity}</span>
                  </span>
                  <span>INR {(product.price * quantity).toLocaleString('en-IN')}</span>
                </li>
              ))}
            </ul>
            <div className="d-flex justify-content-between mb-1">
              <span>Subtotal</span>
              <span>INR {subtotal.toLocaleString('en-IN')}</span>
            </div>
            <div className="d-flex justify-content-between mb-2 text-muted">
              <span>Delivery ({sellerCount} {sellerCount === 1 ? 'seller' : 'sellers'})</span>
              <span>INR {deliveryFeeTotal.toLocaleString('en-IN')}</span>
            </div>
            <hr />
            <div className="d-flex justify-content-between fw-bold fs-5">
              <span>Total</span>
              <span>INR {cartTotal.toLocaleString('en-IN')}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CheckoutPage;
