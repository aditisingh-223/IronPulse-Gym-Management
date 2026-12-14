import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Download, HeartPulse, QrCode, RefreshCw } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { api } from '../api/client';
import { formatINR, formatISTDate } from '../utils/format';
import { ErrorState, GlassCard, LoadingState, StatusBadge } from '../components/UI';

export default function MemberProfilePage() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get(`/members/${id}`);
      setData(res);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [id]);

  if (loading) return <LoadingState label="Loading member profile..." />;
  if (error) return <ErrorState message={error} onRetry={load} />;
  if (!data?.member) return null;

  const { member, invoices = [], payments = [], attendance = [], progressLogs = [], workoutPlans = [], dietPlans = [] } = data;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link to="/members" className="btn-secondary">
          <ArrowLeft className="w-4 h-4" /> Back to Members
        </Link>
        <button onClick={load} className="btn-secondary">
          <RefreshCw className="w-4 h-4" /> Refresh
        </button>
      </div>

      {/* Top Profile Header */}
      <div className="grid lg:grid-cols-3 gap-5">
        <GlassCard className="p-5 lg:col-span-2">
          <div className="flex flex-wrap items-start gap-4">
            {member.photo ? (
              <img src={member.photo} alt={member.name} className="w-20 h-20 rounded-2xl object-cover shadow-md" />
            ) : (
              <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-blue-600 to-violet-600 text-white text-2xl font-extrabold flex items-center justify-center shadow-md">
                {member.name?.charAt(0)}
              </div>
            )}
            <div className="flex-1 min-w-[200px]">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl font-extrabold">{member.name}</h1>
                <StatusBadge status={member.status} />
              </div>
              <p className="text-xs text-slate-500 mt-1">
                {member.memberCode} • {member.phone} {member.email ? `• ${member.email}` : ''}
              </p>
              <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div className="p-2.5 rounded-xl bg-white/60 dark:bg-slate-800/60">
                  <p className="text-slate-500">Current Plan</p>
                  <p className="font-bold mt-0.5">{member.planId?.name || 'None'}</p>
                </div>
                <div className="p-2.5 rounded-xl bg-white/60 dark:bg-slate-800/60">
                  <p className="text-slate-500">Expiry Date</p>
                  <p className="font-bold mt-0.5">{formatISTDate(member.expiryDate)}</p>
                </div>
                <div className="p-2.5 rounded-xl bg-white/60 dark:bg-slate-800/60">
                  <p className="text-slate-500">Trainer</p>
                  <p className="font-bold mt-0.5">{member.assignedTrainer?.name || 'Unassigned'}</p>
                </div>
                <div className="p-2.5 rounded-xl bg-white/60 dark:bg-slate-800/60">
                  <p className="text-slate-500">Pending Dues</p>
                  <p className={`font-bold mt-0.5 ${member.currentCycleDue > 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
                    {formatINR(member.currentCycleDue)}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Health Notes */}
          <div className="mt-5 pt-4 border-t border-slate-200/70 dark:border-slate-700/70">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5 mb-2">
              <HeartPulse className="w-4 h-4 text-rose-500" /> Health & Emergency Notes
            </h2>
            <div className="grid sm:grid-cols-3 gap-2 text-xs">
              <p><strong>Blood Group:</strong> {member.healthNotes?.bloodGroup || '—'}</p>
              <p><strong>Goal:</strong> {member.healthNotes?.fitnessGoal || '—'}</p>
              <p><strong>Allergies:</strong> {member.healthNotes?.allergies || 'None'}</p>
              <p className="sm:col-span-2"><strong>Medical:</strong> {member.healthNotes?.medicalConditions || 'None reported'}</p>
              <p>
                <strong>Emergency:</strong>{' '}
                {member.healthNotes?.emergencyContactName
                  ? `${member.healthNotes.emergencyContactName} (${member.healthNotes.emergencyContactPhone})`
                  : '—'}
              </p>
            </div>
          </div>
        </GlassCard>

        {/* QR Pass */}
        <GlassCard className="p-5 flex flex-col items-center justify-center text-center">
          <div className="flex items-center gap-1.5 text-xs font-bold uppercase text-indigo-600 dark:text-indigo-300 mb-3">
            <QrCode className="w-4 h-4" /> Member QR Pass
          </div>
          <div className="p-3 bg-white rounded-2xl shadow-md">
            <QRCodeSVG value={member.qrCodeToken || member.memberCode} size={150} />
          </div>
          <p className="mt-3 text-xs font-mono text-slate-600 dark:text-slate-300">{member.memberCode}</p>
          <p className="text-[11px] text-slate-500 mt-1">Scan at Reception / QR Kiosk for check-in</p>
        </GlassCard>
      </div>

      {/* Invoices & Payments */}
      <div className="grid lg:grid-cols-2 gap-5">
        <GlassCard className="p-5">
          <h2 className="font-bold text-base mb-3">Billing Cycles / Invoices</h2>
          {invoices.length === 0 ? (
            <p className="text-sm text-slate-500">No invoices yet.</p>
          ) : (
            <div className="space-y-2 text-xs">
              {invoices.map((inv) => (
                <div key={inv._id} className="p-3 rounded-xl bg-white/60 dark:bg-slate-800/60 flex justify-between items-center">
                  <div>
                    <p className="font-bold">{inv.invoiceNumber} — {inv.planName}</p>
                    <p className="text-slate-500">{formatISTDate(inv.startDate)} → {formatISTDate(inv.expiryDate)}</p>
                  </div>
                  <div className="text-right">
                    <StatusBadge status={inv.status} />
                    <p className="mt-1 font-semibold">
                      Paid {formatINR(inv.paidAmount)} / {formatINR(inv.totalPayable)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </GlassCard>

        <GlassCard className="p-5">
          <h2 className="font-bold text-base mb-3">Payment Receipts</h2>
          {payments.length === 0 ? (
            <p className="text-sm text-slate-500">No payments recorded.</p>
          ) : (
            <div className="space-y-2 text-xs">
              {payments.map((p) => (
                <div key={p._id} className="p-3 rounded-xl bg-white/60 dark:bg-slate-800/60 flex justify-between items-center">
                  <div>
                    <p className="font-bold">{p.receiptNumber} ({p.method.toUpperCase()})</p>
                    <p className="text-slate-500">{formatISTDate(p.paymentDate, true)}</p>
                    {p.status === 'cancelled' && <p className="text-rose-600">Cancelled: {p.cancelReason}</p>}
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="text-right">
                      <p className="font-bold">{formatINR(p.amountPaid)}</p>
                      <StatusBadge status={p.status} />
                    </div>
                    <a
                      href={`/api/payments/${p._id}/receipt`}
                      target="_blank"
                      rel="noreferrer"
                      className="btn-secondary p-2"
                      title="PDF Receipt"
                    >
                      <Download className="w-3.5 h-3.5" />
                    </a>
                  </div>
                </div>
              ))}
            </div>
          )}
        </GlassCard>
      </div>

      {/* Attendance, Workouts, Diets & Progress */}
      <div className="grid lg:grid-cols-3 gap-5">
        <GlassCard className="p-5">
          <h2 className="font-bold text-base mb-3">Recent Check-Ins</h2>
          {attendance.length === 0 ? (
            <p className="text-xs text-slate-500">No check-ins recorded.</p>
          ) : (
            <div className="space-y-2 text-xs max-h-60 overflow-y-auto">
              {attendance.map((a) => (
                <div key={a._id} className="flex justify-between items-center py-1.5 border-b border-slate-200/50 dark:border-slate-700/50">
                  <span>{formatISTDate(a.checkInTime, true)}</span>
                  <StatusBadge status={a.statusAtCheckIn} />
                </div>
              ))}
            </div>
          )}
        </GlassCard>

        <GlassCard className="p-5">
          <h2 className="font-bold text-base mb-3">Assigned Workouts & Diets</h2>
          <div className="space-y-3 text-xs">
            <div>
              <p className="font-bold text-slate-500 uppercase mb-1">Workouts ({workoutPlans.length})</p>
              {workoutPlans.map((w) => (
                <p key={w._id} className="font-medium">• {w.title} ({w.goal})</p>
              ))}
              {workoutPlans.length === 0 && <p className="text-slate-500">None assigned</p>}
            </div>
            <div>
              <p className="font-bold text-slate-500 uppercase mb-1">Diet Plans ({dietPlans.length})</p>
              {dietPlans.map((d) => (
                <p key={d._id} className="font-medium">• {d.title} ({d.dailyCalories} kcal)</p>
              ))}
              {dietPlans.length === 0 && <p className="text-slate-500">None assigned</p>}
            </div>
          </div>
        </GlassCard>

        <GlassCard className="p-5">
          <h2 className="font-bold text-base mb-3">Latest Progress</h2>
          {progressLogs.length === 0 ? (
            <p className="text-xs text-slate-500">No progress entries yet.</p>
          ) : (
            <div className="space-y-2 text-xs">
              {progressLogs.slice(0, 4).map((l) => (
                <div key={l._id} className="p-2 rounded-lg bg-white/60 dark:bg-slate-800/60 flex justify-between">
                  <span>{formatISTDate(l.date)}</span>
                  <span className="font-bold">{l.weightKg} kg • BMI {l.bmi}</span>
                </div>
              ))}
            </div>
          )}
        </GlassCard>
      </div>
    </div>
  );
}
