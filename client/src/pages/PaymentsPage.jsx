import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Ban, CreditCard, Download, Plus, Receipt, Search } from 'lucide-react';
import { api } from '../api/client';
import { formatINR, formatISTDate } from '../utils/format';
import {
  ConfirmModal,
  EmptyState,
  ErrorState,
  GlassCard,
  LoadingState,
  Modal,
  Pagination,
  RazorpayCheckoutModal,
  StatusBadge,
} from '../components/UI';

export default function PaymentsPage() {
  const [searchParams] = useSearchParams();
  const [tab, setTab] = useState(() => (searchParams.get('tab') === 'dues' ? 'dues' : 'payments'));

  const [payments, setPayments] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [dues, setDues] = useState([]);
  const [members, setMembers] = useState([]);

  const [search, setSearch] = useState('');
  const [methodFilter, setMethodFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Record payment modal
  const [payOpen, setPayOpen] = useState(false);
  const [payForm, setPayForm] = useState({
    memberId: '',
    invoiceId: '',
    amountPaid: '',
    method: 'cash',
    referenceId: '',
    notes: '',
  });
  const [saving, setSaving] = useState(false);
  const [payError, setPayError] = useState('');

  // Razorpay modal
  const [rzpTarget, setRzpTarget] = useState(null);

  // Cancel modal
  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelReason, setCancelReason] = useState('');

  const loadData = async (p = page) => {
    setLoading(true);
    setError('');
    try {
      const qs = new URLSearchParams({
        page: String(p),
        limit: '15',
        ...(search ? { search } : {}),
        ...(methodFilter ? { method: methodFilter } : {}),
        ...(statusFilter ? { status: statusFilter } : {}),
      });
      const [pRes, dRes, mRes] = await Promise.all([
        api.get(`/payments?${qs.toString()}`),
        api.get('/payments/dues'),
        api.get('/members?limit=100'),
      ]);
      setPayments(pRes.payments || []);
      setPagination(pRes.pagination || { page: 1, totalPages: 1, total: 0 });
      setDues(dRes.dues || []);
      setMembers(mRes.members || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData(page);
  }, [page, methodFilter, statusFilter]);

  const openCollectDue = (inv) => {
    setPayForm({
      memberId: inv.memberId?._id || '',
      invoiceId: inv._id,
      amountPaid: inv.dueAmount,
      method: 'upi',
      referenceId: '',
      notes: `Settlement for ${inv.invoiceNumber}`,
    });
    setPayError('');
    setPayOpen(true);
  };

  const handleRecordPayment = async (e) => {
    e.preventDefault();
    setSaving(true);
    setPayError('');
    try {
      await api.post('/payments', payForm);
      setPayOpen(false);
      await loadData(page);
    } catch (err) {
      setPayError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const confirmCancel = async () => {
    if (!cancelTarget || cancelReason.trim().length < 3) return;
    setSaving(true);
    try {
      await api.post(`/payments/${cancelTarget._id}/cancel`, { reason: cancelReason.trim() });
      setCancelTarget(null);
      setCancelReason('');
      await loadData(page);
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
          <h1 className="text-2xl font-extrabold">Payments, Receipts & Pending Dues</h1>
          <p className="text-xs text-slate-600 dark:text-slate-300">
            Payments are immutable and never deleted — cancellations require a mandatory audit reason.
          </p>
        </div>
        <button
          onClick={() => {
            setPayForm({ memberId: members[0]?._id || '', invoiceId: '', amountPaid: '', method: 'cash', referenceId: '', notes: '' });
            setPayError('');
            setPayOpen(true);
          }}
          className="btn-primary"
        >
          <Plus className="w-4 h-4" /> Record Payment
        </button>
      </div>

      {/* Tabs */}
      <div className="flex gap-2">
        <button
          onClick={() => setTab('payments')}
          className={tab === 'payments' ? 'btn-primary' : 'btn-secondary'}
        >
          <Receipt className="w-4 h-4" /> Payment Receipts ({pagination.total})
        </button>
        <button
          onClick={() => setTab('dues')}
          className={tab === 'dues' ? 'btn-primary' : 'btn-secondary'}
        >
          <CreditCard className="w-4 h-4" /> Pending Dues ({dues.length})
        </button>
      </div>

      {tab === 'payments' ? (
        <>
          <GlassCard className="p-4">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setPage(1);
                loadData(1);
              }}
              className="grid grid-cols-1 sm:grid-cols-4 gap-3"
            >
              <div className="relative sm:col-span-2">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Receipt #, member name, phone..."
                  className="input-field pl-9"
                />
              </div>
              <select
                className="input-field"
                value={methodFilter}
                onChange={(e) => {
                  setPage(1);
                  setMethodFilter(e.target.value);
                }}
              >
                <option value="">All Methods</option>
                <option value="cash">Cash</option>
                <option value="upi">UPI</option>
                <option value="card">Card</option>
                <option value="razorpay">Razorpay</option>
              </select>
              <select
                className="input-field"
                value={statusFilter}
                onChange={(e) => {
                  setPage(1);
                  setStatusFilter(e.target.value);
                }}
              >
                <option value="">All Statuses</option>
                <option value="completed">Completed</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </form>
          </GlassCard>

          {loading ? (
            <LoadingState label="Loading payment receipts..." />
          ) : error ? (
            <ErrorState message={error} onRetry={() => loadData(page)} />
          ) : payments.length === 0 ? (
            <EmptyState title="No payment receipts found" />
          ) : (
            <GlassCard className="p-4">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-xs uppercase text-slate-500 border-b border-slate-200/70 dark:border-slate-700/70">
                      <th className="pb-2">Receipt #</th>
                      <th className="pb-2">Member</th>
                      <th className="pb-2">Date (IST)</th>
                      <th className="pb-2">Method</th>
                      <th className="pb-2 text-right">Amount</th>
                      <th className="pb-2">Status</th>
                      <th className="pb-2 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/60 dark:divide-slate-700/60">
                    {payments.map((p) => (
                      <tr key={p._id}>
                        <td className="py-3 font-mono text-xs font-bold">
                          {p.receiptNumber}
                          {p.isTestMode && <span className="ml-1 text-[10px] text-amber-600">(TEST)</span>}
                        </td>
                        <td className="py-3">
                          <p className="font-semibold text-sm">{p.memberId?.name || '—'}</p>
                          <p className="text-xs text-slate-500">{p.memberId?.memberCode}</p>
                        </td>
                        <td className="py-3 text-xs">{formatISTDate(p.paymentDate, true)}</td>
                        <td className="py-3 text-xs uppercase font-semibold">{p.method}</td>
                        <td className="py-3 text-right font-bold">{formatINR(p.amountPaid)}</td>
                        <td className="py-3">
                          <StatusBadge status={p.status} />
                          {p.status === 'cancelled' && (
                            <p className="text-[11px] text-rose-600 mt-0.5 max-w-[180px] truncate" title={p.cancelReason}>
                              {p.cancelReason}
                            </p>
                          )}
                        </td>
                        <td className="py-3 text-right">
                          <div className="inline-flex gap-1">
                            <a
                              href={`/api/payments/${p._id}/receipt`}
                              target="_blank"
                              rel="noreferrer"
                              className="btn-secondary py-1 px-2.5 text-xs"
                              title="Download PDF Receipt"
                            >
                              <Download className="w-3.5 h-3.5" /> PDF
                            </a>
                            {p.status === 'completed' && (
                              <button
                                onClick={() => {
                                  setCancelTarget(p);
                                  setCancelReason('');
                                }}
                                className="p-1.5 rounded-lg hover:bg-rose-100 text-rose-600"
                                title="Cancel Receipt"
                              >
                                <Ban className="w-4 h-4" />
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
        </>
      ) : dues.length === 0 ? (
        <EmptyState title="No pending dues" description="All member invoices are completely paid." />
      ) : (
        <GlassCard className="p-4">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs uppercase text-slate-500 border-b border-slate-200/70 dark:border-slate-700/70">
                  <th className="pb-2">Invoice #</th>
                  <th className="pb-2">Member</th>
                  <th className="pb-2">Plan</th>
                  <th className="pb-2 text-right">Total</th>
                  <th className="pb-2 text-right">Paid</th>
                  <th className="pb-2 text-right">Balance Due</th>
                  <th className="pb-2 text-right">Collect</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/60 dark:divide-slate-700/60">
                {dues.map((inv) => (
                  <tr key={inv._id}>
                    <td className="py-3 font-mono text-xs font-bold">{inv.invoiceNumber}</td>
                    <td className="py-3">
                      <p className="font-semibold">{inv.memberId?.name}</p>
                      <p className="text-xs text-slate-500">
                        {inv.memberId?.memberCode} • {inv.memberId?.phone}
                      </p>
                    </td>
                    <td className="py-3 text-xs">{inv.planName}</td>
                    <td className="py-3 text-right text-xs">{formatINR(inv.totalPayable)}</td>
                    <td className="py-3 text-right text-xs">{formatINR(inv.paidAmount)}</td>
                    <td className="py-3 text-right font-bold text-rose-600 dark:text-rose-400">
                      {formatINR(inv.dueAmount)}
                    </td>
                    <td className="py-3 text-right">
                      <div className="inline-flex gap-1.5">
                        <button onClick={() => openCollectDue(inv)} className="btn-primary py-1.5 px-3 text-xs">
                          Collect Cash/UPI
                        </button>
                        <button
                          onClick={() =>
                            setRzpTarget({
                              memberId: inv.memberId?._id,
                              invoiceId: inv._id,
                              amountInr: inv.dueAmount,
                              description: `Due for ${inv.invoiceNumber} (${inv.memberId?.name})`,
                            })
                          }
                          className="btn-secondary py-1.5 px-3 text-xs"
                        >
                          Razorpay
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </GlassCard>
      )}

      {/* Record Payment Modal */}
      <Modal open={payOpen} onClose={() => setPayOpen(false)} title="Record Payment" maxWidth="max-w-md">
        <form onSubmit={handleRecordPayment} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold mb-1">Member *</label>
            <select
              required
              className="input-field"
              value={payForm.memberId}
              onChange={(e) => setPayForm({ ...payForm, memberId: e.target.value })}
            >
              <option value="">Select Member</option>
              {members.map((m) => (
                <option key={m._id} value={m._id}>
                  {m.memberCode} — {m.name} {m.currentCycleDue > 0 ? `(Due: ₹${m.currentCycleDue})` : ''}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">Amount (INR) *</label>
              <input
                type="number"
                required
                min={1}
                className="input-field"
                value={payForm.amountPaid}
                onChange={(e) => setPayForm({ ...payForm, amountPaid: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Method *</label>
              <select
                className="input-field"
                value={payForm.method}
                onChange={(e) => setPayForm({ ...payForm, method: e.target.value })}
              >
                <option value="cash">Cash</option>
                <option value="upi">UPI</option>
                <option value="card">Card</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">UPI / Card Reference ID</label>
            <input
              type="text"
              className="input-field"
              value={payForm.referenceId}
              onChange={(e) => setPayForm({ ...payForm, referenceId: e.target.value })}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Notes</label>
            <input
              type="text"
              className="input-field"
              value={payForm.notes}
              onChange={(e) => setPayForm({ ...payForm, notes: e.target.value })}
            />
          </div>
          {payError && <p className="text-xs text-rose-600">{payError}</p>}
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setPayOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="btn-primary">
              {saving ? 'Saving...' : 'Generate Receipt'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Cancel Receipt Confirmation */}
      <ConfirmModal
        open={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        onConfirm={confirmCancel}
        title={`Cancel Receipt ${cancelTarget?.receiptNumber}`}
        message="Payments are never deleted. Cancelling marks this receipt as cancelled and restores the pending due on the invoice."
        confirmLabel="Cancel Receipt"
        loading={saving}
      >
        <input
          type="text"
          required
          placeholder="Mandatory cancellation reason (e.g., Duplicate entry, UPI failed)..."
          className="input-field"
          value={cancelReason}
          onChange={(e) => setCancelReason(e.target.value)}
        />
      </ConfirmModal>

      {/* Razorpay Checkout */}
      {rzpTarget && (
        <RazorpayCheckoutModal
          open={Boolean(rzpTarget)}
          onClose={() => setRzpTarget(null)}
          amountInr={rzpTarget.amountInr}
          memberId={rzpTarget.memberId}
          invoiceId={rzpTarget.invoiceId}
          description={rzpTarget.description}
          onSuccess={() => {
            setRzpTarget(null);
            loadData(page);
          }}
        />
      )}
    </div>
  );
}
