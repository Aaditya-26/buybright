import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import {
  cartOrderService,
  ServerOrder,
  ServerPaymentAttempt,
} from '../../services/cartOrderService';
import { useToast } from '../../context/ToastContext';

export const PaymentPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { showToast } = useToast();

  const orderId = searchParams.get('orderId');
  const attemptIdParam = searchParams.get('attemptId');
  const stateData = (location.state as { order?: ServerOrder; attempt?: ServerPaymentAttempt } | null) || null;

  const [order, setOrder] = useState<ServerOrder | null>(stateData?.order ?? null);
  const [attempt, setAttempt] = useState<ServerPaymentAttempt | null>(stateData?.attempt ?? null);
  const [paymentRef, setPaymentRef] = useState('');
  const [loading, setLoading] = useState(!stateData?.attempt);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const load = async () => {
      if (!orderId && !attemptIdParam) {
        setLoading(false);
        return;
      }
      setLoading(true);
      try {
        if (orderId) {
          const loadedOrder = await cartOrderService.getOrder(orderId);
          if (!active) return;
          setOrder(loadedOrder);
          const resolvedAttemptId = attemptIdParam || loadedOrder.latest_payment_attempt?.id;
          if (resolvedAttemptId) {
            const loadedAttempt = await cartOrderService.getPaymentAttempt(resolvedAttemptId);
            if (active) setAttempt(loadedAttempt);
          }
        } else if (attemptIdParam) {
          const loadedAttempt = await cartOrderService.getPaymentAttempt(attemptIdParam);
          if (!active) return;
          setAttempt(loadedAttempt);
          const loadedOrder = await cartOrderService.getOrder(loadedAttempt.order_id);
          if (active) setOrder(loadedOrder);
        }
      } catch (err: any) {
        if (active) {
          setErrorMsg(err?.response?.data?.detail || 'Unable to load payment session.');
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [orderId, attemptIdParam]);

  if (loading) {
    return (
      <div className="container py-5 text-center" style={{ minHeight: '60vh' }}>
        <div className="spinner-border text-primary" role="status" />
        <p className="mt-3 text-muted">Loading payment gateway session...</p>
      </div>
    );
  }

  if (!order || !attempt) {
    return (
      <div className="container py-5" style={{ minHeight: '60vh' }}>
        <div className="card shadow-sm border-0 p-4 mx-auto text-center" style={{ maxWidth: '560px' }}>
          <h1 className="h4 mb-2">Payment Session Not Found</h1>
          <p className="text-muted mb-3">
            {errorMsg || 'Please initiate checkout from your cart to begin a payment.'}
          </p>
          <div className="d-flex justify-content-center gap-2">
            <Link to="/cart" className="btn btn-primary">Go to Cart</Link>
            <Link to="/orders" className="btn btn-outline-secondary">My Orders</Link>
          </div>
        </div>
      </div>
    );
  }

  const handleVerifyPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!attempt.verification_token) {
      setErrorMsg('Verification token is missing or this payment session is no longer active.');
      return;
    }
    setSubmitting(true);
    setErrorMsg(null);
    try {
      await cartOrderService.verifyPayment(
        attempt.id,
        attempt.verification_token,
        paymentRef || undefined
      );
      const updatedOrder = await cartOrderService.getOrder(order.id);
      showToast(`Payment verified for Order #${order.id}!`, 'success', 'Payment Succeeded');
      navigate(`/order-success?orderId=${order.id}`, { state: { order: updatedOrder } });
    } catch (err: any) {
      setErrorMsg(err?.response?.data?.detail || 'Payment verification failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleFailPayment = async () => {
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const failed = await cartOrderService.failPayment(
        attempt.id,
        'Cancelled by buyer on payment verification screen'
      );
      setAttempt(failed);
      const refreshedOrder = await cartOrderService.getOrder(order.id);
      setOrder(refreshedOrder);
      showToast('Payment cancelled. Stock and redeemed points were restored.', 'info', 'Payment Cancelled');
    } catch (err: any) {
      setErrorMsg(err?.response?.data?.detail || 'Could not cancel payment attempt.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="container py-5" style={{ minHeight: '60vh' }}>
      <div className="row justify-content-center">
        <div className="col-lg-7">
          <div className="card shadow-sm border-0 p-4">
            <div className="d-flex justify-content-between align-items-center mb-3">
              <h1 className="h4 mb-0">BuyBright Payment Verification</h1>
              <span
                className={`badge ${
                  attempt.status === 'succeeded'
                    ? 'bg-success'
                    : attempt.status === 'failed'
                    ? 'bg-danger'
                    : 'bg-warning text-dark'
                }`}
              >
                {attempt.status.toUpperCase()}
              </span>
            </div>

            <div className="bg-light rounded p-3 mb-4">
              <div className="d-flex justify-content-between mb-1">
                <span className="text-muted">Order ID</span>
                <span className="fw-bold">#{order.id}</span>
              </div>
              <div className="d-flex justify-content-between mb-1">
                <span className="text-muted">Gateway Reference</span>
                <code>{attempt.gateway_ref}</code>
              </div>
              <div className="d-flex justify-content-between mb-1">
                <span className="text-muted">Payment Method</span>
                <span className="text-uppercase fw-semibold">{attempt.method}</span>
              </div>
              <div className="d-flex justify-content-between border-top pt-2 mt-2">
                <span className="fw-bold">Amount Payable</span>
                <span className="fw-bold text-primary fs-5">
                  INR {Number(attempt.amount).toLocaleString('en-IN')}
                </span>
              </div>
            </div>

            {errorMsg && (
              <div className="alert alert-danger mb-3" role="alert">
                {errorMsg}
              </div>
            )}

            {attempt.status === 'initiated' ? (
              <form onSubmit={handleVerifyPayment}>
                <div className="mb-3">
                  <label htmlFor="paymentRef" className="form-label fw-semibold">
                    {attempt.method === 'upi' ? 'UPI Transaction Reference / VPA (Optional)' : 'Card Authorization Reference (Optional)'}
                  </label>
                  <input
                    id="paymentRef"
                    type="text"
                    className="form-control"
                    placeholder={attempt.method === 'upi' ? 'e.g. UPI-REF-884210' : 'e.g. AUTH-4412'}
                    value={paymentRef}
                    onChange={(e) => setPaymentRef(e.target.value)}
                  />
                  <div className="form-text">
                    Server verifies the cryptographic checkout signature before marking your order Paid and settling seller earnings.
                  </div>
                </div>

                <div className="d-flex flex-column flex-sm-row gap-2">
                  <button
                    type="submit"
                    className="btn btn-success flex-fill"
                    disabled={submitting}
                  >
                    {submitting ? 'Verifying...' : 'Authorize & Complete Payment'}
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline-danger"
                    disabled={submitting}
                    onClick={handleFailPayment}
                  >
                    Cancel Payment
                  </button>
                </div>
              </form>
            ) : attempt.status === 'succeeded' ? (
              <div className="text-center py-3">
                <p className="text-success fw-semibold mb-3">
                  Payment has already been verified and your order is confirmed.
                </p>
                <Link to={`/order-success?orderId=${order.id}`} className="btn btn-primary">
                  View Order Confirmation
                </Link>
              </div>
            ) : (
              <div className="text-center py-3">
                <p className="text-danger mb-2">
                  This payment attempt failed: {attempt.failure_reason || 'Cancelled'}.
                </p>
                <p className="text-muted small mb-3">
                  Inventory and any redeemed loyalty points have been restored to your account.
                </p>
                <Link to="/shop" className="btn btn-primary">
                  Return to Shop
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default PaymentPage;
