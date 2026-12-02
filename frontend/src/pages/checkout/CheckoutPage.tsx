import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { useToast } from '../../context/ToastContext';
import { cartOrderService } from '../../services/cartOrderService';
import { communityService, type PrimeSubscriptionItem } from '../../services/communityService';
import { sellerAdminService, type WalletSummary } from '../../services/sellerAdminService';

export const CheckoutPage: React.FC = () => {
  const navigate = useNavigate();
  const { isAuthenticated, user } = useAuth();
  const { cart, subtotal, deliveryFeeTotal, sellerCount, refreshCart } = useCart();
  const { showToast } = useToast();

  const [shippingAddress, setShippingAddress] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'upi' | 'card' | 'cod'>('upi');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Loyalty Points & Prime & Promo Coupon
  const [wallet, setWallet] = useState<WalletSummary | null>(null);
  const [primeSub, setPrimeSub] = useState<PrimeSubscriptionItem | null>(null);
  const [usePoints, setUsePoints] = useState(false);
  const [pointsToRedeem, setPointsToRedeem] = useState<number>(0);
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<{ code: string; discount: number; message: string } | null>(null);

  useEffect(() => {
    if (isAuthenticated && user?.role === 'customer') {
      sellerAdminService.getWallet().then(setWallet).catch(() => {});
      communityService.getPrimeSubscription().then(setPrimeSub).catch(() => {});
    }
  }, [isAuthenticated, user]);

  // Points & Coupon constraints
  const effectiveDeliveryFee = primeSub?.plan?.free_delivery ? 0 : deliveryFeeTotal;
  const pointValue = Number(wallet?.point_value ?? 0.25);
  const capPercent = Number(wallet?.points_redeem_cap_percent ?? 50);
  const maxDiscountAllowed = (subtotal * capPercent) / 100;
  const maxPointsAllowedByCap = pointValue > 0 ? Math.floor(maxDiscountAllowed / pointValue) : 0;
  const availablePoints = wallet?.points_balance ?? 0;
  const maxRedeemablePoints = Math.min(availablePoints, maxPointsAllowedByCap);

  const activePointsRedeemed = usePoints ? Math.min(pointsToRedeem, maxRedeemablePoints) : 0;
  const pointsDiscount = Number((activePointsRedeemed * pointValue).toFixed(2));
  const couponDiscount = appliedCoupon ? appliedCoupon.discount : 0;
  const finalTotal = Math.max(0, subtotal + effectiveDeliveryFee - pointsDiscount - couponDiscount);

  // Auto-set points when toggling
  const handleTogglePoints = (checked: boolean) => {
    setUsePoints(checked);
    if (checked) {
      setPointsToRedeem(maxRedeemablePoints);
    } else {
      setPointsToRedeem(0);
    }
  };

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
        idempotencyKey,
        activePointsRedeemed > 0 ? activePointsRedeemed : undefined,
        appliedCoupon?.code
      );
      await refreshCart();
      if (order.payment_method !== 'cod' && order.latest_payment_attempt) {
        showToast(
          `Order #${order.id} initiated. Complete payment verification to confirm.`,
          'info',
          'Payment Required'
        );
        navigate(
          `/payment?orderId=${order.id}&attemptId=${order.latest_payment_attempt.id}`,
          { state: { order, attempt: order.latest_payment_attempt } }
        );
      } else {
        showToast(`Order #${order.id} placed successfully!`, 'success', 'Order Confirmed');
        navigate(`/order-success?orderId=${order.id}`, { state: { order } });
      }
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
                <span><strong>UPI</strong> — Online payment verified via BuyBright Payment Gateway</span>
              </label>
              <label className="border rounded p-3 d-flex align-items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="paymentMethod"
                  checked={paymentMethod === 'card'}
                  onChange={() => setPaymentMethod('card')}
                />
                <span><strong>Debit / Credit Card</strong> — Card payment verified via BuyBright Payment Gateway</span>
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

            {/* Promo Coupon Section */}
            <div className="card bg-light border-0 p-3 mb-4">
              <label htmlFor="couponCode" className="form-label fw-bold mb-2">
                Promo Coupon Code (Optional)
              </label>
              <div className="input-group input-group-sm">
                <input
                  id="couponCode"
                  type="text"
                  className="form-control text-uppercase"
                  placeholder="Try BUYBRIGHT50 or WELCOME10"
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value)}
                />
                <button
                  type="button"
                  className="btn btn-outline-primary"
                  onClick={async () => {
                    if (!couponInput.trim()) return;
                    const res = await communityService.validateCoupon(couponInput.trim(), subtotal);
                    if (res.valid) {
                      setAppliedCoupon({
                        code: res.code,
                        discount: Number(res.discount_amount),
                        message: res.message,
                      });
                      showToast(res.message, 'success', 'Coupon Applied');
                    } else {
                      setAppliedCoupon(null);
                      showToast(res.message, 'danger', 'Coupon Invalid');
                    }
                  }}
                >
                  Apply
                </button>
                {appliedCoupon && (
                  <button
                    type="button"
                    className="btn btn-outline-secondary"
                    onClick={() => {
                      setAppliedCoupon(null);
                      setCouponInput('');
                    }}
                  >
                    Remove
                  </button>
                )}
              </div>
              {appliedCoupon && (
                <div className="small text-success fw-semibold mt-2">
                  Applied {appliedCoupon.code}: -INR {appliedCoupon.discount.toLocaleString('en-IN')}
                </div>
              )}
            </div>

            {/* Loyalty Points Section */}
            {wallet && wallet.points_balance > 0 && (
              <div className="card bg-light border-0 p-3 mb-4">
                <div className="form-check form-switch mb-2">
                  <input
                    className="form-check-input"
                    type="checkbox"
                    id="redeemPointsSwitch"
                    checked={usePoints}
                    onChange={(e) => handleTogglePoints(e.target.checked)}
                  />
                  <label className="form-check-label fw-bold" htmlFor="redeemPointsSwitch">
                    Redeem Loyalty Points (Available: {wallet.points_balance} pts)
                  </label>
                </div>
                <div className="small text-muted mb-2">
                  1 Point = INR {pointValue.toFixed(2)} | Max {capPercent}% of subtotal (INR {maxDiscountAllowed.toFixed(2)}) can be discounted with points.
                </div>
                {usePoints && (
                  <div className="row g-2 align-items-center mt-1">
                    <div className="col-auto">
                      <label htmlFor="pointsInput" className="col-form-label small fw-semibold">
                        Points to redeem:
                      </label>
                    </div>
                    <div className="col-auto" style={{ maxWidth: '140px' }}>
                      <input
                        type="number"
                        id="pointsInput"
                        className="form-control form-control-sm"
                        min={0}
                        max={maxRedeemablePoints}
                        value={pointsToRedeem}
                        onChange={(e) => {
                          const val = Math.max(0, Math.min(Number(e.target.value) || 0, maxRedeemablePoints));
                          setPointsToRedeem(val);
                        }}
                      />
                    </div>
                    <div className="col-auto">
                      <span className="badge bg-success">
                        - INR {(pointsToRedeem * pointValue).toFixed(2)}
                      </span>
                    </div>
                  </div>
                )}
              </div>
            )}

            {errorMsg && (
              <div className="alert alert-danger mb-3" role="alert">
                {errorMsg}
              </div>
            )}

            <button type="submit" className="btn btn-primary w-100" disabled={isSubmitting}>
              {isSubmitting ? 'Placing Order...' : `Place Order (INR ${finalTotal.toLocaleString('en-IN')})`}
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
              <span>
                Delivery ({sellerCount} {sellerCount === 1 ? 'seller' : 'sellers'})
                {primeSub?.plan?.free_delivery && (
                  <span className="badge bg-warning text-dark ms-1">Prime Free</span>
                )}
              </span>
              <span>INR {effectiveDeliveryFee.toLocaleString('en-IN')}</span>
            </div>
            {appliedCoupon && (
              <div className="d-flex justify-content-between mb-2 text-success fw-semibold">
                <span>Coupon ({appliedCoupon.code})</span>
                <span>- INR {couponDiscount.toLocaleString('en-IN')}</span>
              </div>
            )}
            {activePointsRedeemed > 0 && (
              <div className="d-flex justify-content-between mb-2 text-success fw-semibold">
                <span>Loyalty Points Discount ({activePointsRedeemed} pts)</span>
                <span>- INR {pointsDiscount.toLocaleString('en-IN')}</span>
              </div>
            )}
            <hr />
            <div className="d-flex justify-content-between fw-bold fs-5">
              <span>Total</span>
              <span>INR {finalTotal.toLocaleString('en-IN')}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CheckoutPage;
