import React, { useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { catalogService } from '../../services/catalogService';
import {
  sellerAdminService,
  type SellerProduct,
  type SellerProfile,
} from '../../services/sellerAdminService';
import {
  communityService,
  type SellerPlanItem,
  type SellerSubscriptionItem,
} from '../../services/communityService';
import { engagementService, type StockMovementItem } from '../../services/engagementService';
import type { Category } from '../../types';
import { SellerLayout } from './SellerLayout';

export const SellerProductsPage: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [products, setProducts] = useState<SellerProduct[]>([]);
  const [stockMovements, setStockMovements] = useState<StockMovementItem[]>([]);
  const [sellerPlans, setSellerPlans] = useState<SellerPlanItem[]>([]);
  const [sellerSub, setSellerSub] = useState<SellerSubscriptionItem | null>(null);
  const [planLoading, setPlanLoading] = useState(false);
  const [categories, setCategories] = useState<Category[]>([]);
  const [profile, setProfile] = useState<SellerProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Onboarding form (when user is customer)
  const [bizName, setBizName] = useState('');
  const [bizPhone, setBizPhone] = useState('');
  const [bizDesc, setBizDesc] = useState('');

  // New product form
  const [name, setName] = useState('');
  const [categoryId, setCategoryId] = useState<number>(0);
  const [price, setPrice] = useState('');
  const [stock, setStock] = useState('10');
  const [description, setDescription] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      if (user?.role === 'seller') {
        const [prods, cats, moves, plansRes, curSub] = await Promise.all([
          sellerAdminService.listSellerProducts(),
          catalogService.getCategories(),
          engagementService.listSellerStockMovements().catch(() => []),
          communityService.listPlans().catch(() => ({ seller_plans: [], prime_plans: [] })),
          communityService.getSellerSubscription().catch(() => null),
        ]);
        setProducts(prods);
        setCategories(cats);
        setStockMovements(moves);
        setSellerPlans(plansRes.seller_plans || []);
        setSellerSub(curSub);
        if (cats.length > 0 && categoryId === 0) {
          setCategoryId(Number(cats[0].id));
        }
      } else if (user?.role === 'customer') {
        try {
          const prof = await sellerAdminService.getSellerProfile();
          setProfile(prof);
        } catch (err: any) {
          if (err?.response?.status !== 404) {
            throw err;
          }
          setProfile(null);
        }
      }
    } catch (err: any) {
      setError(err?.response?.data?.detail || err?.message || 'Unable to load seller data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user) loadData();
  }, [user?.role]);

  const handleApplySeller = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const prof = await sellerAdminService.applySellerProfile({
        business_name: bizName,
        contact_phone: bizPhone || undefined,
        description: bizDesc || undefined,
      });
      setProfile(prof);
      showToast('Seller application submitted for admin approval.', 'success');
    } catch (err: any) {
      showToast(err?.response?.data?.detail || 'Application failed.', 'danger');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await sellerAdminService.createSellerProduct({
        category_id: categoryId,
        name,
        description: description || undefined,
        price,
        stock: Number(stock),
        image_url: imageUrl || undefined,
      });
      setName('');
      setPrice('');
      setStock('10');
      setDescription('');
      setImageUrl('');
      showToast('Product created!', 'success');
      await loadData();
    } catch (err: any) {
      showToast(err?.response?.data?.detail || 'Failed to create product.', 'danger');
    } finally {
      setSubmitting(false);
    }
  };

  const handleQuickStockUpdate = async (prod: SellerProduct, delta: number) => {
    const nextStock = Math.max(0, prod.stock + delta);
    try {
      await sellerAdminService.updateSellerProduct(prod.id, { stock: nextStock });
      await loadData();
    } catch (err: any) {
      showToast(err?.response?.data?.detail || 'Stock update failed.', 'danger');
    }
  };

  const handleToggleActive = async (prod: SellerProduct) => {
    try {
      if (prod.is_active) {
        await sellerAdminService.deactivateSellerProduct(prod.id);
      } else {
        await sellerAdminService.updateSellerProduct(prod.id, { is_active: true });
      }
      await loadData();
    } catch (err: any) {
      showToast(err?.response?.data?.detail || 'Status update failed.', 'danger');
    }
  };

  return (
    <SellerLayout title="Seller Products">
      {loading ? (
        <div className="text-center py-5">
          <div className="spinner-border text-primary" role="status" />
        </div>
      ) : error ? (
        <div className="alert alert-danger">{error}</div>
      ) : user?.role === 'customer' ? (
        <div className="card shadow-sm border-0 p-4 mx-auto" style={{ maxWidth: '600px' }}>
          {profile ? (
            <>
              <h2 className="h5 mb-2">Seller Application Status: {profile.status.toUpperCase()}</h2>
              <p className="text-muted mb-2">
                <strong>Business:</strong> {profile.business_name}
              </p>
              <p className="mb-0">
                Once an administrator approves your application, sign out and sign back in to manage your products.
              </p>
            </>
          ) : (
            <form onSubmit={handleApplySeller}>
              <h2 className="h5 mb-3">Apply to Become a Seller</h2>
              <div className="mb-3">
                <label className="form-label">Business Name</label>
                <input
                  type="text"
                  className="form-control"
                  value={bizName}
                  onChange={(e) => setBizName(e.target.value)}
                  required
                />
              </div>
              <div className="mb-3">
                <label className="form-label">Contact Phone</label>
                <input
                  type="text"
                  className="form-control"
                  value={bizPhone}
                  onChange={(e) => setBizPhone(e.target.value)}
                />
              </div>
              <div className="mb-3">
                <label className="form-label">Description</label>
                <textarea
                  className="form-control"
                  rows={2}
                  value={bizDesc}
                  onChange={(e) => setBizDesc(e.target.value)}
                />
              </div>
              <button type="submit" className="btn btn-primary" disabled={submitting}>
                {submitting ? 'Submitting...' : 'Submit Seller Application'}
              </button>
            </form>
          )}
        </div>
      ) : (
        <>
          {sellerPlans.length > 0 && (
            <div className="card shadow-sm border-0 p-3 mb-4 bg-light">
              <div className="d-flex flex-wrap justify-content-between align-items-center gap-3">
                <div>
                  <span className="badge bg-primary me-2">Seller Plan</span>
                  <strong>
                    {sellerSub
                      ? `${sellerSub.plan.name} (${sellerSub.plan.commission_percent}% commission)`
                      : 'Default Platform Plan'}
                  </strong>
                  {sellerSub && (
                    <span className="small text-muted ms-2">
                      Valid until {new Date(sellerSub.expires_at).toLocaleDateString('en-IN')}
                    </span>
                  )}
                </div>
                <div className="d-flex flex-wrap gap-2">
                  {sellerPlans.map((plan) => {
                    const isCurrent = sellerSub?.plan.id === plan.id;
                    return (
                      <button
                        key={plan.id}
                        type="button"
                        disabled={isCurrent || planLoading}
                        className={`btn btn-sm ${isCurrent ? 'btn-success' : 'btn-outline-primary'}`}
                        onClick={async () => {
                          setPlanLoading(true);
                          try {
                            const updated = await communityService.subscribeSellerPlan(plan.id);
                            setSellerSub(updated);
                            showToast(`Subscribed to ${plan.name}!`, 'success');
                          } catch (err: any) {
                            showToast(err?.response?.data?.detail || 'Subscription failed.', 'danger');
                          } finally {
                            setPlanLoading(false);
                          }
                        }}
                      >
                        {plan.name} ({plan.commission_percent}% fee • INR {plan.monthly_price}/mo)
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
          <div className="row g-4">
          <div className="col-lg-4">
            <form className="card shadow-sm border-0 p-4" onSubmit={handleCreateProduct}>
              <h2 className="h5 mb-3">Add New Product</h2>
              <div className="mb-2">
                <label className="form-label small fw-semibold">Category</label>
                <select
                  className="form-select"
                  value={categoryId}
                  onChange={(e) => setCategoryId(Number(e.target.value))}
                  required
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title}
                    </option>
                  ))}
                </select>
              </div>
              <div className="mb-2">
                <label className="form-label small fw-semibold">Product Name</label>
                <input
                  type="text"
                  className="form-control"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>
              <div className="row g-2 mb-2">
                <div className="col-6">
                  <label className="form-label small fw-semibold">Price (INR)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    className="form-control"
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    required
                  />
                </div>
                <div className="col-6">
                  <label className="form-label small fw-semibold">Stock</label>
                  <input
                    type="number"
                    min="0"
                    className="form-control"
                    value={stock}
                    onChange={(e) => setStock(e.target.value)}
                    required
                  />
                </div>
              </div>
              <div className="mb-2">
                <label className="form-label small fw-semibold">Image URL (optional)</label>
                <input
                  type="url"
                  className="form-control"
                  value={imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                />
              </div>
              <div className="mb-3">
                <label className="form-label small fw-semibold">Description</label>
                <textarea
                  className="form-control"
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </div>
              <button type="submit" className="btn btn-primary w-100" disabled={submitting}>
                {submitting ? 'Saving...' : 'Create Product'}
              </button>
            </form>
          </div>

          <div className="col-lg-8">
            <div className="card shadow-sm border-0">
              <div className="table-responsive">
                <table className="table table-hover align-middle mb-0">
                  <thead className="table-light">
                    <tr>
                      <th>Product</th>
                      <th>Category</th>
                      <th>Price</th>
                      <th>Stock</th>
                      <th>Status</th>
                      <th className="text-end">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {products.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="text-center py-4 text-muted">
                          No products listed yet.
                        </td>
                      </tr>
                    ) : (
                      products.map((p) => (
                        <tr key={p.id}>
                          <td className="fw-semibold">{p.name}</td>
                          <td>{p.category.name}</td>
                          <td>INR {Number(p.price).toLocaleString('en-IN')}</td>
                          <td>
                            <div className="d-flex align-items-center gap-1">
                              <button
                                type="button"
                                className="btn btn-outline-secondary btn-sm py-0 px-2"
                                onClick={() => handleQuickStockUpdate(p, -1)}
                              >
                                -
                              </button>
                              <span className="px-1">{p.stock}</span>
                              <button
                                type="button"
                                className="btn btn-outline-secondary btn-sm py-0 px-2"
                                onClick={() => handleQuickStockUpdate(p, 1)}
                              >
                                +
                              </button>
                            </div>
                          </td>
                          <td>
                            <span className={`badge ${p.is_active ? 'bg-success' : 'bg-secondary'}`}>
                              {p.is_active ? 'Active' : 'Inactive'}
                            </span>
                          </td>
                          <td className="text-end">
                            <button
                              type="button"
                              className={`btn btn-sm ${
                                p.is_active ? 'btn-outline-danger' : 'btn-outline-success'
                              }`}
                              onClick={() => handleToggleActive(p)}
                            >
                              {p.is_active ? 'Deactivate' : 'Activate'}
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {stockMovements.length > 0 && (
              <div className="card shadow-sm border-0 p-4 mt-4">
                <h3 className="h6 fw-bold mb-3">Inventory Stock Movement History</h3>
                <div className="table-responsive" style={{ maxHeight: '240px' }}>
                  <table className="table table-sm align-middle mb-0">
                    <thead>
                      <tr>
                        <th>Product</th>
                        <th>Reason</th>
                        <th>Change</th>
                        <th>Stock After</th>
                        <th>Date</th>
                      </tr>
                    </thead>
                    <tbody>
                      {stockMovements.slice(0, 15).map((mv) => (
                        <tr key={mv.id}>
                          <td className="small fw-semibold">{mv.product_name}</td>
                          <td className="small"><code>{mv.movement_type}</code></td>
                          <td className={`small fw-bold ${mv.delta >= 0 ? 'text-success' : 'text-danger'}`}>
                            {mv.delta >= 0 ? `+${mv.delta}` : mv.delta}
                          </td>
                          <td className="small">{mv.stock_after}</td>
                          <td className="small text-muted">
                            {new Date(mv.created_at).toLocaleDateString('en-IN')}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        </div>
        </>
      )}
    </SellerLayout>
  );
};

export default SellerProductsPage;
