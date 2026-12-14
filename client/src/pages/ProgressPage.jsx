import React, { useEffect, useState } from 'react';
import { Activity, Plus } from 'lucide-react';
import { api } from '../api/client';
import { formatISTDate } from '../utils/format';
import { EmptyState, ErrorState, GlassCard, LoadingState, Modal, SimpleLineChart } from '../components/UI';

export default function ProgressPage() {
  const [members, setMembers] = useState([]);
  const [selectedMemberId, setSelectedMemberId] = useState('');
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    memberId: '',
    weightKg: 70,
    heightCm: 172,
    bodyFatPct: '',
    chestCm: '',
    waistCm: '',
    hipsCm: '',
    armCm: '',
    thighCm: '',
    photoConsent: false,
    notes: '',
  });
  const [photoFile, setPhotoFile] = useState(null);
  const [saving, setSaving] = useState(false);

  const loadMembersAndLogs = async (memberId = selectedMemberId) => {
    setLoading(true);
    setError('');
    try {
      const mRes = await api.get('/members?limit=100');
      const mList = mRes.members || [];
      setMembers(mList);
      const targetId = memberId || mList[0]?._id || '';
      if (!memberId && targetId) setSelectedMemberId(targetId);

      const pRes = await api.get(`/training/progress${targetId ? `?memberId=${targetId}` : ''}`);
      setLogs(pRes.logs || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMembersAndLogs(selectedMemberId);
  }, [selectedMemberId]);

  const handleSave = async (e) => {
    e.preventDefault();
    if (photoFile && !form.photoConsent) {
      alert('Member photo consent must be checked before uploading a progress photo.');
      return;
    }
    setSaving(true);
    try {
      const fd = new FormData();
      Object.entries({ ...form, memberId: form.memberId || selectedMemberId }).forEach(([k, v]) => {
        if (v !== '' && v !== null && v !== undefined) fd.append(k, String(v));
      });
      if (photoFile) fd.append('photo', photoFile);
      await api.post('/training/progress', fd);
      setOpen(false);
      setPhotoFile(null);
      await loadMembersAndLogs(selectedMemberId);
    } catch (err) {
      alert(err.message);
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <LoadingState label="Loading member progress..." />;
  if (error) return <ErrorState message={error} onRetry={() => loadMembersAndLogs(selectedMemberId)} />;

  const chartData = logs.map((l) => ({
    label: formatISTDate(l.date),
    weightKg: l.weightKg,
  }));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold">Body Measurements & Progress</h1>
          <p className="text-xs text-slate-600 dark:text-slate-300">
            Track weight, BMI, body measurements, progress charts, and consent-verified photos.
          </p>
        </div>
        <button
          onClick={() => {
            setForm((prev) => ({ ...prev, memberId: selectedMemberId }));
            setOpen(true);
          }}
          className="btn-primary"
        >
          <Plus className="w-4 h-4" /> Log Progress
        </button>
      </div>

      <GlassCard className="p-4 flex flex-wrap items-center gap-3">
        <label className="text-xs font-bold uppercase text-slate-500">Select Member:</label>
        <select
          className="input-field max-w-sm"
          value={selectedMemberId}
          onChange={(e) => setSelectedMemberId(e.target.value)}
        >
          {members.map((m) => (
            <option key={m._id} value={m._id}>
              {m.memberCode} — {m.name}
            </option>
          ))}
        </select>
      </GlassCard>

      {logs.length === 0 ? (
        <EmptyState title="No progress measurements yet" description="Log the first check-in measurement for this member." />
      ) : (
        <>
          <GlassCard className="p-5">
            <h2 className="font-bold text-base flex items-center gap-2 mb-2">
              <Activity className="w-4 h-4 text-indigo-600" /> Weight Progression (kg)
            </h2>
            <SimpleLineChart data={chartData} valueKey="weightKg" labelKey="label" unit="kg" />
          </GlassCard>

          <GlassCard className="p-4">
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="text-left uppercase text-slate-500 border-b border-slate-200/70 dark:border-slate-700/70">
                    <th className="pb-2">Date</th>
                    <th className="pb-2">Weight</th>
                    <th className="pb-2">BMI</th>
                    <th className="pb-2">Body Fat</th>
                    <th className="pb-2">Chest / Waist / Hips</th>
                    <th className="pb-2">Arm / Thigh</th>
                    <th className="pb-2">Photo (Consent)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/60 dark:divide-slate-700/60">
                  {logs.map((l) => (
                    <tr key={l._id}>
                      <td className="py-2.5 font-semibold">{formatISTDate(l.date)}</td>
                      <td className="py-2.5 font-bold">{l.weightKg} kg</td>
                      <td className="py-2.5">{l.bmi}</td>
                      <td className="py-2.5">{l.bodyFatPct ? `${l.bodyFatPct}%` : '—'}</td>
                      <td className="py-2.5">
                        {l.chestCm || '—'} / {l.waistCm || '—'} / {l.hipsCm || '—'} cm
                      </td>
                      <td className="py-2.5">
                        {l.armCm || '—'} / {l.thighCm || '—'} cm
                      </td>
                      <td className="py-2.5">
                        {l.photoUrl && l.photoConsent ? (
                          <a href={l.photoUrl} target="_blank" rel="noreferrer" className="text-indigo-600 underline">
                            View Photo
                          </a>
                        ) : (
                          <span className="text-slate-400">No photo</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </GlassCard>
        </>
      )}

      <Modal open={open} onClose={() => setOpen(false)} title="Log Body Measurement">
        <form onSubmit={handleSave} className="space-y-3">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            <div>
              <label className="block text-xs font-semibold mb-1">Weight (kg) *</label>
              <input type="number" step="0.1" required className="input-field" value={form.weightKg} onChange={(e) => setForm({ ...form, weightKg: e.target.value })} />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Height (cm)</label>
              <input type="number" className="input-field" value={form.heightCm} onChange={(e) => setForm({ ...form, heightCm: e.target.value })} />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Body Fat (%)</label>
              <input type="number" step="0.1" className="input-field" value={form.bodyFatPct} onChange={(e) => setForm({ ...form, bodyFatPct: e.target.value })} />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Chest (cm)</label>
              <input type="number" step="0.1" className="input-field" value={form.chestCm} onChange={(e) => setForm({ ...form, chestCm: e.target.value })} />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Waist (cm)</label>
              <input type="number" step="0.1" className="input-field" value={form.waistCm} onChange={(e) => setForm({ ...form, waistCm: e.target.value })} />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Hips (cm)</label>
              <input type="number" step="0.1" className="input-field" value={form.hipsCm} onChange={(e) => setForm({ ...form, hipsCm: e.target.value })} />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Arm (cm)</label>
              <input type="number" step="0.1" className="input-field" value={form.armCm} onChange={(e) => setForm({ ...form, armCm: e.target.value })} />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Thigh (cm)</label>
              <input type="number" step="0.1" className="input-field" value={form.thighCm} onChange={(e) => setForm({ ...form, thighCm: e.target.value })} />
            </div>
          </div>

          <div className="p-3 rounded-xl bg-slate-100/70 dark:bg-slate-800/70 space-y-2">
            <label className="block text-xs font-semibold">Progress Photo (Optional)</label>
            <input type="file" accept="image/*" className="input-field text-xs" onChange={(e) => setPhotoFile(e.target.files?.[0] || null)} />
            <label className="flex items-center gap-2 text-xs font-medium">
              <input type="checkbox" checked={form.photoConsent} onChange={(e) => setForm({ ...form, photoConsent: e.target.checked })} />
              Member has given explicit consent to store this progress photo
            </label>
          </div>

          <input type="text" placeholder="Trainer notes" className="input-field" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />

          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setOpen(false)} className="btn-secondary">Cancel</button>
            <button type="submit" disabled={saving} className="btn-primary">{saving ? 'Saving...' : 'Save Log'}</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
