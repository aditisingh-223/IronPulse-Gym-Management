import React, { useEffect, useState } from 'react';
import { Calendar, Plus, Save, Shield, Trash2, Upload } from 'lucide-react';
import { api } from '../api/client';
import { formatISTDate } from '../utils/format';
import { ErrorState, GlassCard, LoadingState, Pagination } from '../components/UI';

export default function SettingsPage() {
  const [settings, setSettings] = useState(null);
  const [auditLogs, setAuditLogs] = useState([]);
  const [auditPage, setAuditPage] = useState(1);
  const [auditPagination, setAuditPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [holidayForm, setHolidayForm] = useState({ date: '', name: '' });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState('');

  const loadAll = async (p = auditPage) => {
    setLoading(true);
    setError('');
    try {
      const [sRes, aRes] = await Promise.all([
        api.get('/settings'),
        api.get(`/settings/audit-logs?page=${p}&limit=15`),
      ]);
      setSettings(sRes.settings);
      setAuditLogs(aRes.logs || []);
      setAuditPagination(aRes.pagination || { page: 1, totalPages: 1, total: 0 });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll(auditPage);
  }, [auditPage]);

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    setSaving(true);
    setSaveMsg('');
    try {
      const res = await api.put('/settings', settings);
      setSettings(res.settings);
      setSaveMsg('Settings saved!');
    } catch (err) {
      alert(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleLogoUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const fd = new FormData();
    fd.append('logo', file);
    const res = await api.post('/settings/logo', fd);
    setSettings(res.settings);
  };

  const addHoliday = async (e) => {
    e.preventDefault();
    if (!holidayForm.date || !holidayForm.name) return;
    const res = await api.post('/settings/holidays', holidayForm);
    setSettings(res.settings);
    setHolidayForm({ date: '', name: '' });
  };

  const removeHoliday = async (id) => {
    const res = await api.del(`/settings/holidays/${id}`);
    setSettings(res.settings);
  };

  if (loading) return <LoadingState label="Loading gym settings..." />;
  if (error) return <ErrorState message={error} onRetry={() => loadAll(auditPage)} />;
  if (!settings) return null;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold">Gym Settings & Audit Log</h1>
        <p className="text-xs text-slate-600 dark:text-slate-300">
          Configure gym profile, logo, timings, holidays, receipt format, and review immutable audit logs.
        </p>
      </div>

      <div className="grid lg:grid-cols-3 gap-5">
        <GlassCard className="p-5 lg:col-span-2">
          <form onSubmit={handleSaveSettings} className="space-y-4">
            <h2 className="font-bold text-base">Gym Details & Receipt Format</h2>
            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Gym Name</label>
                <input
                  type="text"
                  className="input-field"
                  value={settings.gymName}
                  onChange={(e) => setSettings({ ...settings, gymName: e.target.value })}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Tagline</label>
                <input
                  type="text"
                  className="input-field"
                  value={settings.tagline}
                  onChange={(e) => setSettings({ ...settings, tagline: e.target.value })}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Phone</label>
                <input
                  type="text"
                  className="input-field"
                  value={settings.phone}
                  onChange={(e) => setSettings({ ...settings, phone: e.target.value })}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Email</label>
                <input
                  type="email"
                  className="input-field"
                  value={settings.email}
                  onChange={(e) => setSettings({ ...settings, email: e.target.value })}
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold mb-1">Address</label>
                <input
                  type="text"
                  className="input-field"
                  value={settings.address}
                  onChange={(e) => setSettings({ ...settings, address: e.target.value })}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">GSTIN</label>
                <input
                  type="text"
                  className="input-field"
                  value={settings.gstin}
                  onChange={(e) => setSettings({ ...settings, gstin: e.target.value })}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Receipt Prefix</label>
                <input
                  type="text"
                  className="input-field"
                  value={settings.receiptPrefix}
                  onChange={(e) => setSettings({ ...settings, receiptPrefix: e.target.value })}
                />
              </div>
            </div>

            <div className="grid sm:grid-cols-3 gap-3 pt-2">
              <div>
                <label className="block text-xs font-semibold mb-1">Weekdays Timings</label>
                <input
                  type="text"
                  className="input-field"
                  value={settings.timings?.weekdays || ''}
                  onChange={(e) =>
                    setSettings({ ...settings, timings: { ...settings.timings, weekdays: e.target.value } })
                  }
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Saturday Timings</label>
                <input
                  type="text"
                  className="input-field"
                  value={settings.timings?.saturday || ''}
                  onChange={(e) =>
                    setSettings({ ...settings, timings: { ...settings.timings, saturday: e.target.value } })
                  }
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Sunday Timings</label>
                <input
                  type="text"
                  className="input-field"
                  value={settings.timings?.sunday || ''}
                  onChange={(e) =>
                    setSettings({ ...settings, timings: { ...settings.timings, sunday: e.target.value } })
                  }
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Receipt Footer</label>
              <input
                type="text"
                className="input-field"
                value={settings.receiptFooter || ''}
                onChange={(e) => setSettings({ ...settings, receiptFooter: e.target.value })}
              />
            </div>

            <div className="flex items-center gap-3">
              <button type="submit" disabled={saving} className="btn-primary">
                <Save className="w-4 h-4" /> {saving ? 'Saving...' : 'Save Settings'}
              </button>
              {saveMsg && <span className="text-xs font-semibold text-emerald-600">{saveMsg}</span>}
            </div>
          </form>
        </GlassCard>

        <div className="space-y-5">
          <GlassCard className="p-5 space-y-3">
            <h2 className="font-bold text-base">Gym Logo</h2>
            {settings.logoUrl && (
              <img src={settings.logoUrl} alt="Gym Logo" className="h-16 object-contain rounded-xl bg-white p-2" />
            )}
            <label className="btn-secondary cursor-pointer w-full justify-center text-xs">
              <Upload className="w-4 h-4" /> Upload Logo
              <input type="file" accept="image/*" className="hidden" onChange={handleLogoUpload} />
            </label>
          </GlassCard>

          <GlassCard className="p-5 space-y-3">
            <h2 className="font-bold text-base flex items-center gap-2">
              <Calendar className="w-4 h-4 text-indigo-600" /> Gym Holidays
            </h2>
            <form onSubmit={addHoliday} className="flex gap-2">
              <input
                type="date"
                required
                className="input-field text-xs"
                value={holidayForm.date}
                onChange={(e) => setHolidayForm({ ...holidayForm, date: e.target.value })}
              />
              <input
                type="text"
                required
                placeholder="Holiday name"
                className="input-field text-xs"
                value={holidayForm.name}
                onChange={(e) => setHolidayForm({ ...holidayForm, name: e.target.value })}
              />
              <button type="submit" className="btn-primary px-3">
                <Plus className="w-4 h-4" />
              </button>
            </form>
            <div className="space-y-1.5 max-h-48 overflow-y-auto text-xs">
              {(settings.holidays || []).map((h) => (
                <div key={h._id} className="flex items-center justify-between p-2 rounded-lg bg-white/60 dark:bg-slate-800/60">
                  <span>
                    <strong>{h.date}</strong> — {h.name}
                  </span>
                  <button onClick={() => removeHoliday(h._id)} className="text-rose-600 hover:underline">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
              {(settings.holidays || []).length === 0 && <p className="text-slate-500">No holidays added.</p>}
            </div>
          </GlassCard>
        </div>
      </div>

      {/* Audit Log */}
      <GlassCard className="p-5">
        <h2 className="font-bold text-base flex items-center gap-2 mb-3">
          <Shield className="w-4 h-4 text-indigo-600" /> Security & Audit Log
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="text-left uppercase text-slate-500 border-b border-slate-200/70 dark:border-slate-700/70">
                <th className="pb-2">Time (IST)</th>
                <th className="pb-2">Actor</th>
                <th className="pb-2">Action</th>
                <th className="pb-2">Entity</th>
                <th className="pb-2">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/60 dark:divide-slate-700/60">
              {auditLogs.map((log) => (
                <tr key={log._id}>
                  <td className="py-2">{formatISTDate(log.createdAt, true)}</td>
                  <td className="py-2">
                    <span className="font-semibold">{log.actorName}</span> ({log.actorRole})
                  </td>
                  <td className="py-2 font-mono font-bold text-indigo-600 dark:text-indigo-400">{log.action}</td>
                  <td className="py-2">{log.entityType}</td>
                  <td className="py-2 text-slate-500 font-mono truncate max-w-xs">{JSON.stringify(log.details)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Pagination
          page={auditPagination.page}
          totalPages={auditPagination.totalPages}
          total={auditPagination.total}
          onPageChange={setAuditPage}
        />
      </GlassCard>
    </div>
  );
}
