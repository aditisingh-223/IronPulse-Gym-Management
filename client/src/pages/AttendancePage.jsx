import React, { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, ClipboardCheck, Clock, Search } from 'lucide-react';
import { api } from '../api/client';
import { formatINR, formatISTDate, getISTTodayInput } from '../utils/format';
import { EmptyState, ErrorState, GlassCard, LoadingState, Pagination, StatusBadge } from '../components/UI';

export default function AttendancePage() {
  const [logs, setLogs] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [dateFilter, setDateFilter] = useState(getISTTodayInput());
  const [subjectType, setSubjectType] = useState('');
  const [page, setPage] = useState(1);

  const [lookupQuery, setLookupQuery] = useState('');
  const [matches, setMatches] = useState([]);
  const [lastCheckIn, setLastCheckIn] = useState(null);
  const [checkInError, setCheckInError] = useState('');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadLogs = async (p = page) => {
    setLoading(true);
    setError('');
    try {
      const qs = new URLSearchParams({
        page: String(p),
        limit: '20',
        ...(dateFilter ? { date: dateFilter } : {}),
        ...(subjectType ? { subjectType } : {}),
      });
      const res = await api.get(`/attendance?${qs.toString()}`);
      setLogs(res.logs || []);
      setPagination(res.pagination || { page: 1, totalPages: 1, total: 0 });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLogs(page);
  }, [page, dateFilter, subjectType]);

  useEffect(() => {
    const t = setTimeout(() => {
      if (lookupQuery.trim().length >= 2) {
        api
          .get(`/attendance/lookup?q=${encodeURIComponent(lookupQuery.trim())}`)
          .then((d) => setMatches(d.members || []))
          .catch(() => {});
      } else {
        setMatches([]);
      }
    }, 200);
    return () => clearTimeout(t);
  }, [lookupQuery]);

  const performCheckIn = async (payload) => {
    setCheckInError('');
    try {
      const res = await api.post('/attendance/check-in', payload);
      setLastCheckIn(res);
      setLookupQuery('');
      setMatches([]);
      await loadLogs(1);
    } catch (err) {
      setCheckInError(err.message);
    }
  };

  const handleStaffCheck = async (action) => {
    try {
      await api.post('/attendance/staff-check-in', { action });
      await loadLogs(1);
    } catch (err) {
      alert(err.message);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold">Attendance & Check-In</h1>
          <p className="text-xs text-slate-600 dark:text-slate-300">
            Check in members by name, phone, or ID with instant expiry & dues alerts (IST).
          </p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => handleStaffCheck('checkin')} className="btn-secondary">
            <Clock className="w-4 h-4" /> My Staff Check-In
          </button>
          <button onClick={() => handleStaffCheck('checkout')} className="btn-secondary">
            Staff Check-Out
          </button>
        </div>
      </div>

      {/* Instant Check-In Box */}
      <GlassCard className="p-5">
        <h2 className="font-bold text-base mb-3">Quick Member Check-In</h2>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (lookupQuery.trim()) performCheckIn({ query: lookupQuery.trim() });
          }}
          className="flex flex-col sm:flex-row gap-3"
        >
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={lookupQuery}
              onChange={(e) => setLookupQuery(e.target.value)}
              placeholder="Type member name, phone, or ID (e.g. IP-0001)..."
              className="input-field pl-10"
            />
          </div>
          <button type="submit" className="btn-primary">
            <ClipboardCheck className="w-4 h-4" /> Check In
          </button>
        </form>

        {matches.length > 0 && (
          <div className="mt-3 divide-y divide-slate-200/70 dark:divide-slate-700/70 rounded-xl border border-slate-200/80 dark:border-slate-700/80 bg-white/80 dark:bg-slate-800/80">
            {matches.map((m) => (
              <div key={m._id} className="p-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-bold">
                    {m.name} <span className="text-xs font-normal text-slate-500">({m.memberCode})</span>
                  </p>
                  <p className="text-xs text-slate-500">
                    {m.phone} • {m.planId?.name || 'No Plan'} •{' '}
                    {m.daysRemaining !== null
                      ? m.daysRemaining < 0
                        ? `Expired ${Math.abs(m.daysRemaining)}d ago`
                        : `${m.daysRemaining}d left`
                      : 'No expiry'}
                    {m.currentCycleDue > 0 ? ` • Dues: ${formatINR(m.currentCycleDue)}` : ''}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={m.status} />
                  <button
                    onClick={() => performCheckIn({ memberId: m._id })}
                    className="btn-primary py-1.5 px-3 text-xs"
                  >
                    Mark Present
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {checkInError && (
          <div className="mt-3 p-3 rounded-xl bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300 text-xs font-semibold">
            {checkInError}
          </div>
        )}

        {lastCheckIn && (
          <div
            className={`mt-4 p-4 rounded-xl border flex flex-wrap items-center justify-between gap-3 ${
              lastCheckIn.warnings?.length
                ? 'bg-amber-50/90 border-amber-300 text-amber-900 dark:bg-amber-950/50 dark:border-amber-700 dark:text-amber-200'
                : 'bg-emerald-50/90 border-emerald-300 text-emerald-900 dark:bg-emerald-950/50 dark:border-emerald-700 dark:text-emerald-200'
            }`}
          >
            <div className="flex items-center gap-3">
              {lastCheckIn.warnings?.length ? (
                <AlertTriangle className="w-6 h-6 text-amber-600 shrink-0" />
              ) : (
                <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0" />
              )}
              <div>
                <p className="font-bold text-sm">
                  Checked In: {lastCheckIn.attendance?.memberId?.name} ({lastCheckIn.attendance?.memberId?.memberCode})
                </p>
                <p className="text-xs">
                  {lastCheckIn.warnings?.length
                    ? `Warning: ${lastCheckIn.warnings.join(' ')}`
                    : 'Membership active & verified!'}
                </p>
              </div>
            </div>
            <StatusBadge status={lastCheckIn.statusAtCheckIn} />
          </div>
        )}
      </GlassCard>

      {/* Filters & History */}
      <GlassCard className="p-4">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <h2 className="font-bold text-base">Attendance History</h2>
          <div className="flex flex-wrap gap-2">
            <input
              type="date"
              className="input-field w-auto text-xs"
              value={dateFilter}
              onChange={(e) => {
                setPage(1);
                setDateFilter(e.target.value);
              }}
            />
            <button
              onClick={() => {
                setPage(1);
                setDateFilter('');
              }}
              className="btn-secondary text-xs py-1.5"
            >
              All Dates
            </button>
            <select
              className="input-field w-auto text-xs"
              value={subjectType}
              onChange={(e) => {
                setPage(1);
                setSubjectType(e.target.value);
              }}
            >
              <option value="">All (Members & Staff)</option>
              <option value="member">Members Only</option>
              <option value="staff">Staff Only</option>
            </select>
          </div>
        </div>

        {loading ? (
          <LoadingState label="Loading attendance logs..." />
        ) : error ? (
          <ErrorState message={error} onRetry={() => loadLogs(page)} />
        ) : logs.length === 0 ? (
          <EmptyState title="No check-ins found" description="No attendance records match the selected date filter." />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs uppercase text-slate-500 border-b border-slate-200/70 dark:border-slate-700/70">
                    <th className="pb-2">Person</th>
                    <th className="pb-2">Type</th>
                    <th className="pb-2">Check-In (IST)</th>
                    <th className="pb-2">Method</th>
                    <th className="pb-2">Status</th>
                    <th className="pb-2">Notes / Warnings</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/60 dark:divide-slate-700/60">
                  {logs.map((l) => (
                    <tr key={l._id}>
                      <td className="py-2.5">
                        {l.subjectType === 'staff' ? (
                          <div>
                            <p className="font-semibold">{l.userId?.name || 'Staff'}</p>
                            <p className="text-xs text-slate-500 capitalize">{l.userId?.role}</p>
                          </div>
                        ) : (
                          <div>
                            <p className="font-semibold">{l.memberId?.name || 'Member'}</p>
                            <p className="text-xs text-slate-500">
                              {l.memberId?.memberCode} • {l.memberId?.phone}
                            </p>
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 text-xs capitalize">{l.subjectType}</td>
                      <td className="py-2.5 text-xs">{formatISTDate(l.checkInTime, true)}</td>
                      <td className="py-2.5 text-xs uppercase font-semibold">{l.method}</td>
                      <td className="py-2.5">
                        <StatusBadge status={l.statusAtCheckIn} />
                      </td>
                      <td className="py-2.5 text-xs text-amber-600 dark:text-amber-400">
                        {l.warningNote || (l.checkOutTime ? `Out: ${formatISTDate(l.checkOutTime, true)}` : 'OK')}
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
          </>
        )}
      </GlassCard>
    </div>
  );
}
