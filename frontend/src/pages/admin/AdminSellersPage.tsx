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
    <AdminLayout
      title="Seller Approvals & Directory"
      subtitle="Verify seller applications, activate storefronts, or suspend non-compliant accounts"
    >
      <div className="bb-filter-pills">
        {['', 'pending', 'approved', 'suspended'].map((st) => (
          <button
            key={st || 'all'}
            type="button"
            className={filter === st ? 'is-active' : ''}
            onClick={() => setFilter(st)}
          >
            {st ? st.charAt(0).toUpperCase() + st.slice(1) : 'All Sellers'}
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
            <h2>Registered Sellers ({sellers.length})</h2>
          </div>
          <div className="table-responsive">
            <table className="bb-admin-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Business Name</th>
                  <th>Contact Phone</th>
                  <th>Status</th>
                  <th className="text-end">Actions</th>
                </tr>
              </thead>
              <tbody>
                {sellers.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="text-center py-5 text-muted">
                      No sellers match the selected filter.
                    </td>
                  </tr>
                ) : (
                  sellers.map((s) => (
                    <tr key={s.id}>
                      <td className="text-muted fw-semibold">#{s.id}</td>
                      <td>
                        <div className="fw-bold text-dark">{s.business_name}</div>
                        {s.description && <div className="small text-muted">{s.description}</div>}
                      </td>
                      <td>{s.contact_phone || '—'}</td>
                      <td>
                        <span
                          className={`bb-pill ${
                            s.status === 'approved'
                              ? 'is-success'
                              : s.status === 'pending'
                              ? 'is-warning'
                              : 'is-danger'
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
                              className="btn btn-success btn-sm px-3"
                              onClick={() => handleApprove(s.id)}
                            >
                              <i className="fa-solid fa-check me-1" /> Approve
                            </button>
                          )}
                          {s.status !== 'suspended' && (
                            <button
                              type="button"
                              className="btn btn-outline-danger btn-sm px-3"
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
