import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import {
  Activity,
  CalendarDays,
  ClipboardCheck,
  CreditCard,
  Download,
  Dumbbell,
  QrCode,
  Receipt,
  Utensils,
} from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { formatINR, formatISTDate } from '../utils/format';
import {
  EmptyState,
  ErrorState,
  GlassCard,
  LoadingState,
  RazorpayCheckoutModal,
  SimpleLineChart,
  StatCard,
  StatusBadge,
} from '../components/UI';

export default function MemberPortalPage({ section = 'overview' }) {
  const { refreshMe } = useAuth();
  const [dash, setDash] = useState(null);
  const [plans, setPlans] = useState([]);
  const [payments, setPayments] = useState([]);
  const [attendance, setAttendance] = useState([]);
  const [workouts, setWorkouts] = useState([]);
  const [diets, setDiets] = useState([]);
  const [progressLogs, setProgressLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Razorpay renewal / due checkout
  const [rzpCheckout, setRzpCheckout] = useState(null);

  // Progress quick log
  const [weightKg, setWeightKg] = useState('');

  // Profile form
  const [profileForm, setProfileForm] = useState({
    phone: '',
    email: '',
    address: '',
    whatsappOptOut: false,
    smsOptOut: false,
    emailOptOut: false,
  });
  const [profileMsg, setProfileMsg] = useState('');

  const loadAll = async () => {
    setLoading(true);
    setError('');
    try {
      const [dRes, pRes, payRes, attRes, wRes, dietRes, progRes] = await Promise.all([
        api.get('/dashboard'),
        api.get('/plans?activeOnly=true'),
        api.get('/payments?limit=50'),
        api.get('/attendance?limit=50'),
        api.get('/training/workouts'),
        api.get('/training/diets'),
        api.get('/training/progress'),
      ]);
      setDash(dRes);
      setPlans(pRes.plans || []);
      setPayments(payRes.payments || []);
      setAttendance(attRes.logs || []);
      setWorkouts(wRes.workouts || []);
      setDiets(dietRes.diets || []);
      setProgressLogs(progRes.logs || []);

      if (dRes.member) {
        setProfileForm({
          phone: dRes.member.phone || '',
          email: dRes.member.email || '',
          address: dRes.member.address || '',
          whatsappOptOut: Boolean(dRes.member.communicationPrefs?.whatsappOptOut),
          smsOptOut: Boolean(dRes.member.communicationPrefs?.smsOptOut),
          emailOptOut: Boolean(dRes.member.communicationPrefs?.emailOptOut),
        });
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, [section]);

  const handleLogWeight = async (e) => {
    e.preventDefault();
    if (!weightKg) return;
    await api.post('/training/progress', { weightKg: Number(weightKg) });
    setWeightKg('');
    await loadAll();
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    if (!dash?.member?._id) return;
    setProfileMsg('');
    await api.put(`/members/${dash.member._id}`, {
      phone: profileForm.phone,
      email: profileForm.email,
      address: profileForm.address,
      communicationPrefs: {
        whatsappOptOut: profileForm.whatsappOptOut,
        smsOptOut: profileForm.smsOptOut,
        emailOptOut: profileForm.emailOptOut,
      },
    });
    setProfileMsg('Profile & notification preferences saved!');
    await refreshMe();
    await loadAll();
  };

  if (loading) return <LoadingState label="Loading your member portal..." />;
  if (error) return <ErrorState message={error} onRetry={loadAll} />;
  if (!dash?.member) return <EmptyState title="Member profile not linked" description="Please contact reception to link your member account." />;

  const m = dash.member;
  const s = dash.stats || {};

  return (
    <div className="space-y-5">
      {section === 'overview' && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-2xl font-extrabold">Welcome, {m.name}</h1>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                Member ID: <strong>{m.memberCode}</strong> • Coach: {m.assignedTrainer?.name || 'General Floor'}
              </p>
            </div>
            <Link to="/classes" className="btn-primary">
              <CalendarDays className="w-4 h-4" /> Book a Class
            </Link>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard
              title="Membership Status"
              value={m.planId?.name || 'No Active Plan'}
              subtitle={m.daysRemaining !== null ? (m.daysRemaining >= 0 ? `${m.daysRemaining} days remaining` : 'Expired') : ''}
              icon={CreditCard}
            />
            <StatCard
              title="Pending Dues"
              value={formatINR(s.pendingDues)}
              icon={Receipt}
              accent={s.pendingDues > 0 ? 'from-rose-500 to-pink-600' : 'from-emerald-500 to-teal-600'}
            />
            <StatCard title="Month Check-Ins" value={s.monthCheckIns} icon={ClipboardCheck} accent="from-sky-500 to-indigo-600" />
            <StatCard
              title="Latest Weight"
              value={s.latestWeightKg ? `${s.latestWeightKg} kg` : '—'}
              icon={Activity}
              accent="from-violet-500 to-purple-600"
            />
          </div>

          <div className="grid lg:grid-cols-3 gap-5">
            <GlassCard className="p-5 flex flex-col items-center text-center justify-center">
              <p className="text-xs font-bold uppercase text-indigo-600 dark:text-indigo-300 flex items-center gap-1.5 mb-3">
                <QrCode className="w-4 h-4" /> My Gym Entry QR Pass
              </p>
              <div className="p-3 bg-white rounded-2xl shadow-md">
                <QRCodeSVG value={m.qrCodeToken || m.memberCode} size={150} />
              </div>
              <p className="mt-2 font-mono text-xs font-bold">{m.memberCode}</p>
            </GlassCard>

            <GlassCard className="p-5 lg:col-span-2 space-y-3">
              <h2 className="font-bold text-base">Quick Actions & Upcoming Classes</h2>
              <div className="grid sm:grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded-xl bg-white/60 dark:bg-slate-800/60">
                  <p className="text-slate-500">Plan Validity</p>
                  <p className="font-bold mt-1">
                    {formatISTDate(m.startDate)} → {formatISTDate(m.expiryDate)}
                  </p>
                  <div className="mt-2 flex gap-2">
                    <Link to="/portal/plan" className="btn-primary py-1 px-3 text-xs">
                      Renew Plan
                    </Link>
                    {m.currentCycleDue > 0 && (
                      <button
                        onClick={() =>
                          setRzpCheckout({
                            amountInr: m.currentCycleDue,
                            description: `Clear pending dues (${m.memberCode})`,
                          })
                        }
                        className="btn-secondary py-1 px-3 text-xs"
                      >
                        Pay Due ({formatINR(m.currentCycleDue)})
                      </button>
                    )}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-white/60 dark:bg-slate-800/60">
                  <p className="text-slate-500">Upcoming Booked Classes</p>
                  {(dash.upcomingClasses || []).length === 0 ? (
                    <p className="mt-1 text-slate-500">No upcoming classes booked.</p>
                  ) : (
                    <div className="mt-1 space-y-1">
                      {dash.upcomingClasses.map((c) => (
                        <p key={c._id} className="font-semibold">
                          • {c.title} ({formatISTDate(c.startTime, true)})
                        </p>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </GlassCard>
          </div>
        </>
      )}

      {section === 'plan' && (
        <div className="space-y-5">
          <h1 className="text-2xl font-extrabold">My Plan & Online Renewal</h1>
          <GlassCard className="p-5 flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-xs text-slate-500">Current Membership</p>
              <h2 className="text-xl font-extrabold">{m.planId?.name || 'No Plan'}</h2>
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                Expires on <strong>{formatISTDate(m.expiryDate)}</strong> • Status: <StatusBadge status={m.status} />
              </p>
            </div>
            <p className="text-xs max-w-sm text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950/40 p-3 rounded-xl">
              {m.daysRemaining !== null && m.daysRemaining >= 0
                ? 'Renewing before expiry automatically extends from your current expiry date!'
                : 'Your plan has expired — renewing starts fresh from today (IST).'}
            </p>
          </GlassCard>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {plans.map((p) => (
              <GlassCard key={p._id} hover className="p-5 flex flex-col justify-between">
                <div>
                  <h3 className="font-extrabold text-base">{p.name}</h3>
                  <p className="text-xs text-slate-500">{p.durationDays} Days</p>
                  <p className="text-2xl font-extrabold text-indigo-600 dark:text-indigo-400 mt-3">
                    {formatINR(p.price)}
                  </p>
                </div>
                <button
                  onClick={() =>
                    setRzpCheckout({
                      amountInr: p.price,
                      renewPlanId: p._id,
                      description: `Renew Membership: ${p.name} (${p.durationDays} days)`,
                    })
                  }
                  className="btn-primary mt-4 w-full text-xs"
                >
                  Renew via Razorpay
                </button>
              </GlassCard>
            ))}
          </div>
        </div>
      )}

      {section === 'payments' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h1 className="text-2xl font-extrabold">My Payments & PDF Receipts</h1>
            {m.currentCycleDue > 0 && (
              <button
                onClick={() =>
                  setRzpCheckout({
                    amountInr: m.currentCycleDue,
                    description: `Settle Pending Balance (${m.memberCode})`,
                  })
                }
                className="btn-primary"
              >
                Pay Pending Due ({formatINR(m.currentCycleDue)})
              </button>
            )}
          </div>
          {payments.length === 0 ? (
            <EmptyState title="No payments found" />
          ) : (
            <GlassCard className="p-4">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-xs uppercase text-slate-500 border-b border-slate-200/70 dark:border-slate-700/70">
                      <th className="pb-2">Receipt #</th>
                      <th className="pb-2">Date</th>
                      <th className="pb-2">Method</th>
                      <th className="pb-2 text-right">Amount</th>
                      <th className="pb-2">Status</th>
                      <th className="pb-2 text-right">PDF</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/60 dark:divide-slate-700/60">
                    {payments.map((p) => (
                      <tr key={p._id}>
                        <td className="py-2.5 font-mono text-xs font-bold">{p.receiptNumber}</td>
                        <td className="py-2.5 text-xs">{formatISTDate(p.paymentDate, true)}</td>
                        <td className="py-2.5 text-xs uppercase">{p.method}</td>
                        <td className="py-2.5 text-right font-bold">{formatINR(p.amountPaid)}</td>
                        <td className="py-2.5"><StatusBadge status={p.status} /></td>
                        <td className="py-2.5 text-right">
                          <a href={`/api/payments/${p._id}/receipt`} target="_blank" rel="noreferrer" className="btn-secondary py-1 px-2.5 text-xs">
                            <Download className="w-3.5 h-3.5" /> Receipt
                          </a>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </GlassCard>
          )}
        </div>
      )}

      {section === 'attendance' && (
        <div className="space-y-4">
          <h1 className="text-2xl font-extrabold">My Attendance History</h1>
          {attendance.length === 0 ? (
            <EmptyState title="No check-ins recorded yet" />
          ) : (
            <GlassCard className="p-4">
              <div className="divide-y divide-slate-200/60 dark:divide-slate-700/60 text-sm">
                {attendance.map((a) => (
                  <div key={a._id} className="py-2.5 flex justify-between items-center">
                    <span>{formatISTDate(a.checkInTime, true)}</span>
                    <div className="flex items-center gap-2">
                      <span className="text-xs uppercase text-slate-500">{a.method}</span>
                      <StatusBadge status={a.statusAtCheckIn} />
                    </div>
                  </div>
                ))}
              </div>
            </GlassCard>
          )}
        </div>
      )}

      {section === 'workout' && (
        <div className="space-y-4">
          <h1 className="text-2xl font-extrabold">My Workout Plan</h1>
          {workouts.length === 0 ? (
            <EmptyState title="No workout plan assigned yet" description="Ask your trainer to assign a workout plan." />
          ) : (
            workouts.map((w) => (
              <GlassCard key={w._id} className="p-5 space-y-3">
                <div className="flex items-center gap-2">
                  <Dumbbell className="w-5 h-5 text-indigo-600" />
                  <h2 className="font-extrabold text-lg">{w.title}</h2>
                </div>
                <p className="text-xs text-slate-500">{w.goal} • {w.level}</p>
                <div className="grid md:grid-cols-2 gap-3 text-xs">
                  {(w.days || []).map((d, idx) => (
                    <div key={idx} className="p-3 rounded-xl bg-white/60 dark:bg-slate-800/60">
                      <p className="font-bold text-indigo-600 dark:text-indigo-300">{d.dayName} — {d.focus}</p>
                      <ul className="mt-1.5 space-y-1">
                        {d.exercises.map((ex, i) => (
                          <li key={i} className="flex justify-between">
                            <span>{ex.name}</span>
                            <span className="text-slate-500">{ex.sets} × {ex.reps}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </GlassCard>
            ))
          )}
        </div>
      )}

      {section === 'diet' && (
        <div className="space-y-4">
          <h1 className="text-2xl font-extrabold">My Diet Plan</h1>
          {diets.length === 0 ? (
            <EmptyState title="No diet plan assigned yet" />
          ) : (
            diets.map((d) => (
              <GlassCard key={d._id} className="p-5 space-y-3">
                <div className="flex items-center gap-2">
                  <Utensils className="w-5 h-5 text-emerald-600" />
                  <h2 className="font-extrabold text-lg">{d.title}</h2>
                </div>
                <p className="text-xs text-slate-500">
                  {d.dietType} • {d.dailyCalories} kcal/day • P: {d.macros?.proteinG}g / C: {d.macros?.carbsG}g / F: {d.macros?.fatsG}g • Water: {d.waterLiters}L
                </p>
                <div className="space-y-2 text-xs">
                  {d.meals.map((meal, idx) => (
                    <div key={idx} className="p-3 rounded-xl bg-white/60 dark:bg-slate-800/60 flex justify-between">
                      <div>
                        <p className="font-bold">{meal.slot} ({meal.time})</p>
                        <p>{meal.items}</p>
                      </div>
                      <span className="font-semibold text-slate-500">{meal.calories} kcal</span>
                    </div>
                  ))}
                </div>
              </GlassCard>
            ))
          )}
        </div>
      )}

      {section === 'progress' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h1 className="text-2xl font-extrabold">My Progress & Measurements</h1>
            <form onSubmit={handleLogWeight} className="flex gap-2">
              <input
                type="number"
                step="0.1"
                required
                placeholder="Today's weight (kg)"
                className="input-field w-44"
                value={weightKg}
                onChange={(e) => setWeightKg(e.target.value)}
              />
              <button type="submit" className="btn-primary text-xs">
                Log Weight
              </button>
            </form>
          </div>
          {progressLogs.length === 0 ? (
            <EmptyState title="No progress logs yet" />
          ) : (
            <GlassCard className="p-5">
              <SimpleLineChart
                data={progressLogs.map((l) => ({ label: formatISTDate(l.date), weightKg: l.weightKg }))}
                valueKey="weightKg"
                labelKey="label"
              />
            </GlassCard>
          )}
        </div>
      )}

      {section === 'profile' && (
        <GlassCard className="p-5 max-w-xl">
          <h1 className="text-xl font-extrabold mb-4">My Profile & Notification Opt-Outs</h1>
          <form onSubmit={handleSaveProfile} className="space-y-3">
            <div>
              <label className="block text-xs font-semibold mb-1">Phone</label>
              <input type="text" className="input-field" value={profileForm.phone} onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })} />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Email</label>
              <input type="email" className="input-field" value={profileForm.email} onChange={(e) => setProfileForm({ ...profileForm, email: e.target.value })} />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Address</label>
              <input type="text" className="input-field" value={profileForm.address} onChange={(e) => setProfileForm({ ...profileForm, address: e.target.value })} />
            </div>
            <div className="p-3 rounded-xl bg-slate-100/70 dark:bg-slate-800/70 space-y-2 text-xs">
              <p className="font-bold uppercase text-slate-500">Communication Preferences</p>
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={profileForm.whatsappOptOut} onChange={(e) => setProfileForm({ ...profileForm, whatsappOptOut: e.target.checked })} />
                Opt out of WhatsApp reminders
              </label>
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={profileForm.smsOptOut} onChange={(e) => setProfileForm({ ...profileForm, smsOptOut: e.target.checked })} />
                Opt out of SMS reminders
              </label>
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={profileForm.emailOptOut} onChange={(e) => setProfileForm({ ...profileForm, emailOptOut: e.target.checked })} />
                Opt out of Email announcements
              </label>
            </div>
            {profileMsg && <p className="text-xs font-semibold text-emerald-600">{profileMsg}</p>}
            <button type="submit" className="btn-primary">Save Preferences</button>
          </form>
        </GlassCard>
      )}

      {rzpCheckout && (
        <RazorpayCheckoutModal
          open={Boolean(rzpCheckout)}
          onClose={() => setRzpCheckout(null)}
          amountInr={rzpCheckout.amountInr}
          memberId={m._id}
          renewPlanId={rzpCheckout.renewPlanId}
          description={rzpCheckout.description}
          onSuccess={() => {
            setRzpCheckout(null);
            loadAll();
          }}
        />
      )}
    </div>
  );
}
