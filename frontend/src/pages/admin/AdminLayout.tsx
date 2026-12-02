import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

interface AdminLayoutProps {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}

const ADMIN_NAV = [
  { to: '/admin/dashboard', label: 'Dashboard', icon: 'fa-solid fa-chart-pie' },
  { to: '/admin/sellers', label: 'Sellers', icon: 'fa-solid fa-store' },
  { to: '/admin/payouts', label: 'Payouts', icon: 'fa-solid fa-wallet' },
  { to: '/admin/tickets', label: 'Support Tickets', icon: 'fa-solid fa-headset' },
  { to: '/admin/settings', label: 'Platform Settings', icon: 'fa-solid fa-sliders' },
];

export const AdminLayout: React.FC<AdminLayoutProps> = ({
  title,
  subtitle = 'Manage marketplace operations, sellers, payouts, and live rules',
  actions,
  children,
}) => {
  const { isAuthenticated, user, logout } = useAuth();
  const location = useLocation();

  if (!isAuthenticated) {
    return (
      <div className="min-vh-100 d-flex align-items-center justify-content-center bg-light p-4">
        <div className="card shadow-sm border-0 p-4 text-center" style={{ maxWidth: '460px', width: '100%', borderRadius: '16px' }}>
          <img src="/images/logo-icon.svg" alt="BuyBright" style={{ width: '48px', height: '48px', margin: '0 auto 12px' }} />
          <h1 className="h4 fw-bold mb-2">BuyBright Admin Portal</h1>
          <p className="text-muted small mb-4">Sign in with an administrator account to access platform controls.</p>
          <Link to="/login" className="btn btn-primary w-100">Sign In as Admin</Link>
        </div>
      </div>
    );
  }

  if (user?.role !== 'admin') {
    return (
      <div className="min-vh-100 d-flex align-items-center justify-content-center bg-light p-4">
        <div className="card shadow-sm border-0 p-4 text-center" style={{ maxWidth: '480px', width: '100%', borderRadius: '16px' }}>
          <div className="text-danger fs-2 mb-2">
            <i className="fa-solid fa-shield-halved" />
          </div>
          <h2 className="h5 fw-bold mb-2">Administrator Access Required</h2>
          <p className="text-muted small mb-4">
            You are signed in as <strong>{user?.email}</strong> ({user?.role}). Only administrator accounts can view this portal.
          </p>
          <div className="d-flex justify-content-center gap-2">
            <Link to="/" className="btn btn-outline-secondary btn-sm">Back to Storefront</Link>
            <button type="button" className="btn btn-outline-danger btn-sm" onClick={logout}>
              Sign Out
            </button>
          </div>
        </div>
      </div>
    );
  }

  const initials = (user.name || user.email || 'A').slice(0, 2).toUpperCase();

  return (
    <div className="bb-admin-shell">
      <aside className="bb-admin-sidebar">
        <Link to="/admin/dashboard" className="bb-admin-brand">
          <img src="/images/logo-icon.svg" alt="BuyBright" />
          <div className="brand-text">
            <strong>BuyBright</strong>
            <span>Admin Control</span>
          </div>
        </Link>

        <nav className="bb-admin-nav" aria-label="Admin sidebar navigation">
          {ADMIN_NAV.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              className={`bb-admin-nav-link ${location.pathname === item.to ? 'is-active' : ''}`}
            >
              <i className={item.icon} />
              <span>{item.label}</span>
            </Link>
          ))}
        </nav>

        <div className="bb-admin-sidebar-footer">
          <div className="admin-user-pill">
            <div className="avatar-circle">{initials}</div>
            <div className="user-meta">
              <div className="name">{user.name || 'Platform Admin'}</div>
              <div className="email">{user.email}</div>
            </div>
          </div>

          <div className="footer-actions">
            <Link to="/">
              <i className="fa-solid fa-store me-1" /> Store
            </Link>
            <button type="button" className="btn-logout" onClick={logout}>
              <i className="fa-solid fa-right-from-bracket me-1" /> Sign Out
            </button>
          </div>
        </div>
      </aside>

      <div className="bb-admin-main">
        {/* Mobile navigation strip */}
        <div className="bb-admin-mobile-nav">
          {ADMIN_NAV.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              className={location.pathname === item.to ? 'is-active' : ''}
            >
              <i className={`${item.icon} me-1`} />
              {item.label}
            </Link>
          ))}
          <Link to="/">Store</Link>
        </div>

        <header className="bb-admin-topbar">
          <div className="topbar-titles">
            <div className="eyebrow">BuyBright Marketplace • Admin Portal</div>
            <h1>{title}</h1>
            {subtitle && <div className="small text-muted mt-1">{subtitle}</div>}
          </div>
          {actions && <div className="d-flex align-items-center gap-2">{actions}</div>}
        </header>

        <main className="bb-admin-content">{children}</main>
      </div>
    </div>
  );
};
