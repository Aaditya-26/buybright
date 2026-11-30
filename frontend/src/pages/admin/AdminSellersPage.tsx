import React, { useEffect, useState } from 'react';
import { useToast } from '../../context/ToastContext';
import { sellerAdminService, type AdminSeller } from '../../services/sellerAdminService';
import { AdminLayout } from './AdminLayout';

export const AdminSellersPage: React.FC = () => {
  const { showToast } = useToast();
  const [sellers, setSellers] = useState<AdminSeller[]>([]);
  const [filter, setFilter] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadSellers = async () => {
    setLoading(true);
    setError(null);
    try {
      setSellers(await sellerAdminService.listAdminSellers(filter || undefined));
    } catch (err: any) {
      setError(err?.response?.data?.detail || err?.message || 'Unable to load sellers.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSellers();
  }, [filter]);

  const handleApprove = async (sellerId: number) => {
    try {
      await sellerAdminService.approveSeller(sellerId);
      showToast(`Seller #${sellerId} approved.`, 'success');
      await loadSellers();
    } catch (err: any) {
      showToast(err?.response?.data?.detail || 'Approval failed.', 'danger');
    }
  };

  const handleSuspend = async (sellerId: number) => {
    try {
      await sellerAdminService.suspendSeller(sellerId);
      showToast(`Seller #${sellerId} suspended.`, 'info');
      await loadSellers();
    } catch (err: any) {
      showToast(err?.response?.data?.detail || 'Suspension failed.', 'danger');
    }
  };

  return (
    <AdminLayout title="Seller Approvals & Management">
      <div className="d-flex gap-2 mb-3">
        {['', 'pending', 'approved', 'suspended'].map((st) => (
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
                  <th>Business Name</th>
                  <th>Phone</th>
                  <th>Status</th>
                  <th className="text-end">Actions</th>
                </tr>
              </thead>
              <tbody>
                {sellers.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="text-center py-4 text-muted">
                      No sellers found.
                    </td>
                  </tr>
                ) : (
                  sellers.map((s) => (
                    <tr key={s.id}>
                      <td>#{s.id}</td>
                      <td>
                        <div className="fw-semibold">{s.business_name}</div>
                        {s.description && <div className="small text-muted">{s.description}</div>}
                      </td>
                      <td>{s.contact_phone || '—'}</td>
                      <td>
                        <span
                          className={`badge text-uppercase ${
                            s.status === 'approved'
                              ? 'bg-success'
                              : s.status === 'pending'
                                ? 'bg-warning text-dark'
                                : 'bg-danger'
                          }`}
                        >
                          {s.status}
                        </span>
                      </td>
                      <td className="text-end">
                        <div className="d-inline-flex gap-2">
                          {s.status !== 'approved' && (
                            <button
                              type="button"
                              className="btn btn-success btn-sm"
                              onClick={() => handleApprove(s.id)}
                            >
                              Approve
                            </button>
                          )}
                          {s.status !== 'suspended' && (
                            <button
                              type="button"
                              className="btn btn-outline-danger btn-sm"
                              onClick={() => handleSuspend(s.id)}
                            >
                              Suspend
                            </button>
                          )}
                        </div>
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

export default AdminSellersPage;
