import React, { useEffect, useState } from 'react';
import { BarChart3, Download, FileSpreadsheet } from 'lucide-react';
import { api } from '../api/client';
import { EmptyState, ErrorState, GlassCard, LoadingState } from '../components/UI';

const REPORT_TYPES = [
  { id: 'revenue', label: 'Revenue & Collections' },
  { id: 'dues', label: 'Pending Dues' },
  { id: 'expiring', label: 'Expiring Memberships' },
  { id: 'attendance', label: 'Attendance Logs' },
  { id: 'trainers', label: 'Trainer Commissions' },
  { id: 'profit', label: 'Profit & Loss' },
];

export default function ReportsPage() {
  const [type, setType] = useState('revenue');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const qs = new URLSearchParams({
        ...(from ? { from } : {}),
        ...(to ? { to } : {}),
      });
      const res = await api.get(`/reports/${type}?${qs.toString()}`);
      setReport(res);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [type]);

  const exportUrl = (format) => {
    const qs = new URLSearchParams({
      format,
      ...(from ? { from } : {}),
      ...(to ? { to } : {}),
    });
    return `/api/reports/${type}/export?${qs.toString()}`;
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold">Reports & Exports</h1>
          <p className="text-xs text-slate-600 dark:text-slate-300">
            Generate real-time financial and operational reports in CSV and PDF formats.
          </p>
        </div>
        <div className="flex gap-2">
          <a href={exportUrl('csv')} className="btn-secondary">
            <FileSpreadsheet className="w-4 h-4" /> Export CSV
          </a>
          <a href={exportUrl('pdf')} className="btn-primary">
            <Download className="w-4 h-4" /> Export PDF
          </a>
        </div>
      </div>

      <GlassCard className="p-4 space-y-3">
        <div className="flex flex-wrap gap-2">
          {REPORT_TYPES.map((rt) => (
            <button
              key={rt.id}
              onClick={() => setType(rt.id)}
              className={type === rt.id ? 'btn-primary text-xs' : 'btn-secondary text-xs'}
            >
              <BarChart3 className="w-3.5 h-3.5" /> {rt.label}
            </button>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            load();
          }}
          className="flex flex-wrap items-end gap-3 pt-2"
        >
          <div>
            <label className="block text-[11px] font-semibold mb-1">From Date (IST)</label>
            <input type="date" className="input-field text-xs" value={from} onChange={(e) => setFrom(e.target.value)} />
          </div>
          <div>
            <label className="block text-[11px] font-semibold mb-1">To Date (IST)</label>
            <input type="date" className="input-field text-xs" value={to} onChange={(e) => setTo(e.target.value)} />
          </div>
          <button type="submit" className="btn-primary text-xs">
            Apply Range
          </button>
          {(from || to) && (
            <button
              type="button"
              onClick={() => {
                setFrom('');
                setTo('');
                setTimeout(load, 0);
              }}
              className="btn-secondary text-xs"
            >
              Reset
            </button>
          )}
        </form>
      </GlassCard>

      {loading ? (
        <LoadingState label="Generating report..." />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : !report ? null : (
        <GlassCard className="p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-extrabold">{report.title}</h2>
              <p className="text-xs text-slate-500">{report.subtitle}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              {(report.summary || []).map((s, idx) => (
                <span key={idx} className="px-3 py-1 rounded-xl bg-indigo-100/80 dark:bg-indigo-900/50 text-indigo-800 dark:text-indigo-200 text-xs font-bold">
                  {s}
                </span>
              ))}
            </div>
          </div>

          {report.rows?.length === 0 ? (
            <EmptyState title="No rows in this period" />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="text-left uppercase text-slate-500 border-b border-slate-200/70 dark:border-slate-700/70">
                    {report.columns.map((c) => (
                      <th key={c.key} className="pb-2 pr-3">
                        {c.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/60 dark:divide-slate-700/60">
                  {report.rows.map((row, rIdx) => (
                    <tr key={rIdx}>
                      {report.columns.map((c) => (
                        <td key={c.key} className="py-2 pr-3">
                          {row[c.key] ?? '—'}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </GlassCard>
      )}
    </div>
  );
}
