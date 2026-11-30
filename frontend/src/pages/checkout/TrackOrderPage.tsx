import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { cartOrderService, type ServerOrder } from '../../services/cartOrderService';

export const TrackOrderPage: React.FC = () => {
  const { orderId } = useParams<{ orderId?: string }>();
  const { isAuthenticated, user } = useAuth();

  const [orders, setOrders] = useState<ServerOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isAuthenticated || user?.role !== 'customer') {
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    setError(null);

    const req = orderId
      ? cartOrderService.getOrder(orderId).then((o) => [o])
      : cartOrderService.listOrders();

    req
      .then((list) => {
        if (active) setOrders(list);
      })
      .catch((err: any) => {
        if (active) setError(err?.response?.data?.detail || 'Unable to load orders from server.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [isAuthenticated, user?.role, orderId]);

  if (!isAuthenticated || user?.role !== 'customer') {
    return (
      <div className="container py-5" style={{ minHeight: '60vh' }}>
        <div className="card shadow-sm border-0 p-4 mx-auto text-center" style={{ maxWidth: '560px' }}>
          <h1 className="h4 mb-2">My Orders</h1>
          <p className="text-muted mb-3">Sign in with a customer account to view your orders.</p>
          <Link to="/login" className="btn btn-primary">Sign In</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="container py-5" style={{ minHeight: '60vh' }}>
      <div className="d-flex justify-content-between align-items-center mb-4">
        <h1 className="h3 mb-0">{orderId ? `Order #${orderId}` : 'My Orders'}</h1>
        <Link to="/shop" className="btn btn-outline-primary btn-sm">Browse Shop</Link>
      </div>

      {loading ? (
        <div className="text-center py-5">
          <div className="spinner-border text-primary" role="status" />
        </div>
      ) : error ? (
        <div className="alert alert-danger" role="alert">{error}</div>
      ) : orders.length === 0 ? (
        <div className="card shadow-sm border-0 p-5 text-center">
          <h2 className="h5 mb-2">No orders found</h2>
          <p className="text-muted mb-3">Once you place an order at checkout, it will appear here.</p>
          <div>
            <Link to="/shop" className="btn btn-primary">Start Shopping</Link>
          </div>
        </div>
      ) : (
        <div className="d-flex flex-column gap-3">
          {orders.map((order) => (
            <div key={order.id} className="card shadow-sm border-0 p-4">
              <div className="d-flex justify-content-between align-items-center mb-2">
                <div>
                  <strong>Order #{order.id}</strong>
                  <span className="text-muted small ms-2">
                    {new Date(order.created_at).toLocaleString('en-IN')}
                  </span>
                </div>
                <span className="badge bg-primary text-uppercase">
                  {order.status.replace('_', ' ')} ({order.payment_method.toUpperCase()})
                </span>
              </div>
              <div className="small text-muted mb-3">Deliver to: {order.shipping_address}</div>
              {order.seller_orders.map((so) => (
                <div key={so.id} className="border-top pt-2 mt-2">
                  <div className="d-flex justify-content-between small fw-semibold mb-1">
                    <span>Seller: {so.seller_name}</span>
                    <span className="text-uppercase">{so.status}</span>
                  </div>
                  {so.items.map((it) => (
                    <div key={it.id} className="d-flex justify-content-between small">
                      <span>{it.product_name} x{it.quantity}</span>
                      <span>INR {Number(it.line_total).toLocaleString('en-IN')}</span>
                    </div>
                  ))}
                </div>
              ))}
              <div className="border-top pt-2 mt-3 d-flex justify-content-between fw-bold">
                <span>Total</span>
                <span>INR {Number(order.total_amount).toLocaleString('en-IN')}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default TrackOrderPage;
