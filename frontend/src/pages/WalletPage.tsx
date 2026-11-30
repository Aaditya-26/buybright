import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { sellerAdminService, type WalletSummary } from '../services/sellerAdminService';

export const WalletPage: React.FC = () => {
  const { isAuthenticated, user } = useAuth();
  const [wallet, setWallet] = useState<WalletSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isAuthenticated || (user?.role !== 'customer' && user?.role !== 'seller')) {
      setLoading(false);
      return;
    }
    sellerAdminService
      .getWallet()
      .then(setWallet)
      .catch((err: any) => {
        setError(err?.response?.data?.detail || err?.message || 'Unable to load wallet.');
      })
      .finally(() => setLoading(false));
  }, [isAuthenticated, user?.role]);

  if (!isAuthenticated) {
    return (
      <div className="container py-5" style={{ minHeight: '60vh' }}>
        <div className="card shadow-sm border-0 p-4 mx-auto text-center" style={{ maxWidth: '520px' }}>
          <h1 className="h4 mb-2">Wallet &amp; Loyalty Points</h1>
          <p className="text-muted mb-3">Sign in to view your wallet balance and points ledger.</p>
          <Link to="/login" className="btn btn-primary">Sign In</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="container py-5" style={{ minHeight: '60vh' }}>
      <div className="d-flex justify-content-between align-items-center mb-4">
        <h1 className="h3 mb-0">Wallet &amp; Loyalty Points</h1>
        <Link to="/shop" className="btn btn-outline-primary btn-sm">Browse Shop</Link>
      </div>

      {loading ? (
        <div className="text-center py-5">
          <div className="spinner-border text-primary" role="status" />
        </div>
      ) : error ? (
        <div className="alert alert-danger">{error}</div>
      ) : wallet ? (
        <>
          <div className="row g-3 mb-4">
            <div className="col-md-4">
              <div className="card shadow-sm border-0 p-3">
                <div className="small text-muted">Loyalty Points Balance</div>
                <div className="h3 mb-0 text-primary">{wallet.points_balance} pts</div>
                <div className="small text-muted mt-1">
                  1 point = INR {Number(wallet.point_value).toLocaleString('en-IN')} (max {wallet.points_redeem_cap_percent}% of order subtotal)
                </div>
              </div>
            </div>
            <div className="col-md-4">
              <div className="card shadow-sm border-0 p-3">
                <div className="small text-muted">Cash Balance</div>
                <div className="h3 mb-0 text-success">
                  INR {Number(wallet.cash_balance).toLocaleString('en-IN')}
                </div>
              </div>
            </div>
            <div className="col-md-4">
              <div className="card shadow-sm border-0 p-3">
                <div className="small text-muted">Ledger Entries</div>
                <div className="h3 mb-0">{wallet.transactions.length}</div>
              </div>
            </div>
          </div>

          <div className="card shadow-sm border-0">
            <div className="card-header bg-white fw-semibold">Transaction Ledger</div>
            <div className="table-responsive">
              <table className="table table-hover align-middle mb-0">
                <thead className="table-light">
                  <tr>
                    <th>Type</th>
                    <th>Points</th>
                    <th>Cash</th>
                    <th>Description</th>
                    <th>Date</th>
                  </tr>
                </thead>
                <tbody>
                  {wallet.transactions.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="text-center py-4 text-muted">
                        No transactions yet.
                      </td>
                    </tr>
                  ) : (
                    wallet.transactions.map((tx) => (
                      <tr key={tx.id}>
                        <td><code>{tx.tx_type}</code></td>
                        <td className={tx.points_delta >= 0 ? 'text-success' : 'text-danger'}>
                          {tx.points_delta > 0 ? `+${tx.points_delta}` : tx.points_delta}
                        </td>
                        <td className={Number(tx.cash_delta) >= 0 ? 'text-success' : 'text-danger'}>
                          INR {Number(tx.cash_delta).toLocaleString('en-IN')}
                        </td>
                        <td>{tx.description || '—'}</td>
                        <td className="small text-muted">
                          {new Date(tx.created_at).toLocaleString('en-IN')}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
};

export default WalletPage;
