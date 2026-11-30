import React, { useEffect, useRef, useState } from 'react';
import Chart from 'chart.js/auto';
import { sellerAdminService, type AdminDashboard } from '../../services/sellerAdminService';
import { AdminLayout } from './AdminLayout';

export const AdminDashboardPage: React.FC = () => {
  const [data, setData] = useState<AdminDashboard | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const revenueCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const chartInstanceRef = useRef<Chart | null>(null);

  useEffect(() => {
    sellerAdminService
      .getAdminDashboard()
      .then(setData)
      .catch((err: any) => {
        setError(err?.response?.data?.detail || err?.message || 'Unable to load dashboard analytics.');
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!data || !revenueCanvasRef.current) return;
    if (chartInstanceRef.current) {
      chartInstanceRef.current.destroy();
    }

    chartInstanceRef.current = new Chart(revenueCanvasRef.current, {
      type: 'bar',
      data: {
        labels: ['Gross GMV (INR)', 'Platform Commission Revenue (INR)'],
        datasets: [
          {
            label: 'Marketplace Revenue Breakdown',
            data: [Number(data.gross_gmv), Number(data.platform_commission_revenue)],
            backgroundColor: ['#0f766e', '#f59e0b'],
            borderRadius: 6,
          },
        ],
      },
      options: {
        responsive: true,
        plugins: {
          legend: { display: false },
        },
        scales: {
          y: { beginAtZero: true },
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
    <AdminLayout title="Admin Dashboard">
      {loading ? (
        <div className="text-center py-5">
          <div className="spinner-border text-dark" role="status" />
        </div>
      ) : error ? (
        <div className="alert alert-danger">{error}</div>
      ) : data ? (
        <>
          <div className="row g-3 mb-4">
            <div className="col-6 col-md-3">
              <div className="card shadow-sm border-0 p-3">
                <div className="small text-muted">Gross GMV</div>
                <div className="h4 mb-0">INR {Number(data.gross_gmv).toLocaleString('en-IN')}</div>
              </div>
            </div>
            <div className="col-6 col-md-3">
              <div className="card shadow-sm border-0 p-3">
                <div className="small text-muted">Commission Revenue</div>
                <div className="h4 mb-0 text-success">
                  INR {Number(data.platform_commission_revenue).toLocaleString('en-IN')}
                </div>
              </div>
            </div>
            <div className="col-6 col-md-3">
              <div className="card shadow-sm border-0 p-3">
                <div className="small text-muted">Orders (Paid / Total)</div>
                <div className="h4 mb-0">
                  {data.paid_orders} / {data.total_orders}
                </div>
              </div>
            </div>
            <div className="col-6 col-md-3">
              <div className="card shadow-sm border-0 p-3">
                <div className="small text-muted">Sellers (Approved / Pending)</div>
                <div className="h4 mb-0">
                  {data.approved_sellers} / {data.pending_sellers}
                </div>
              </div>
            </div>
          </div>

          <div className="row g-4 align-items-stretch">
            <div className="col-lg-7">
              <div className="card shadow-sm border-0 p-4 h-100">
                <h2 className="h5 mb-3">Revenue Analytics (Chart.js)</h2>
                <canvas ref={revenueCanvasRef} height={150} />
              </div>
            </div>
            <div className="col-lg-5">
              <div className="card shadow-sm border-0 p-4 h-100 bg-light">
                <h2 className="h5 mb-2">Revenue Calculation Rule</h2>
                <p className="mb-3">{data.revenue_rule}</p>
                <hr />
                <div className="small text-muted">
                  <div><strong>Total Users:</strong> {data.total_users}</div>
                  <div><strong>Customers:</strong> {data.total_customers}</div>
                  <div><strong>Active Products:</strong> {data.total_products}</div>
                </div>
              </div>
            </div>
          </div>
        </>
      ) : null}
    </AdminLayout>
  );
};

export default AdminDashboardPage;
