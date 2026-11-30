import React, { useEffect, useState } from 'react';
import { useToast } from '../../context/ToastContext';
import { sellerAdminService, type PlatformSetting } from '../../services/sellerAdminService';
import { AdminLayout } from './AdminLayout';

export const AdminSettingsPage: React.FC = () => {
  const { showToast } = useToast();
  const [settings, setSettings] = useState<PlatformSetting[]>([]);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadSettings = async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await sellerAdminService.listSettings();
      setSettings(list);
      const map: Record<string, string> = {};
      list.forEach((s) => {
        map[s.key] = s.value;
      });
      setDrafts(map);
    } catch (err: any) {
      setError(err?.response?.data?.detail || err?.message || 'Unable to load settings.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSettings();
  }, []);

  const handleSave = async (key: string) => {
    try {
      await sellerAdminService.updateSetting(key, drafts[key] ?? '');
      showToast(`Setting "${key}" updated.`, 'success');
      await loadSettings();
    } catch (err: any) {
      showToast(err?.response?.data?.detail || 'Failed to update setting.', 'danger');
    }
  };

  return (
    <AdminLayout title="Platform Settings">
      {loading ? (
        <div className="text-center py-5">
          <div className="spinner-border text-dark" role="status" />
        </div>
      ) : error ? (
        <div className="alert alert-danger">{error}</div>
      ) : (
        <div className="card shadow-sm border-0">
          <div className="table-responsive">
            <table className="table align-middle mb-0">
              <thead className="table-light">
                <tr>
                  <th>Key</th>
                  <th>Type</th>
                  <th>Description</th>
                  <th>Value</th>
                  <th className="text-end">Save</th>
                </tr>
              </thead>
              <tbody>
                {settings.map((s) => (
                  <tr key={s.key}>
                    <td className="fw-semibold"><code>{s.key}</code></td>
                    <td><span className="badge bg-light text-dark border">{s.value_type}</span></td>
                    <td className="small text-muted">{s.description || '—'}</td>
                    <td style={{ minWidth: '180px' }}>
                      <input
                        type="text"
                        className="form-control form-control-sm"
                        value={drafts[s.key] ?? ''}
                        onChange={(e) => setDrafts((prev) => ({ ...prev, [s.key]: e.target.value }))}
                      />
                    </td>
                    <td className="text-end">
                      <button
                        type="button"
                        className="btn btn-dark btn-sm"
                        onClick={() => handleSave(s.key)}
                      >
                        Save
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </AdminLayout>
  );
};

export default AdminSettingsPage;
