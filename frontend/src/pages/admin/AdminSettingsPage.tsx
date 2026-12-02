import React, { useEffect, useState } from 'react';
import { useToast } from '../../context/ToastContext';
import { sellerAdminService, type PlatformSetting } from '../../services/sellerAdminService';
import { AdminLayout } from './AdminLayout';

export const AdminSettingsPage: React.FC = () => {
  const { showToast } = useToast();
  const [settings, setSettings] = useState<PlatformSetting[]>([]);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [savingKey, setSavingKey] = useState<string | null>(null);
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
    setSavingKey(key);
    try {
      await sellerAdminService.updateSetting(key, drafts[key] ?? '');
      showToast(`Setting "${key}" updated.`, 'success');
      await loadSettings();
    } catch (err: any) {
      showToast(err?.response?.data?.detail || 'Failed to update setting.', 'danger');
    } finally {
      setSavingKey(null);
    }
  };

  return (
    <AdminLayout
      title="Platform Runtime Settings"
      subtitle="Database-backed commission percentages, delivery fees, loyalty point rules, and security lockouts"
    >
      {loading ? (
        <div className="text-center py-5">
          <div className="spinner-border text-primary" role="status" />
        </div>
      ) : error ? (
        <div className="alert alert-danger rounded-3">{error}</div>
      ) : (
        <div className="bb-admin-card">
          <div className="card-head">
            <div>
              <h2>Configuration Parameters ({settings.length})</h2>
              <div className="card-subtitle">Changes apply immediately to subsequent checkouts and logins</div>
            </div>
          </div>
          <div className="table-responsive">
            <table className="bb-admin-table">
              <thead>
                <tr>
                  <th>Setting Key</th>
                  <th>Type</th>
                  <th>Description</th>
                  <th>Value</th>
                  <th className="text-end">Action</th>
                </tr>
              </thead>
              <tbody>
                {settings.map((s) => {
                  const isDirty = (drafts[s.key] ?? '') !== s.value;
                  return (
                    <tr key={s.key}>
                      <td className="fw-bold"><code>{s.key}</code></td>
                      <td><span className="bb-pill is-neutral">{s.value_type}</span></td>
                      <td className="small text-muted">{s.description || '—'}</td>
                      <td style={{ minWidth: '190px' }}>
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
                          className={`btn btn-sm px-3 ${isDirty ? 'btn-primary' : 'btn-dark'}`}
                          disabled={savingKey === s.key}
                          onClick={() => handleSave(s.key)}
                        >
                          {savingKey === s.key ? 'Saving...' : 'Save'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </AdminLayout>
  );
};

export default AdminSettingsPage;
