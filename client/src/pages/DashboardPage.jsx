import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  CalendarClock,
  CheckSquare,
  ClipboardCheck,
  IndianRupee,
  Package,
  QrCode,
  UserPlus,
  Users,
  Wallet,
  Wrench,
} from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { formatINR, formatISTDate } from '../utils/format';
import {
  EmptyState,
  ErrorState,
  GlassCard,
  LoadingState,
  SimpleBarChart,
  StatCard,
  StatusBadge,
} from '../components/UI';

export default function DashboardPage() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadDashboard = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/dashboard');
      setData(res);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  if (loading) return <LoadingState label="Loading dashboard metrics..." />;
  if (error) return <ErrorState message={error} onRetry={loadDashboard} />;
  if (!data) return <EmptyState title="No dashboard data" />;

  if (data.role === 'trainer') {
    const s = data.stats || {};
    return (
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-extrabold">Trainer Dashboard</h1>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              Welcome back, {user?.name}. Manage your assigned members, workouts, diets and classes.
            </p>
          </div>
          <div className="flex gap-2">
            <Link to="/workouts" className="btn-primary">
              Workout Plans
            </Link>
            <Link to="/diets" className="btn-secondary">
              Diet Plans
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard title="Assigned Members" value={s.assignedMembers} icon={Users} />
          <StatCard title="Checked In Today" value={s.todayCheckIns} icon={ClipboardCheck} accent="from-emerald-500 to-teal-600" />
          <StatCard title="Upcoming Classes" value={s.upcomingClassesCount} icon={CalendarClock} accent="from-violet-500 to-purple-600" />
          <StatCard title="Active Plans Managed" value={s.plansManaged} icon={CheckSquare} accent="from-sky-500 to-indigo-600" />
        </div>

        <div className="grid lg:grid-cols-2 gap-5">
          <GlassCard className="p-5">
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-bold text-base">My Assigned Members</h2>
              <Link to="/members" className="text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                View All
              </Link>
            </div>
            {data.assignedMembers?.length === 0 ? (
              <p className="text-sm text-slate-500 py-4">No members assigned yet.</p>
            ) : (
              <div className="divide-y divide-slate-200/70 dark:divide-slate-700/70">
                {data.assignedMembers.map((m) => (
                  <Link
                    key={m._id}
                    to={`/members/${m._id}`}
                    className="py-2.5 flex items-center justify-between hover:bg-white/40 dark:hover:bg-slate-800/40 px-2 rounded-lg"
                  >
                    <div>
                      <p className="text-sm font-semibold">{m.name}</p>
                      <p className="text-xs text-slate-500">
                        {m.memberCode} • {m.planId?.name || 'No Plan'}
                      </p>
                    </div>
                    <StatusBadge status={m.status} />
                  </Link>
                ))}
              </div>
            )}
          </GlassCard>

          <GlassCard className="p-5">
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-bold text-base">Upcoming Classes</h2>
              <Link to="/classes" className="text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                Timetable
              </Link>
            </div>
            {data.upcomingClasses?.length === 0 ? (
              <p className="text-sm text-slate-500 py-4">No upcoming classes scheduled.</p>
            ) : (
              <div className="space-y-2.5">
                {data.upcomingClasses.map((c) => (
                  <div key={c._id} className="p-3 rounded-xl bg-white/60 dark:bg-slate-800/60 flex justify-between items-center">
                    <div>
                      <p className="font-semibold text-sm">{c.title}</p>
                      <p className="text-xs text-slate-500">
                        {formatISTDate(c.startTime, true)} • {c.room}
                      </p>
                    </div>
                    <span className="text-xs font-bold text-indigo-600 dark:text-indigo-300">
                      {(c.bookings || []).filter((b) => b.status === 'confirmed').length}/{c.capacity} booked
                    </span>
                  </div>
                ))}
              </div>
            )}
          </GlassCard>
        </div>
      </div>
    );
  }

  const s = data.stats || {};
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">Gym Overview</h1>
          <p className="text-xs text-slate-600 dark:text-slate-300">
            Real-time operations in Asia/Kolkata (IST) • All amounts in INR (₹)
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to="/attendance" className="btn-secondary">
            <ClipboardCheck className="w-4 h-4" /> Check-In
          </Link>
          <Link to="/qr-checkin" className="btn-secondary">
            <QrCode className="w-4 h-4" /> QR Scan
          </Link>
          <Link to="/members" className="btn-primary">
            <UserPlus className="w-4 h-4" /> Add Member
          </Link>
        </div>
      </div>

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        <StatCard title="Active Members" value={s.activeMembers} subtitle={`${s.frozenMembers} frozen`} icon={Users} />
        <StatCard
          title="Expiring (7 Days)"
          value={s.expiringIn7Days}
          subtitle={`${s.expiredMembers} expired`}
          icon={CalendarClock}
          accent="from-amber-500 to-orange-600"
        />
        <StatCard
          title="Today's Check-Ins"
          value={s.todayCheckIns}
          subtitle="IST today"
          icon={ClipboardCheck}
          accent="from-emerald-500 to-teal-600"
        />
        <StatCard
          title="Month Collection"
          value={formatINR(s.monthlyCollection)}
          subtitle={`Store: ${formatINR(s.storeCollection)}`}
          icon={IndianRupee}
          accent="from-blue-600 to-indigo-600"
        />
        <StatCard
          title="Pending Dues"
          value={formatINR(s.pendingDues)}
          subtitle="Unpaid / partial"
          icon={Wallet}
          accent="from-rose-500 to-pink-600"
        />
        <StatCard
          title="Ops Alerts"
          value={s.lowStockCount + s.serviceDueCount + s.openEnquiriesCount}
          subtitle={`${s.lowStockCount} low stock • ${s.serviceDueCount} service`}
          icon={AlertTriangle}
          accent="from-violet-500 to-purple-600"
        />
      </div>

      {/* Charts */}
      <div className="grid lg:grid-cols-2 gap-5">
        <GlassCard className="p-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-bold text-base">6-Month Collection Trend (INR)</h2>
              <p className="text-xs text-slate-500">Membership + Store sales combined</p>
            </div>
            <Link to="/reports" className="text-xs font-semibold text-indigo-600 dark:text-indigo-400">
              Full Reports
            </Link>
          </div>
          <SimpleBarChart
            data={data.monthlyTrend || []}
            valueKey="total"
            labelKey="label"
            formatValue={(v) => formatINR(v)}
          />
        </GlassCard>

        <GlassCard className="p-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-bold text-base">7-Day Attendance Check-Ins</h2>
              <p className="text-xs text-slate-500">Daily member footfall (IST)</p>
            </div>
            <Link to="/attendance" className="text-xs font-semibold text-indigo-600 dark:text-indigo-400">
              Attendance Log
            </Link>
          </div>
          <SimpleBarChart data={data.checkInTrend || []} valueKey="count" labelKey="label" />
        </GlassCard>
      </div>

      {/* Actionable Lists */}
      <div className="grid lg:grid-cols-2 gap-5">
        <GlassCard className="p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-bold text-base">Expiring in Next 7 Days</h2>
            <Link to="/members?filter=expiring" className="text-xs font-semibold text-indigo-600 dark:text-indigo-400">
              View All
            </Link>
          </div>
          {data.expiringSoon?.length === 0 ? (
            <p className="text-sm text-slate-500 py-4">No memberships expiring in the next 7 days.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs text-slate-500 border-b border-slate-200/70 dark:border-slate-700/70">
                    <th className="pb-2">Member</th>
                    <th className="pb-2">Plan</th>
                    <th className="pb-2">Expiry</th>
                    <th className="pb-2 text-right">Days Left</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/60 dark:divide-slate-700/60">
                  {data.expiringSoon.map((m) => (
                    <tr key={m._id} className="hover:bg-white/40 dark:hover:bg-slate-800/40">
                      <td className="py-2.5">
                        <Link to={`/members/${m._id}`} className="font-semibold text-indigo-600 dark:text-indigo-400">
                          {m.name}
                        </Link>
                        <p className="text-xs text-slate-500">{m.phone}</p>
                      </td>
                      <td className="py-2.5 text-xs">{m.planId?.name || '—'}</td>
                      <td className="py-2.5 text-xs">{formatISTDate(m.expiryDate)}</td>
                      <td className="py-2.5 text-right">
                        <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-300">
                          {m.daysRemaining}d
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </GlassCard>

        <GlassCard className="p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-bold text-base">Top Pending Dues</h2>
            <Link to="/payments?tab=dues" className="text-xs font-semibold text-indigo-600 dark:text-indigo-400">
              Collect Dues
            </Link>
          </div>
          {data.pendingDuesList?.length === 0 ? (
            <p className="text-sm text-slate-500 py-4">Zero pending dues! All invoices are settled.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs text-slate-500 border-b border-slate-200/70 dark:border-slate-700/70">
                    <th className="pb-2">Member</th>
                    <th className="pb-2">Plan</th>
                    <th className="pb-2 text-right">Due Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/60 dark:divide-slate-700/60">
                  {data.pendingDuesList.map((m) => (
                    <tr key={m._id} className="hover:bg-white/40 dark:hover:bg-slate-800/40">
                      <td className="py-2.5">
                        <Link to={`/members/${m._id}`} className="font-semibold text-indigo-600 dark:text-indigo-400">
                          {m.name}
                        </Link>
                        <p className="text-xs text-slate-500">
                          {m.memberCode} • {m.phone}
                        </p>
                      </td>
                      <td className="py-2.5 text-xs">{m.planId?.name || '—'}</td>
                      <td className="py-2.5 text-right font-bold text-rose-600 dark:text-rose-400">
                        {formatINR(m.currentCycleDue)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </GlassCard>
      </div>

      {/* Quick Operational Shortcuts */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Link to="/store" className="glass-card-hover p-4 flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300">
            <Package className="w-5 h-5" />
          </div>
          <div>
            <p className="text-sm font-bold">Low Stock Items: {s.lowStockCount}</p>
            <p className="text-xs text-slate-500">Open Store & Inventory</p>
          </div>
        </Link>
        <Link to="/equipment" className="glass-card-hover p-4 flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-sky-100 text-sky-700 dark:bg-sky-900/40 dark:text-sky-300">
            <Wrench className="w-5 h-5" />
          </div>
          <div>
            <p className="text-sm font-bold">Equipment Service Due: {s.serviceDueCount}</p>
            <p className="text-xs text-slate-500">View Maintenance Schedule</p>
          </div>
        </Link>
        <Link to="/enquiries" className="glass-card-hover p-4 flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-violet-100 text-violet-700 dark:bg-violet-900/40 dark:text-violet-300">
            <UserPlus className="w-5 h-5" />
          </div>
          <div>
            <p className="text-sm font-bold">Active Enquiries: {s.openEnquiriesCount}</p>
            <p className="text-xs text-slate-500">Follow-ups & Trial Conversions</p>
          </div>
        </Link>
      </div>
    </div>
  );
}
