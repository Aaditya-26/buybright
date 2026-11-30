import React, { useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { catalogService } from '../../services/catalogService';
import {
  sellerAdminService,
  type SellerProduct,
  type SellerProfile,
} from '../../services/sellerAdminService';
import type { Category } from '../../types';
import { SellerLayout } from './SellerLayout';

export const SellerProductsPage: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [products, setProducts] = useState<SellerProduct[]>([]);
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
        const [prods, cats] = await Promise.all([
          sellerAdminService.listSellerProducts(),
          catalogService.getCategories(),
        ]);
        setProducts(prods);
        setCategories(cats);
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
          </div>
        </div>
      )}
    </SellerLayout>
  );
};

export default SellerProductsPage;
