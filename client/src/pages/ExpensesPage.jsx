import React, { useEffect, useState } from 'react';
import { FileText, IndianRupee, Plus, Trash2, TrendingUp } from 'lucide-react';
import { api } from '../api/client';
import { formatINR, formatISTDate, getISTTodayInput } from '../utils/format';
import { ConfirmModal, EmptyState, ErrorState, GlassCard, LoadingState, Modal, StatCard } from '../components/UI';

export default function ExpensesPage() {
  const [expenses, setExpenses] = useState([]);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    title: '',
    category: 'Utilities',
    amount: '',
    date: getISTTodayInput(),
    vendor: '',
    paymentMethod: 'upi',
    notes: '',
  });
  const [billFile, setBillFile] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const [eRes, sRes] = await Promise.all([api.get('/expenses'), api.get('/expenses/profit-summary')]);
      setExpenses(eRes.expenses || []);
      setSummary(sRes);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    const fd = new FormData();
    Object.entries(form).forEach(([k, v]) => fd.append(k, String(v)));
    if (billFile) fd.append('bill', billFile);
    await api.post('/expenses', fd);
    setOpen(false);
    setBillFile(null);
    await load();
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    await api.del(`/expenses/${deleteTarget._id}`);
    setDeleteTarget(null);
    await load();
  };

  if (loading) return <LoadingState label="Loading expenses & profit summary..." />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold">Expenses & Profit Summary</h1>
          <p className="text-xs text-slate-600 dark:text-slate-300">
            Log operating expenses with bill uploads and monitor monthly Net Profit in INR.
          </p>
        </div>
        <button onClick={() => setOpen(true)} className="btn-primary">
          <Plus className="w-4 h-4" /> Add Expense
        </button>
      </div>

      {summary && (
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard title="Membership Revenue" value={formatINR(summary.membershipRevenue)} icon={IndianRupee} />
          <StatCard title="Store Revenue" value={formatINR(summary.storeRevenue)} icon={IndianRupee} accent="from-sky-500 to-blue-600" />
          <StatCard title="Total Expenses" value={formatINR(summary.totalExpenses)} icon={FileText} accent="from-rose-500 to-pink-600" />
          <StatCard
            title="Net Profit (Month)"
            value={formatINR(summary.netProfit)}
            subtitle={summary.netProfit >= 0 ? 'Profitable' : 'Net Loss'}
            icon={TrendingUp}
            accent={summary.netProfit >= 0 ? 'from-emerald-500 to-teal-600' : 'from-rose-600 to-red-700'}
          />
        </div>
      )}

      {expenses.length === 0 ? (
        <EmptyState title="No expenses recorded" />
      ) : (
        <GlassCard className="p-4">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs uppercase text-slate-500 border-b border-slate-200/70 dark:border-slate-700/70">
                  <th className="pb-2">Date</th>
                  <th className="pb-2">Title</th>
                  <th className="pb-2">Category</th>
                  <th className="pb-2">Vendor</th>
                  <th className="pb-2 text-right">Amount</th>
                  <th className="pb-2">Bill</th>
                  <th className="pb-2 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/60 dark:divide-slate-700/60">
                {expenses.map((ex) => (
                  <tr key={ex._id}>
                    <td className="py-2.5 text-xs">{formatISTDate(ex.date)}</td>
                    <td className="py-2.5 font-semibold">{ex.title}</td>
                    <td className="py-2.5 text-xs">{ex.category}</td>
                    <td className="py-2.5 text-xs">{ex.vendor || '—'}</td>
                    <td className="py-2.5 text-right font-bold text-rose-600 dark:text-rose-400">{formatINR(ex.amount)}</td>
                    <td className="py-2.5 text-xs">
                      {ex.billUrl ? (
                        <a href={ex.billUrl} target="_blank" rel="noreferrer" className="text-indigo-600 underline">
                          View Bill
                        </a>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="py-2.5 text-right">
                      <button onClick={() => setDeleteTarget(ex)} className="p-1.5 text-rose-600">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </GlassCard>
      )}

      <Modal open={open} onClose={() => setOpen(false)} title="Record Expense">
        <form onSubmit={handleSave} className="space-y-3">
          <input type="text" required placeholder="Expense Title *" className="input-field" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
          <div className="grid grid-cols-2 gap-3">
            <select className="input-field" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
              {['Rent', 'Utilities', 'Salaries', 'Maintenance', 'Equipment', 'Marketing', 'Supplies', 'Other'].map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
            <input type="number" required min={1} placeholder="Amount (INR) *" className="input-field" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} />
            <input type="date" className="input-field" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
            <select className="input-field" value={form.paymentMethod} onChange={(e) => setForm({ ...form, paymentMethod: e.target.value })}>
              <option value="upi">UPI</option>
              <option value="bank_transfer">Bank Transfer</option>
              <option value="cash">Cash</option>
              <option value="card">Card</option>
            </select>
          </div>
          <input type="text" placeholder="Vendor Name" className="input-field" value={form.vendor} onChange={(e) => setForm({ ...form, vendor: e.target.value })} />
          <div>
            <label className="block text-xs font-semibold mb-1">Upload Bill (Image or PDF)</label>
            <input type="file" accept="image/*,application/pdf" className="input-field text-xs" onChange={(e) => setBillFile(e.target.files?.[0] || null)} />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setOpen(false)} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn-primary">Save Expense</button>
          </div>
        </form>
      </Modal>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
        title="Delete Expense"
        message={`Delete expense "${deleteTarget?.title}" (${formatINR(deleteTarget?.amount)})?`}
        confirmLabel="Delete"
      />
    </div>
  );
}
