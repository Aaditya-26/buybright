import React, { useEffect, useState } from 'react';
import {
  sellerAdminService,
  type SellerEarnings,
  type SellerPayoutsSummary,
} from '../../services/sellerAdminService';
import { SellerLayout } from './SellerLayout';
import { useToast } from '../../context/ToastContext';

export const SellerEarningsPage: React.FC = () => {
  const { showToast } = useToast();
  const [earnings, setEarnings] = useState<SellerEarnings | null>(null);
  const [payoutsData, setPayoutsData] = useState<SellerPayoutsSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Payout request modal/form state
  const [payoutAmount, setPayoutAmount] = useState('');
  const [payoutNotes, setPayoutNotes] = useState('');
  const [submittingPayout, setSubmittingPayout] = useState(false);
  const [payoutError, setPayoutError] = useState<string | null>(null);
  const [showPayoutModal, setShowPayoutModal] = useState(false);

  const loadData = async () => {
    try {
      setLoading(true);
      setError(null);
      const [earningsRes, payoutsRes] = await Promise.all([
        sellerAdminService.getSellerEarnings(),
        sellerAdminService.listSellerPayouts(),
      ]);
      setEarnings(earningsRes);
      setPayoutsData(payoutsRes);
    } catch (err: any) {
      setError(err?.response?.data?.detail || err?.message || 'Unable to load earnings.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleRequestPayout = async (e: React.FormEvent) => {
    e.preventDefault();
    setPayoutError(null);
    const amountNum = parseFloat(payoutAmount);
    if (isNaN(amountNum) || amountNum <= 0) {
      setPayoutError('Please enter a valid amount greater than 0.');
      return;
    }

    const available = Number(payoutsData?.available_balance || 0);
    if (amountNum > available) {
      setPayoutError(`Amount cannot exceed available cash balance (INR ${available.toLocaleString('en-IN')}).`);
      return;
    }

    try {
      setSubmittingPayout(true);
      await sellerAdminService.requestSellerPayout(amountNum.toFixed(2), payoutNotes.trim() || undefined);
      showToast('Payout request submitted successfully!', 'success', 'Payout Requested');
      setShowPayoutModal(false);
      setPayoutAmount('');
      setPayoutNotes('');
      await loadData();
    } catch (err: any) {
      setPayoutError(err?.response?.data?.detail || err?.message || 'Failed to submit payout request.');
    } finally {
      setSubmittingPayout(false);
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'approved':
        return <span className="badge bg-success">Approved</span>;
      case 'rejected':
        return <span className="badge bg-danger">Rejected</span>;
      default:
        return <span className="badge bg-warning text-dark">Pending</span>;
    }
  };

  return (
    <SellerLayout title="Seller Earnings & Commission">
      {loading ? (
        <div className="text-center py-5">
          <div className="spinner-border text-primary" role="status" />
        </div>
      ) : error ? (
        <div className="alert alert-danger">{error}</div>
      ) : earnings ? (
        <>
          <div className="row g-3 mb-4">
            <div className="col-md-3">
              <div className="card shadow-sm border-0 p-3">
                <div className="small text-muted">Total Orders</div>
                <div className="h4 mb-0">{earnings.total_orders}</div>
              </div>
            </div>
            <div className="col-md-3">
              <div className="card shadow-sm border-0 p-3">
                <div className="small text-muted">Gross Subtotal</div>
                <div className="h4 mb-0">INR {Number(earnings.gross_subtotal).toLocaleString('en-IN')}</div>
              </div>
            </div>
            <div className="col-md-3">
              <div className="card shadow-sm border-0 p-3">
                <div className="small text-muted">Platform Commission</div>
                <div className="h4 mb-0 text-danger">INR {Number(earnings.total_commission).toLocaleString('en-IN')}</div>
              </div>
            </div>
            <div className="col-md-3">
              <div className="card shadow-sm border-0 p-3">
                <div className="small text-muted">Net Earnings</div>
                <div className="h4 mb-0 text-success">INR {Number(earnings.net_earnings).toLocaleString('en-IN')}</div>
              </div>
            </div>
          </div>

          {/* Available Cash & Payout Action */}
          <div className="card shadow-sm border-0 p-4 mb-4">
            <div className="d-flex flex-wrap justify-content-between align-items-center gap-3">
              <div>
                <h2 className="h5 mb-1">Available Payout Balance</h2>
                <p className="text-muted small mb-0">
                  Ready to withdraw into your bank account.
                </p>
              </div>
              <div className="d-flex align-items-center gap-3">
                <div className="h3 mb-0 text-primary fw-bold">
                  INR {Number(payoutsData?.available_balance || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                </div>
                <button
                  className="btn btn-primary"
                  onClick={() => setShowPayoutModal(true)}
                  disabled={Number(payoutsData?.available_balance || 0) <= 0}
                >
                  Request Payout
                </button>
              </div>
            </div>
          </div>

          <div className="alert alert-info mb-4">
            <strong>Earnings Rule:</strong> Net Earnings = Gross Subtotal − Platform Commission (snapshotted at checkout from the database <code>commission_percent</code> setting).
          </div>

          {/* Payout History */}
          <div className="card shadow-sm border-0 p-4">
            <h2 className="h5 mb-3">Payout Requests History</h2>
            {!payoutsData?.payouts || payoutsData.payouts.length === 0 ? (
              <p className="text-muted mb-0">No payout requests have been submitted yet.</p>
            ) : (
              <div className="table-responsive">
                <table className="table table-hover align-middle mb-0">
                  <thead className="table-light">
                    <tr>
                      <th>ID</th>
                      <th>Requested Date</th>
                      <th>Amount</th>
                      <th>Status</th>
                      <th>Notes</th>
                      <th>Reviewed At</th>
                    </tr>
                  </thead>
                  <tbody>
                    {payoutsData.payouts.map((p) => (
                      <tr key={p.id}>
                        <td>#{p.id}</td>
                        <td>{new Date(p.created_at).toLocaleDateString()}</td>
                        <td className="fw-semibold">INR {Number(p.amount).toLocaleString('en-IN')}</td>
                        <td>{getStatusBadge(p.status)}</td>
                        <td className="text-muted small">{p.notes || '—'}</td>
                        <td className="small">
                          {p.reviewed_at ? new Date(p.reviewed_at).toLocaleString() : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Request Payout Modal */}
          {showPayoutModal && (
            <div className="modal show d-block" tabIndex={-1} style={{ backgroundColor: 'rgba(0,0,0,0.5)' }}>
              <div className="modal-dialog modal-dialog-centered">
                <div className="modal-content border-0 shadow">
                  <form onSubmit={handleRequestPayout}>
                    <div className="modal-header">
                      <h5 className="modal-title">Request Payout</h5>
                      <button
                        type="button"
                        className="btn-close"
                        onClick={() => setShowPayoutModal(false)}
                        aria-label="Close"
                      />
                    </div>
                    <div className="modal-body">
                      {payoutError && <div className="alert alert-danger">{payoutError}</div>}
                      <p className="small text-muted mb-3">
                        Maximum withdrawable right now: <strong>INR {Number(payoutsData?.available_balance || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</strong>
                      </p>
                      <div className="mb-3">
                        <label className="form-label fw-semibold">Amount (INR)</label>
                        <input
                          type="number"
                          step="0.01"
                          min="1"
                          max={Number(payoutsData?.available_balance || 0)}
                          className="form-control"
                          value={payoutAmount}
                          onChange={(e) => setPayoutAmount(e.target.value)}
                          placeholder="e.g. 500"
                          required
                        />
                      </div>
                      <div className="mb-3">
                        <label className="form-label fw-semibold">Notes / Bank Reference (Optional)</label>
                        <textarea
                          className="form-control"
                          rows={2}
                          value={payoutNotes}
                          onChange={(e) => setPayoutNotes(e.target.value)}
                          placeholder="Bank details or reason for request"
                        />
                      </div>
                    </div>
                    <div className="modal-footer">
                      <button
                        type="button"
                        className="btn btn-secondary"
                        onClick={() => setShowPayoutModal(false)}
                      >
                        Cancel
                      </button>
                      <button type="submit" className="btn btn-primary" disabled={submittingPayout}>
                        {submittingPayout ? 'Submitting...' : 'Submit Request'}
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            </div>
          )}
        </>
      ) : null}
    </SellerLayout>
  );
};

export default SellerEarningsPage;
