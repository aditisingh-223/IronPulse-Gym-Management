import React, { useState } from 'react';
import { AlertCircle, CheckCircle2, ChevronLeft, ChevronRight, Inbox, Loader2, ShieldAlert, X } from 'lucide-react';
import { api } from '../api/client';
import { formatINR } from '../utils/format';

export function GlassCard({ children, className = '', hover = false }) {
  return <div className={`${hover ? 'glass-card-hover' : 'glass-card'} ${className}`}>{children}</div>;
}

export function StatCard({ title, value, subtitle, icon: Icon, accent = 'from-blue-500 to-violet-600' }) {
  return (
    <GlassCard hover className="p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">{title}</p>
          <p className="mt-2 text-2xl font-extrabold text-slate-900 dark:text-white">{value}</p>
          {subtitle && <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">{subtitle}</p>}
        </div>
        {Icon && (
          <div className={`p-3 rounded-xl bg-gradient-to-br ${accent} text-white shadow-md`}>
            <Icon className="w-5 h-5" />
          </div>
        )}
      </div>
    </GlassCard>
  );
}

export function StatusBadge({ status }) {
  const s = String(status || '').toLowerCase();
  const styles = {
    active: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-300',
    completed: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-300',
    paid: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-300',
    operational: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-300',
    resolved: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-300',
    converted: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-300',
    expiring_soon: 'bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-300',
    partial: 'bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-300',
    frozen: 'bg-sky-100 text-sky-800 dark:bg-sky-900/50 dark:text-sky-300',
    'needs service': 'bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-300',
    'in progress': 'bg-indigo-100 text-indigo-800 dark:bg-indigo-900/50 dark:text-indigo-300',
    expired: 'bg-rose-100 text-rose-800 dark:bg-rose-900/50 dark:text-rose-300',
    cancelled: 'bg-rose-100 text-rose-800 dark:bg-rose-900/50 dark:text-rose-300',
    unpaid: 'bg-rose-100 text-rose-800 dark:bg-rose-900/50 dark:text-rose-300',
    'under repair': 'bg-rose-100 text-rose-800 dark:bg-rose-900/50 dark:text-rose-300',
    inactive: 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
    test_sent: 'bg-violet-100 text-violet-800 dark:bg-violet-900/50 dark:text-violet-300',
    skipped_opt_out: 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
  };
  const cls = styles[s] || 'bg-indigo-100 text-indigo-800 dark:bg-indigo-900/50 dark:text-indigo-300';
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold capitalize ${cls}`}>
      {String(status || 'unknown').replace(/_/g, ' ')}
    </span>
  );
}

export function LoadingState({ label = 'Loading data...' }) {
  return (
    <GlassCard className="p-10 flex flex-col items-center justify-center text-center">
      <Loader2 className="w-8 h-8 animate-spin text-indigo-600 dark:text-indigo-400" />
      <p className="mt-3 text-sm font-medium text-slate-600 dark:text-slate-300">{label}</p>
    </GlassCard>
  );
}

export function EmptyState({ title = 'No records found', description = 'Try adjusting your filters or add a new item.', action }) {
  return (
    <GlassCard className="p-10 flex flex-col items-center justify-center text-center">
      <div className="p-3 rounded-2xl bg-indigo-100/80 dark:bg-indigo-900/40 text-indigo-600 dark:text-indigo-300">
        <Inbox className="w-7 h-7" />
      </div>
      <h3 className="mt-3 text-base font-bold text-slate-900 dark:text-white">{title}</h3>
      <p className="mt-1 text-sm text-slate-500 dark:text-slate-400 max-w-md">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </GlassCard>
  );
}

export function ErrorState({ message = 'Something went wrong loading this page.', onRetry }) {
  return (
    <GlassCard className="p-8 border-rose-300/70 dark:border-rose-700/50 flex flex-col items-center text-center">
      <AlertCircle className="w-8 h-8 text-rose-600 dark:text-rose-400" />
      <h3 className="mt-2 text-base font-bold text-slate-900 dark:text-white">Unable to load data</h3>
      <p className="mt-1 text-sm text-rose-700 dark:text-rose-300">{message}</p>
      {onRetry && (
        <button onClick={onRetry} className="btn-secondary mt-4">
          Try Again
        </button>
      )}
    </GlassCard>
  );
}

export function Modal({ open, onClose, title, children, maxWidth = 'max-w-xl' }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm">
      <div className={`glass-card w-full ${maxWidth} max-h-[90vh] flex flex-col overflow-hidden`}>
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200/70 dark:border-slate-700/70">
          <h3 className="text-lg font-bold text-slate-900 dark:text-white">{title}</h3>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200/70 dark:hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="p-5 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}

export function ConfirmModal({ open, onClose, onConfirm, title, message, confirmLabel = 'Confirm', danger = true, loading = false, children }) {
  return (
    <Modal open={open} onClose={onClose} title={title} maxWidth="max-w-md">
      <div className="flex items-start gap-3">
        <div className={`p-2.5 rounded-xl ${danger ? 'bg-rose-100 text-rose-600 dark:bg-rose-900/40 dark:text-rose-300' : 'bg-indigo-100 text-indigo-600'}`}>
          <ShieldAlert className="w-5 h-5" />
        </div>
        <div className="flex-1">
          <p className="text-sm text-slate-700 dark:text-slate-300">{message}</p>
          {children && <div className="mt-3">{children}</div>}
        </div>
      </div>
      <div className="mt-5 flex justify-end gap-2">
        <button type="button" onClick={onClose} className="btn-secondary" disabled={loading}>
          Cancel
        </button>
        <button
          type="button"
          onClick={onConfirm}
          disabled={loading}
          className={danger ? 'btn-danger' : 'btn-primary'}
        >
          {loading ? 'Processing...' : confirmLabel}
        </button>
      </div>
    </Modal>
  );
}

export function Pagination({ page, totalPages, total, onPageChange }) {
  if (!totalPages || totalPages <= 1) return null;
  return (
    <div className="flex items-center justify-between gap-3 pt-4 text-xs text-slate-600 dark:text-slate-300">
      <span>
        Page <strong>{page}</strong> of <strong>{totalPages}</strong> ({total} total)
      </span>
      <div className="flex items-center gap-1.5">
        <button
          onClick={() => onPageChange(page - 1)}
          disabled={page <= 1}
          className="btn-secondary px-2.5 py-1.5 text-xs disabled:opacity-40"
        >
          <ChevronLeft className="w-4 h-4" /> Prev
        </button>
        <button
          onClick={() => onPageChange(page + 1)}
          disabled={page >= totalPages}
          className="btn-secondary px-2.5 py-1.5 text-xs disabled:opacity-40"
        >
          Next <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}

export function SimpleBarChart({ data = [], valueKey = 'total', labelKey = 'label', formatValue = (v) => v }) {
  const max = Math.max(1, ...data.map((d) => Number(d[valueKey]) || 0));
  return (
    <div className="w-full h-48 flex items-end gap-2 pt-4">
      {data.map((d, idx) => {
        const val = Number(d[valueKey]) || 0;
        const pct = Math.max(4, Math.round((val / max) * 100));
        return (
          <div key={idx} className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end group">
            <span className="text-[10px] font-semibold text-slate-600 dark:text-slate-300 opacity-0 group-hover:opacity-100 transition">
              {formatValue(val)}
            </span>
            <div className="w-full flex items-end justify-center h-36">
              <div
                style={{ height: `${pct}%` }}
                className="w-full max-w-[38px] rounded-t-lg bg-gradient-to-t from-blue-600 to-violet-500 shadow-sm group-hover:from-blue-500 group-hover:to-violet-400 transition-all"
                title={`${d[labelKey]}: ${formatValue(val)}`}
              />
            </div>
            <span className="text-[11px] font-medium text-slate-600 dark:text-slate-400 truncate max-w-full">
              {d[labelKey]}
            </span>
          </div>
        );
      })}
    </div>
  );
}

export function SimpleLineChart({ data = [], valueKey = 'weightKg', labelKey = 'label', unit = 'kg' }) {
  if (!data.length) return null;
  if (data.length === 1) {
    return (
      <div className="p-4 text-center text-sm text-slate-600 dark:text-slate-300">
        Single data point: <strong>{data[0][valueKey]} {unit}</strong> ({data[0][labelKey]})
      </div>
    );
  }
  const values = data.map((d) => Number(d[valueKey]) || 0);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = Math.max(1, max - min);
  const width = 520;
  const height = 160;
  const pad = 22;

  const points = data.map((d, i) => {
    const x = pad + (i / (data.length - 1)) * (width - pad * 2);
    const y = height - pad - (((Number(d[valueKey]) || 0) - min) / range) * (height - pad * 2);
    return { x, y, val: d[valueKey], label: d[labelKey] };
  });

  const pathD = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');

  return (
    <div className="w-full overflow-x-auto">
      <svg viewBox={`0 0 ${width} ${height + 24}`} className="w-full h-48">
        <path d={pathD} fill="none" stroke="url(#lineGrad)" strokeWidth="3" strokeLinecap="round" />
        <defs>
          <linearGradient id="lineGrad" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#2563eb" />
            <stop offset="100%" stopColor="#7c3aed" />
          </linearGradient>
        </defs>
        {points.map((p, i) => (
          <g key={i}>
            <circle cx={p.x} cy={p.y} r="4.5" fill="#4f46e5" stroke="#ffffff" strokeWidth="1.5" />
            <text x={p.x} y={p.y - 10} textAnchor="middle" className="fill-slate-700 dark:fill-slate-200 text-[10px] font-semibold">
              {p.val}
            </text>
            <text x={p.x} y={height + 14} textAnchor="middle" className="fill-slate-500 dark:fill-slate-400 text-[10px]">
              {p.label}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
}

export function RazorpayCheckoutModal({ open, onClose, amountInr, memberId, invoiceId, renewPlanId, description, onSuccess }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [orderInfo, setOrderInfo] = useState(null);

  const startOrder = async () => {
    setLoading(true);
    setError('');
    try {
      const order = await api.post('/razorpay/create-order', { amount: amountInr });
      setOrderInfo(order);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const completeTestPayment = async () => {
    if (!orderInfo) return;
    setLoading(true);
    setError('');
    try {
      const res = await api.post('/razorpay/verify', {
        razorpayOrderId: orderInfo.orderId,
        memberId,
        invoiceId,
        renewPlanId,
        amountInr,
        simulateTestSuccess: true,
      });
      setOrderInfo(null);
      onSuccess(res);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal open={open} onClose={() => { setOrderInfo(null); onClose(); }} title="Razorpay Online Payment" maxWidth="max-w-md">
      <div className="space-y-4">
        <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-200">
          <strong>Test Mode Active:</strong> Razorpay live keys are not set in <code>.env</code>. Payments use signed server verification in Test Mode and generate real receipts.
        </div>

        <div className="p-4 rounded-xl bg-slate-100/80 dark:bg-slate-800/70 space-y-1">
          <p className="text-xs text-slate-500 dark:text-slate-400">Paying For</p>
          <p className="font-semibold text-slate-900 dark:text-white">{description || 'Membership / Dues Payment'}</p>
          <p className="text-2xl font-extrabold text-indigo-600 dark:text-indigo-400 mt-1">{formatINR(amountInr)}</p>
        </div>

        {error && <p className="text-sm text-rose-600 dark:text-rose-400">{error}</p>}

        {!orderInfo ? (
          <button onClick={startOrder} disabled={loading} className="btn-primary w-full py-2.5">
            {loading ? 'Creating Razorpay Order...' : `Create Order & Proceed (${formatINR(amountInr)})`}
          </button>
        ) : (
          <div className="space-y-3">
            <div className="text-xs text-slate-600 dark:text-slate-300 p-3 rounded-xl border border-indigo-200 dark:border-indigo-800 bg-indigo-50/50 dark:bg-indigo-950/30">
              <p>Order ID: <code className="font-mono">{orderInfo.orderId}</code></p>
              <p>Mode: <strong>{orderInfo.isTestMode ? 'TEST MODE' : 'LIVE'}</strong></p>
            </div>
            <button onClick={completeTestPayment} disabled={loading} className="btn-primary w-full py-2.5">
              <CheckCircle2 className="w-4 h-4" />
              {loading ? 'Verifying Signature...' : 'Simulate Razorpay Payment Success'}
            </button>
          </div>
        )}
      </div>
    </Modal>
  );
}
