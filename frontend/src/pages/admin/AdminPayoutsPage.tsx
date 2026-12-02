import React, { useEffect, useState } from 'react';
import { useToast } from '../../context/ToastContext';
import { sellerAdminService, type SellerPayout } from '../../services/sellerAdminService';
import { AdminLayout } from './AdminLayout';

export const AdminPayoutsPage: React.FC = () => {
  const { showToast } = useToast();
  const [payouts, setPayouts] = useState<SellerPayout[]>([]);
  const [filter, setFilter] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadPayouts = async () => {
    setLoading(true);
    setError(null);
    try {
      setPayouts(await sellerAdminService.listAdminPayouts(filter || undefined));
    } catch (err: any) {
      setError(err?.response?.data?.detail || err?.message || 'Unable to load payouts.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPayouts();
  }, [filter]);

  const handleApprove = async (id: number) => {
    try {
      await sellerAdminService.approvePayout(id);
      showToast(`Payout #${id} approved.`, 'success');
      await loadPayouts();
    } catch (err: any) {
      showToast(err?.response?.data?.detail || 'Approval failed.', 'danger');
    }
  };

  const handleReject = async (id: number) => {
    try {
      await sellerAdminService.rejectPayout(id);
      showToast(`Payout #${id} rejected and refunded to seller wallet.`, 'info');
      await loadPayouts();
    } catch (err: any) {
      showToast(err?.response?.data?.detail || 'Rejection failed.', 'danger');
    }
  };

  return (
    <AdminLayout
      title="Seller Payout Requests"
      subtitle="Approve verified withdrawals or reject requests to automatically refund seller wallets"
    >
      <div className="bb-filter-pills">
        {['', 'pending', 'approved', 'rejected'].map((st) => (
          <button
            key={st || 'all'}
            type="button"
            className={filter === st ? 'is-active' : ''}
            onClick={() => setFilter(st)}
          >
            {st ? st.charAt(0).toUpperCase() + st.slice(1) : 'All Requests'}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="text-center py-5">
          <div className="spinner-border text-primary" role="status" />
        </div>
      ) : error ? (
        <div className="alert alert-danger rounded-3">{error}</div>
      ) : (
        <div className="bb-admin-card">
          <div className="card-head">
            <h2>Payout Queue ({payouts.length})</h2>
          </div>
          <div className="table-responsive">
            <table className="bb-admin-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Seller</th>
                  <th>Amount</th>
                  <th>Notes</th>
                  <th>Status</th>
                  <th className="text-end">Actions</th>
                </tr>
              </thead>
              <tbody>
                {payouts.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="text-center py-5 text-muted">
                      No payout requests match this filter.
                    </td>
                  </tr>
                ) : (
                  payouts.map((p) => (
                    <tr key={p.id}>
                      <td className="text-muted fw-semibold">#{p.id}</td>
                      <td className="fw-bold text-dark">{p.business_name}</td>
                      <td className="fw-bold text-dark">INR {Number(p.amount).toLocaleString('en-IN')}</td>
                      <td className="small text-muted">{p.notes || '—'}</td>
                      <td>
                        <span
                          className={`bb-pill ${
                            p.status === 'approved'
                              ? 'is-success'
                              : p.status === 'pending'
                              ? 'is-warning'
                              : 'is-danger'
                          }`}
                        >
                          {p.status}
                        </span>
                      </td>
                      <td className="text-end">
                        {p.status === 'pending' ? (
                          <div className="d-inline-flex gap-2">
                            <button
                              type="button"
                              className="btn btn-success btn-sm px-3"
                              onClick={() => handleApprove(p.id)}
                            >
                              <i className="fa-solid fa-check me-1" /> Approve
                            </button>
                            <button
                              type="button"
                              className="btn btn-outline-danger btn-sm px-3"
                              onClick={() => handleReject(p.id)}
                            >
                              Reject
                            </button>
                          </div>
                        ) : (
                          <span className="small text-muted">Reviewed</span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </AdminLayout>
  );
};

export default AdminPayoutsPage;
