import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import Chart from 'chart.js/auto';
import { sellerAdminService, type AdminDashboard } from '../../services/sellerAdminService';
import {
  engagementService,
  type AuditLogItem,
  type StockMovementItem,
} from '../../services/engagementService';
import { AdminLayout } from './AdminLayout';

export const AdminDashboardPage: React.FC = () => {
  const [data, setData] = useState<AdminDashboard | null>(null);
  const [auditLogs, setAuditLogs] = useState<AuditLogItem[]>([]);
  const [stockMoves, setStockMoves] = useState<StockMovementItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const revenueCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const chartInstanceRef = useRef<Chart | null>(null);

  const loadDashboard = () => {
    setLoading(true);
    setError(null);
    Promise.all([
      sellerAdminService.getAdminDashboard(),
      engagementService.listAdminAuditLogs().catch(() => []),
      engagementService.listAdminStockMovements().catch(() => []),
    ])
      .then(([dash, logs, moves]) => {
        setData(dash);
        setAuditLogs(logs);
        setStockMoves(moves);
      })
      .catch((err: any) => {
        setError(err?.response?.data?.detail || err?.message || 'Unable to load dashboard analytics.');
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  useEffect(() => {
    if (!data || !revenueCanvasRef.current) return;
    if (chartInstanceRef.current) {
      chartInstanceRef.current.destroy();
    }

    chartInstanceRef.current = new Chart(revenueCanvasRef.current, {
      type: 'bar',
      data: {
        labels: ['Gross Merchandise Value (GMV)', 'Platform Commission Revenue'],
        datasets: [
          {
            label: 'INR Amount',
            data: [Number(data.gross_gmv), Number(data.platform_commission_revenue)],
            backgroundColor: ['#0f766e', '#f59e0b'],
            borderRadius: 10,
            barThickness: 56,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: (ctx) => `INR ${Number(ctx.parsed.y).toLocaleString('en-IN')}`,
            },
          },
        },
        scales: {
          x: {
            grid: { display: false },
          },
          y: {
            beginAtZero: true,
            ticks: {
              callback: (val) => `INR ${Number(val).toLocaleString('en-IN')}`,
            },
          },
        },
      },
    });

    return () => {
      if (chartInstanceRef.current) {
        chartInstanceRef.current.destroy();
        chartInstanceRef.current = null;
      }
    };
  }, [data]);

  return (
    <AdminLayout
      title="Platform Overview"
      subtitle="Real-time marketplace revenue, seller activity, audit history, and stock accountability"
      actions={
        <button type="button" className="btn btn-outline-dark btn-sm" onClick={loadDashboard} disabled={loading}>
          <i className="fa-solid fa-rotate me-1" /> Refresh
        </button>
      }
    >
      {loading ? (
        <div className="text-center py-5">
          <div className="spinner-border text-primary" role="status" />
          <p className="text-muted small mt-2">Loading analytics...</p>
        </div>
      ) : error ? (
        <div className="alert alert-danger rounded-3">{error}</div>
      ) : data ? (
        <>
          {/* 4 KPI Stat Cards */}
          <div className="bb-kpi-grid">
            <div className="bb-kpi-card">
              <div className="kpi-head">
                <span className="kpi-label">Gross GMV</span>
                <span className="kpi-icon teal"><i className="fa-solid fa-indian-rupee-sign" /></span>
              </div>
              <div className="kpi-value">INR {Number(data.gross_gmv).toLocaleString('en-IN')}</div>
              <div className="kpi-sub">Paid order merchandise volume</div>
            </div>

            <div className="bb-kpi-card">
              <div className="kpi-head">
                <span className="kpi-label">Commission Revenue</span>
                <span className="kpi-icon amber"><i className="fa-solid fa-coins" /></span>
              </div>
              <div className="kpi-value text-success">
                INR {Number(data.platform_commission_revenue).toLocaleString('en-IN')}
              </div>
              <div className="kpi-sub">Net marketplace earnings</div>
            </div>

            <div className="bb-kpi-card">
              <div className="kpi-head">
                <span className="kpi-label">Orders (Paid / Total)</span>
                <span className="kpi-icon blue"><i className="fa-solid fa-bag-shopping" /></span>
              </div>
              <div className="kpi-value">
                {data.paid_orders} <span className="fs-6 text-muted fw-normal">/ {data.total_orders}</span>
              </div>
              <div className="kpi-sub">Verified paid vs total checkouts</div>
            </div>

            <div className="bb-kpi-card">
              <div className="kpi-head">
                <span className="kpi-label">Sellers (Approved / Pending)</span>
                <span className="kpi-icon indigo"><i className="fa-solid fa-store" /></span>
              </div>
              <div className="kpi-value">
                {data.approved_sellers} <span className="fs-6 text-muted fw-normal">/ {data.pending_sellers}</span>
              </div>
              <div className="kpi-sub">
                {data.pending_sellers > 0 ? (
                  <Link to="/admin/sellers" className="text-decoration-none fw-semibold">
                    Review {data.pending_sellers} pending →
                  </Link>
                ) : (
                  'All seller applications reviewed'
                )}
              </div>
            </div>
          </div>

          {/* Chart & Marketplace Rules */}
          <div className="row g-4 mb-4">
            <div className="col-lg-7">
              <div className="bb-admin-card h-100">
                <div className="card-head">
                  <div>
                    <h2>Revenue Analytics</h2>
                    <div className="card-subtitle">GMV vs platform commission share (Chart.js)</div>
                  </div>
                  <span className="bb-pill is-info">Live Data</span>
                </div>
                <div className="card-pad">
                  <div className="bb-chart-box">
                    <canvas ref={revenueCanvasRef} />
                  </div>
                </div>
              </div>
            </div>

            <div className="col-lg-5">
              <div className="bb-admin-card h-100">
                <div className="card-head">
                  <div>
                    <h2>Revenue &amp; Catalog Summary</h2>
                    <div className="card-subtitle">Active settlement rule &amp; platform counts</div>
                  </div>
                  <Link to="/admin/settings" className="btn btn-outline-secondary btn-sm">
                    Configure
                  </Link>
                </div>
                <div className="card-pad d-flex flex-column justify-content-between h-100">
                  <div>
                    <div className="p-3 rounded-3 bg-light border mb-3">
                      <div className="small fw-bold text-uppercase text-muted mb-1">Active Revenue Formula</div>
                      <p className="mb-0 small text-dark">{data.revenue_rule}</p>
                    </div>

                    <div className="bb-mini-metrics">
                      <div className="mini-tile">
                        <div className="val">{data.total_users}</div>
                        <div className="lbl">Total Users</div>
                      </div>
                      <div className="mini-tile">
                        <div className="val">{data.total_customers}</div>
                        <div className="lbl">Customers</div>
                      </div>
                      <div className="mini-tile">
                        <div className="val">{data.total_products}</div>
                        <div className="lbl">Active Products</div>
                      </div>
                    </div>
                  </div>

                  <div className="d-flex flex-wrap gap-2 mt-4">
                    <Link to="/admin/payouts" className="btn btn-dark btn-sm flex-fill">
                      <i className="fa-solid fa-wallet me-1" /> Review Payouts
                    </Link>
                    <Link to="/admin/tickets" className="btn btn-outline-dark btn-sm flex-fill">
                      <i className="fa-solid fa-headset me-1" /> Open Tickets
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Audit Logs & Stock Movements */}
          <div className="row g-4">
            <div className="col-lg-6">
              <div className="bb-admin-card h-100">
                <div className="card-head">
                  <div>
                    <h2>Recent Admin Audit Logs</h2>
                    <div className="card-subtitle">Accountability trail of admin actions</div>
                  </div>
                  <span className="bb-pill is-neutral">{auditLogs.length} entries</span>
                </div>
                {auditLogs.length === 0 ? (
                  <div className="card-pad text-muted small text-center py-5">
                    No administrative actions recorded yet.
                  </div>
                ) : (
                  <div className="table-responsive" style={{ maxHeight: '300px' }}>
                    <table className="bb-admin-table">
                      <thead>
                        <tr>
                          <th>Action</th>
                          <th>Target</th>
                          <th>Details</th>
                          <th>Date</th>
                        </tr>
                      </thead>
                      <tbody>
                        {auditLogs.slice(0, 12).map((log) => (
                          <tr key={log.id}>
                            <td><code>{log.action}</code></td>
                            <td className="small fw-semibold">{log.entity_type} #{log.entity_id}</td>
                            <td className="small text-muted">{log.details || '—'}</td>
                            <td className="small text-muted text-nowrap">
                              {new Date(log.created_at).toLocaleDateString('en-IN')}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>

            <div className="col-lg-6">
              <div className="bb-admin-card h-100">
                <div className="card-head">
                  <div>
                    <h2>Inventory Stock Movements</h2>
                    <div className="card-subtitle">All seller &amp; checkout stock changes</div>
                  </div>
                  <span className="bb-pill is-neutral">{stockMoves.length} entries</span>
                </div>
                {stockMoves.length === 0 ? (
                  <div className="card-pad text-muted small text-center py-5">
                    No stock movements recorded yet.
                  </div>
                ) : (
                  <div className="table-responsive" style={{ maxHeight: '300px' }}>
                    <table className="bb-admin-table">
                      <thead>
                        <tr>
                          <th>Product</th>
                          <th>Event</th>
                          <th>Delta</th>
                          <th>Stock After</th>
                        </tr>
                      </thead>
                      <tbody>
                        {stockMoves.slice(0, 12).map((mv) => (
                          <tr key={mv.id}>
                            <td className="fw-semibold">{mv.product_name}</td>
                            <td><code>{mv.movement_type}</code></td>
                            <td className={`fw-bold ${mv.delta >= 0 ? 'text-success' : 'text-danger'}`}>
                              {mv.delta >= 0 ? `+${mv.delta}` : mv.delta}
                            </td>
                            <td className="fw-semibold">{mv.stock_after}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          </div>
        </>
      ) : null}
    </AdminLayout>
  );
};

export default AdminDashboardPage;
