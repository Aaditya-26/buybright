import React, { useEffect, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { cartOrderService, type ServerOrder } from '../../services/cartOrderService';

export const OrderSuccessPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const stateOrder = (location.state as { order?: ServerOrder } | null)?.order;
  const orderIdParam = searchParams.get('orderId');

  const [order, setOrder] = useState<ServerOrder | null>(stateOrder ?? null);
  const [loading, setLoading] = useState<boolean>(!stateOrder && Boolean(orderIdParam));
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (stateOrder || !orderIdParam) return;
    let active = true;
    setLoading(true);
    cartOrderService
      .getOrder(orderIdParam)
      .then((res) => {
        if (active) setOrder(res);
      })
      .catch((err: any) => {
        if (active) setError(err?.response?.data?.detail || 'Could not load order details.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [orderIdParam, stateOrder]);

  if (loading) {
    return (
      <div className="container py-5 text-center" style={{ minHeight: '60vh' }}>
        <div className="spinner-border text-primary" role="status" />
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="container py-5" style={{ minHeight: '60vh' }}>
        <div className="card shadow-sm border-0 p-4 mx-auto text-center" style={{ maxWidth: '560px' }}>
          <h1 className="h4 mb-2">Order Confirmation</h1>
          <p className="text-muted mb-3">{error || 'No order selected.'}</p>
          <div className="d-flex justify-content-center gap-2">
            <Link to="/track-order" className="btn btn-primary">View My Orders</Link>
            <Link to="/shop" className="btn btn-outline-secondary">Shop</Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="container py-5" style={{ minHeight: '60vh' }}>
      <div className="card shadow-sm border-0 p-4 mx-auto" style={{ maxWidth: '760px' }}>
        <div className="d-flex justify-content-between align-items-center mb-3">
          <div>
            <span className="badge bg-success mb-2">Order #{order.id} Confirmed</span>
            <h1 className="h4 mb-0">Thank you for your order!</h1>
          </div>
          <span className="badge bg-light text-dark border text-uppercase">
            {order.status.replace('_', ' ')} ({order.payment_method.toUpperCase()})
          </span>
        </div>

        <p className="text-muted mb-4">
          <strong>Shipping Address:</strong> {order.shipping_address}
        </p>

        {order.seller_orders.map((so) => (
          <div key={so.id} className="border rounded p-3 mb-3">
            <div className="d-flex justify-content-between align-items-center mb-2">
              <strong>Seller: {so.seller_name}</strong>
              <span className="badge bg-secondary text-uppercase">{so.status}</span>
            </div>
            <ul className="list-group list-group-flush">
              {so.items.map((it) => (
                <li key={it.id} className="list-group-item px-0 d-flex justify-content-between">
                  <span>
                    {it.product_name} <span className="text-muted">x{it.quantity}</span>
                  </span>
                  <span>INR {Number(it.line_total).toLocaleString('en-IN')}</span>
                </li>
              ))}
            </ul>
            <div className="d-flex justify-content-between small text-muted mt-2">
              <span>Seller Delivery Fee</span>
              <span>INR {Number(so.delivery_fee).toLocaleString('en-IN')}</span>
            </div>
          </div>
        ))}

        <div className="border-top pt-3 mt-2">
          <div className="d-flex justify-content-between mb-1">
            <span>Subtotal</span>
            <span>INR {Number(order.subtotal).toLocaleString('en-IN')}</span>
          </div>
          <div className="d-flex justify-content-between mb-1 text-muted">
            <span>Delivery Total</span>
            <span>INR {Number(order.delivery_fee_total).toLocaleString('en-IN')}</span>
          </div>
          <div className="d-flex justify-content-between fw-bold fs-5">
            <span>Total Paid / Due</span>
            <span>INR {Number(order.total_amount).toLocaleString('en-IN')}</span>
          </div>
          <div className="small text-success mt-1">
            Points Earned: {order.points_earned}
          </div>
        </div>

        <div className="d-flex gap-2 mt-4">
          <Link to={`/track-order/${order.id}`} className="btn btn-primary">
            View Order Status
          </Link>
          <Link to="/shop" className="btn btn-outline-secondary">
            Continue Shopping
          </Link>
        </div>
      </div>
    </div>
  );
};

export default OrderSuccessPage;
