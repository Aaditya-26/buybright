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
    <AdminLayout title="Seller Payout Approvals">
      <div className="d-flex gap-2 mb-3">
        {['', 'pending', 'approved', 'rejected'].map((st) => (
          <button
            key={st || 'all'}
            type="button"
            className={`btn btn-sm ${filter === st ? 'btn-dark' : 'btn-outline-dark'}`}
            onClick={() => setFilter(st)}
          >
            {st ? st.charAt(0).toUpperCase() + st.slice(1) : 'All'}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="text-center py-5">
          <div className="spinner-border text-dark" role="status" />
        </div>
      ) : error ? (
        <div className="alert alert-danger">{error}</div>
      ) : (
        <div className="card shadow-sm border-0">
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0">
              <thead className="table-light">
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
                    <td colSpan={6} className="text-center py-4 text-muted">
                      No payout requests found.
                    </td>
                  </tr>
                ) : (
                  payouts.map((p) => (
                    <tr key={p.id}>
                      <td>#{p.id}</td>
                      <td className="fw-semibold">{p.business_name}</td>
                      <td>INR {Number(p.amount).toLocaleString('en-IN')}</td>
                      <td className="small text-muted">{p.notes || '—'}</td>
                      <td>
                        <span
                          className={`badge text-uppercase ${
                            p.status === 'approved'
                              ? 'bg-success'
                              : p.status === 'pending'
                                ? 'bg-warning text-dark'
                                : 'bg-danger'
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
                              className="btn btn-success btn-sm"
                              onClick={() => handleApprove(p.id)}
                            >
                              Approve
                            </button>
                            <button
                              type="button"
                              className="btn btn-outline-danger btn-sm"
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
