import React, { useEffect, useState } from 'react';
import { ArrowRightCircle, Edit3, Plus, Search } from 'lucide-react';
import { api } from '../api/client';
import { formatINR, formatISTDate } from '../utils/format';
import { EmptyState, ErrorState, GlassCard, LoadingState, Modal, Pagination, StatusBadge } from '../components/UI';

const emptyEnq = {
  name: '',
  phone: '',
  email: '',
  source: 'Walk-in',
  interestedPlan: '',
  followUpDate: '',
  trialDate: '',
  status: 'New',
  notes: '',
};

export default function EnquiriesPage() {
  const [enquiries, setEnquiries] = useState([]);
  const [plans, setPlans] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyEnq);
  const [saving, setSaving] = useState(false);

  const [convertTarget, setConvertTarget] = useState(null);
  const [convertForm, setConvertForm] = useState({
    planId: '',
    amountPaid: 0,
    method: 'cash',
    includeJoiningFee: true,
    createPortalLogin: false,
  });

  const load = async (p = page) => {
    setLoading(true);
    setError('');
    try {
      const qs = new URLSearchParams({
        page: String(p),
        limit: '15',
        ...(statusFilter ? { status: statusFilter } : {}),
        ...(search ? { search } : {}),
      });
      const [eRes, pRes] = await Promise.all([api.get(`/enquiries?${qs.toString()}`), api.get('/plans')]);
      setEnquiries(eRes.enquiries || []);
      setPagination(eRes.pagination || { page: 1, totalPages: 1, total: 0 });
      setPlans(pRes.plans || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load(page);
  }, [page, statusFilter]);

  const openEdit = (eq) => {
    setEditing(eq);
    setForm({
      name: eq.name,
      phone: eq.phone,
      email: eq.email || '',
      source: eq.source || 'Walk-in',
      interestedPlan: eq.interestedPlan?._id || '',
      followUpDate: eq.followUpDate ? new Date(eq.followUpDate).toISOString().slice(0, 10) : '',
      trialDate: eq.trialDate ? new Date(eq.trialDate).toISOString().slice(0, 10) : '',
      status: eq.status || 'New',
      notes: eq.notes || '',
    });
    setFormOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = { ...form, interestedPlan: form.interestedPlan || null };
      if (editing) {
        await api.put(`/enquiries/${editing._id}`, payload);
      } else {
        await api.post('/enquiries', payload);
      }
      setFormOpen(false);
      await load(page);
    } catch (err) {
      alert(err.message);
    } finally {
      setSaving(false);
    }
  };

  const openConvert = (eq) => {
    const plan = plans.find((p) => p._id === eq.interestedPlan?._id) || plans[0];
    setConvertTarget(eq);
    setConvertForm({
      planId: plan?._id || '',
      amountPaid: plan ? plan.price + (plan.joiningFee || 0) : 0,
      method: 'cash',
      includeJoiningFee: true,
      createPortalLogin: Boolean(eq.email),
    });
  };

  const handleConvert = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.post(`/enquiries/${convertTarget._id}/convert`, convertForm);
      setConvertTarget(null);
      await load(page);
    } catch (err) {
      alert(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold">Enquiries & Trial Leads</h1>
          <p className="text-xs text-slate-600 dark:text-slate-300">
            Track walk-ins, Instagram/Google leads, follow-ups, trials, and convert directly to members.
          </p>
        </div>
        <button
          onClick={() => {
            setEditing(null);
            setForm(emptyEnq);
            setFormOpen(true);
          }}
          className="btn-primary"
        >
          <Plus className="w-4 h-4" /> New Enquiry
        </button>
      </div>

      <GlassCard className="p-4">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setPage(1);
            load(1);
          }}
          className="grid sm:grid-cols-4 gap-3"
        >
          <div className="relative sm:col-span-2">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search lead name or phone..."
              className="input-field pl-9"
            />
          </div>
          <select
            className="input-field"
            value={statusFilter}
            onChange={(e) => {
              setPage(1);
              setStatusFilter(e.target.value);
            }}
          >
            <option value="">All Statuses</option>
            {['New', 'Contacted', 'Trial Scheduled', 'Trial Completed', 'Converted', 'Lost'].map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <button type="submit" className="btn-primary">
            Filter
          </button>
        </form>
      </GlassCard>

      {loading ? (
        <LoadingState label="Loading enquiries..." />
      ) : error ? (
        <ErrorState message={error} onRetry={() => load(page)} />
      ) : enquiries.length === 0 ? (
        <EmptyState title="No enquiries found" />
      ) : (
        <GlassCard className="p-4">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs uppercase text-slate-500 border-b border-slate-200/70 dark:border-slate-700/70">
                  <th className="pb-2">Lead</th>
                  <th className="pb-2">Source</th>
                  <th className="pb-2">Interested Plan</th>
                  <th className="pb-2">Follow-up / Trial</th>
                  <th className="pb-2">Status</th>
                  <th className="pb-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/60 dark:divide-slate-700/60">
                {enquiries.map((eq) => (
                  <tr key={eq._id}>
                    <td className="py-3">
                      <p className="font-bold">{eq.name}</p>
                      <p className="text-xs text-slate-500">{eq.phone} {eq.email ? `• ${eq.email}` : ''}</p>
                    </td>
                    <td className="py-3 text-xs">{eq.source}</td>
                    <td className="py-3 text-xs">{eq.interestedPlan?.name || '—'}</td>
                    <td className="py-3 text-xs">
                      <p>Follow-up: {formatISTDate(eq.followUpDate)}</p>
                      {eq.trialDate && <p className="text-indigo-600 dark:text-indigo-300">Trial: {formatISTDate(eq.trialDate)}</p>}
                    </td>
                    <td className="py-3">
                      <StatusBadge status={eq.status} />
                    </td>
                    <td className="py-3 text-right">
                      <div className="inline-flex gap-1.5">
                        <button onClick={() => openEdit(eq)} className="btn-secondary py-1 px-2 text-xs">
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        {eq.status !== 'Converted' && (
                          <button onClick={() => openConvert(eq)} className="btn-primary py-1 px-2.5 text-xs">
                            <ArrowRightCircle className="w-3.5 h-3.5" /> Convert
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination
            page={pagination.page}
            totalPages={pagination.totalPages}
            total={pagination.total}
            onPageChange={setPage}
          />
        </GlassCard>
      )}

      {/* Add/Edit Enquiry */}
      <Modal open={formOpen} onClose={() => setFormOpen(false)} title={editing ? 'Edit Enquiry' : 'Add Enquiry'}>
        <form onSubmit={handleSave} className="space-y-3">
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">Name *</label>
              <input type="text" required className="input-field" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Phone *</label>
              <input type="text" required className="input-field" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Email</label>
              <input type="email" className="input-field" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Source</label>
              <select className="input-field" value={form.source} onChange={(e) => setForm({ ...form, source: e.target.value })}>
                {['Walk-in', 'Instagram', 'Google', 'Referral', 'Website', 'Other'].map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Interested Plan</label>
              <select className="input-field" value={form.interestedPlan} onChange={(e) => setForm({ ...form, interestedPlan: e.target.value })}>
                <option value="">Not Decided</option>
                {plans.map((p) => (
                  <option key={p._id} value={p._id}>{p.name} ({formatINR(p.price)})</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Status</label>
              <select className="input-field" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                {['New', 'Contacted', 'Trial Scheduled', 'Trial Completed', 'Converted', 'Lost'].map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Follow-up Date</label>
              <input type="date" className="input-field" value={form.followUpDate} onChange={(e) => setForm({ ...form, followUpDate: e.target.value })} />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Trial Date</label>
              <input type="date" className="input-field" value={form.trialDate} onChange={(e) => setForm({ ...form, trialDate: e.target.value })} />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Notes</label>
            <textarea rows={2} className="input-field" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setFormOpen(false)} className="btn-secondary">Cancel</button>
            <button type="submit" disabled={saving} className="btn-primary">{saving ? 'Saving...' : 'Save Enquiry'}</button>
          </div>
        </form>
      </Modal>

      {/* Convert to Member */}
      <Modal open={Boolean(convertTarget)} onClose={() => setConvertTarget(null)} title={`Convert ${convertTarget?.name} to Member`} maxWidth="max-w-md">
        <form onSubmit={handleConvert} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold mb-1">Membership Plan *</label>
            <select
              required
              className="input-field"
              value={convertForm.planId}
              onChange={(e) => {
                const p = plans.find((x) => x._id === e.target.value);
                setConvertForm({
                  ...convertForm,
                  planId: e.target.value,
                  amountPaid: p ? p.price + (convertForm.includeJoiningFee ? p.joiningFee || 0 : 0) : 0,
                });
              }}
            >
              {plans.map((p) => (
                <option key={p._id} value={p._id}>
                  {p.name} — {formatINR(p.price)}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">Amount Paid (INR)</label>
              <input
                type="number"
                min={0}
                className="input-field"
                value={convertForm.amountPaid}
                onChange={(e) => setConvertForm({ ...convertForm, amountPaid: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Method</label>
              <select
                className="input-field"
                value={convertForm.method}
                onChange={(e) => setConvertForm({ ...convertForm, method: e.target.value })}
              >
                <option value="cash">Cash</option>
                <option value="upi">UPI</option>
                <option value="card">Card</option>
              </select>
            </div>
          </div>
          <label className="flex items-center gap-2 text-xs">
            <input
              type="checkbox"
              checked={convertForm.createPortalLogin}
              onChange={(e) => setConvertForm({ ...convertForm, createPortalLogin: e.target.checked })}
            />
            Create Member Portal login (default: Member@123)
          </label>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setConvertTarget(null)} className="btn-secondary">Cancel</button>
            <button type="submit" disabled={saving} className="btn-primary">{saving ? 'Converting...' : 'Convert to Member'}</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
