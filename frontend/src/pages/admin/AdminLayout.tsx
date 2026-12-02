import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

interface AdminLayoutProps {
  title: string;
  children: React.ReactNode;
}

export const AdminLayout: React.FC<AdminLayoutProps> = ({ title, children }) => {
  const { isAuthenticated, user, logout } = useAuth();
  const location = useLocation();

  if (!isAuthenticated) {
    return (
      <div className="container py-5" style={{ minHeight: '60vh' }}>
        <div className="card shadow-sm border-0 p-4 mx-auto text-center" style={{ maxWidth: '520px' }}>
          <h1 className="h4 mb-2">Admin Portal</h1>
          <p className="text-muted mb-3">Sign in with an administrator account to continue.</p>
          <Link to="/login" className="btn btn-primary">Sign In</Link>
        </div>
      </div>
    );
  }

  if (user?.role !== 'admin') {
    return (
      <div className="container py-5" style={{ minHeight: '60vh' }}>
        <div className="alert alert-danger mx-auto text-center p-4" style={{ maxWidth: '540px' }}>
          <h2 className="h5 mb-2">Access Denied</h2>
          <p className="mb-3">Only administrator accounts can access the Admin Portal.</p>
          <Link to="/" className="btn btn-outline-danger btn-sm">Back to Storefront</Link>
        </div>
      </div>
    );
  }

  const navItems = [
    { to: '/admin/dashboard', label: 'Dashboard' },
    { to: '/admin/sellers', label: 'Sellers' },
    { to: '/admin/payouts', label: 'Payouts' },
    { to: '/admin/tickets', label: 'Tickets' },
    { to: '/admin/settings', label: 'Settings' },
  ];

  return (
    <div className="container py-4" style={{ minHeight: '75vh' }}>
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-3 mb-4 pb-3 border-bottom">
        <div>
          <span className="badge bg-dark text-white mb-1">Admin Portal</span>
          <h1 className="h3 mb-0">{title}</h1>
        </div>
        <div className="d-flex flex-wrap align-items-center gap-2">
          <div className="btn-group" role="group" aria-label="Admin navigation">
            {navItems.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className={`btn btn-sm ${
                  location.pathname === item.to ? 'btn-dark' : 'btn-outline-dark'
                }`}
              >
                {item.label}
              </Link>
            ))}
          </div>
          <Link to="/" className="btn btn-outline-secondary btn-sm">Storefront</Link>
          <button type="button" className="btn btn-outline-danger btn-sm" onClick={logout}>
            Sign Out
          </button>
        </div>
      </div>
      {children}
    </div>
  );
};
