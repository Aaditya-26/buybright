import React, { useEffect, useState } from 'react';
import { useToast } from '../../context/ToastContext';
import type { ServerSellerOrder } from '../../services/cartOrderService';
import { sellerAdminService } from '../../services/sellerAdminService';
import { SellerLayout } from './SellerLayout';

export const SellerOrdersPage: React.FC = () => {
  const { showToast } = useToast();
  const [orders, setOrders] = useState<ServerSellerOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadOrders = async () => {
    setLoading(true);
    setError(null);
    try {
      setOrders(await sellerAdminService.listSellerOrders());
    } catch (err: any) {
      setError(err?.response?.data?.detail || err?.message || 'Unable to load seller orders.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOrders();
  }, []);

  const handleStatusChange = async (
    sellerOrderId: number,
    status: 'placed' | 'packed' | 'shipped' | 'delivered'
  ) => {
    try {
      await sellerAdminService.updateSellerOrderStatus(sellerOrderId, status);
      showToast(`Order #${sellerOrderId} marked as ${status}.`, 'success');
      await loadOrders();
    } catch (err: any) {
      showToast(err?.response?.data?.detail || 'Failed to update status.', 'danger');
    }
  };

  return (
    <SellerLayout title="Seller Orders">
      {loading ? (
        <div className="text-center py-5">
          <div className="spinner-border text-primary" role="status" />
        </div>
      ) : error ? (
        <div className="alert alert-danger">{error}</div>
      ) : orders.length === 0 ? (
        <div className="card shadow-sm border-0 p-5 text-center text-muted">
          No customer orders for your store yet.
        </div>
      ) : (
        <div className="d-flex flex-column gap-3">
          {orders.map((so) => (
            <div key={so.id} className="card shadow-sm border-0 p-4">
              <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
                <div>
                  <strong>Seller Order #{so.id}</strong>
                  <span className="badge bg-secondary ms-2 text-uppercase">{so.status}</span>
                </div>
                <select
                  className="form-select form-select-sm"
                  style={{ width: '160px' }}
                  value={so.status}
                  onChange={(e) =>
                    handleStatusChange(
                      so.id,
                      e.target.value as 'placed' | 'packed' | 'shipped' | 'delivered'
                    )
                  }
                >
                  <option value="placed">Placed</option>
                  <option value="packed">Packed</option>
                  <option value="shipped">Shipped</option>
                  <option value="delivered">Delivered</option>
                </select>
              </div>
              <ul className="list-group list-group-flush mb-3">
                {so.items.map((it) => (
                  <li key={it.id} className="list-group-item px-0 d-flex justify-content-between">
                    <span>
                      {it.product_name} <span className="text-muted">x{it.quantity}</span>
                    </span>
                    <span>INR {Number(it.line_total).toLocaleString('en-IN')}</span>
                  </li>
                ))}
              </ul>
              <div className="d-flex flex-wrap gap-4 small text-muted">
                <span>Subtotal: <strong>INR {Number(so.subtotal).toLocaleString('en-IN')}</strong></span>
                <span>Commission ({so.commission_percent}%): <strong>INR {Number(so.commission_amount).toLocaleString('en-IN')}</strong></span>
                <span className="text-success">Net Earnings: <strong>INR {Number(so.seller_earnings).toLocaleString('en-IN')}</strong></span>
              </div>
            </div>
          ))}
        </div>
      )}
    </SellerLayout>
  );
};

export default SellerOrdersPage;
