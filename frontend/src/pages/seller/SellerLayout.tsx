import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

interface SellerLayoutProps {
  title: string;
  children: React.ReactNode;
}

export const SellerLayout: React.FC<SellerLayoutProps> = ({ title, children }) => {
  const { isAuthenticated, user } = useAuth();
  const location = useLocation();

  if (!isAuthenticated) {
    return (
      <div className="container py-5" style={{ minHeight: '60vh' }}>
        <div className="card shadow-sm border-0 p-4 mx-auto text-center" style={{ maxWidth: '520px' }}>
          <h1 className="h4 mb-2">Seller Portal</h1>
          <p className="text-muted mb-3">Please sign in to access your seller workspace.</p>
          <Link to="/login" className="btn btn-primary">Sign In</Link>
        </div>
      </div>
    );
  }

  if (user?.role === 'admin') {
    return (
      <div className="container py-5" style={{ minHeight: '60vh' }}>
        <div className="alert alert-warning mx-auto" style={{ maxWidth: '560px' }}>
          Admin accounts cannot access seller-only endpoints. Use the <Link to="/admin/dashboard">Admin Portal</Link>.
        </div>
      </div>
    );
  }

  const navItems = [
    { to: '/seller/products', label: 'My Products' },
    { to: '/seller/orders', label: 'Orders' },
    { to: '/seller/earnings', label: 'Earnings' },
  ];

  return (
    <div className="container py-4" style={{ minHeight: '65vh' }}>
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-3 mb-4 pb-3 border-bottom">
        <div>
          <span className="badge bg-teal text-white mb-1" style={{ backgroundColor: '#008080' }}>
            Seller Workspace
          </span>
          <h1 className="h3 mb-0">{title}</h1>
        </div>
        <div className="btn-group" role="group" aria-label="Seller navigation">
          {navItems.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              className={`btn btn-sm ${
                location.pathname === item.to ? 'btn-primary' : 'btn-outline-primary'
              }`}
            >
              {item.label}
            </Link>
          ))}
        </div>
      </div>
      {children}
    </div>
  );
};
