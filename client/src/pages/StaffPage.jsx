import React, { useEffect, useState } from 'react';
import { Banknote, Edit3, Eye, Plus, Users } from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { formatINR, formatISTDate, hasRole, ROLE_LABELS } from '../utils/format';
import { EmptyState, ErrorState, GlassCard, LoadingState, Modal, StatusBadge } from '../components/UI';

const emptyStaff = {
  name: '',
  email: '',
  phone: '',
  password: '',
  role: 'trainer',
  designation: '',
  shift: 'Morning',
  shiftStart: '06:00',
  shiftEnd: '14:00',
  salary: 25000,
  commissionRate: 10,
};

export default function StaffPage() {
  const { user } = useAuth();
  const canManage = hasRole(user, 'owner', 'manager');

  const [staff, setStaff] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyStaff);
  const [saving, setSaving] = useState(false);

  const [overview, setOverview] = useState(null);
  const [salaryForm, setSalaryForm] = useState({
    month: new Date().toISOString().slice(0, 7),
    baseSalary: 0,
    commissionAmount: 0,
    bonus: 0,
    deductions: 0,
    method: 'bank_transfer',
    notes: '',
  });

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/staff');
      setStaff(res.staff || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const openEdit = (s) => {
    setEditing(s);
    setForm({
      name: s.name,
      email: s.email,
      phone: s.phone || '',
      password: '',
      role: s.role,
      designation: s.designation || '',
      shift: s.shift || 'Full Day',
      shiftStart: s.shiftStart || '06:00',
      shiftEnd: s.shiftEnd || '21:00',
      salary: s.salary || 0,
      commissionRate: s.commissionRate || 0,
    });
    setFormOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        await api.put(`/staff/${editing._id}`, {
          ...form,
          ...(form.password ? { newPassword: form.password } : {}),
        });
      } else {
        await api.post('/staff', form);
      }
      setFormOpen(false);
      await load();
    } catch (err) {
      alert(err.message);
    } finally {
      setSaving(false);
    }
  };

  const openOverview = async (s) => {
    try {
      const res = await api.get(`/staff/${s._id}/overview`);
      setOverview(res);
      setSalaryForm({
        month: new Date().toISOString().slice(0, 7),
        baseSalary: res.staff.salary || 0,
        commissionAmount: res.currentMonthStats?.estimatedCommission || 0,
        bonus: 0,
        deductions: 0,
        method: 'bank_transfer',
        notes: '',
      });
    } catch (err) {
      alert(err.message);
    }
  };

  const handlePaySalary = async (e) => {
    e.preventDefault();
    if (!overview?.staff?._id) return;
    setSaving(true);
    try {
      await api.post(`/staff/${overview.staff._id}/salary`, salaryForm);
      await openOverview(overview.staff);
    } catch (err) {
      alert(err.message);
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <LoadingState label="Loading trainers & staff..." />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold">Trainers & Staff</h1>
          <p className="text-xs text-slate-600 dark:text-slate-300">
            Manage staff roles, shifts, assigned members, attendance, salaries & trainer commissions.
          </p>
        </div>
        {canManage && (
          <button
            onClick={() => {
              setEditing(null);
              setForm(emptyStaff);
              setFormOpen(true);
            }}
            className="btn-primary"
          >
            <Plus className="w-4 h-4" /> Add Staff / Trainer
          </button>
        )}
      </div>

      {staff.length === 0 ? (
        <EmptyState title="No staff accounts found" />
      ) : (
        <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
          {staff.map((s) => (
            <GlassCard key={s._id} hover className="p-5 flex flex-col justify-between">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-extrabold text-base">{s.name}</h3>
                    <p className="text-xs text-indigo-600 dark:text-indigo-300 font-semibold">
                      {ROLE_LABELS[s.role] || s.role} {s.designation ? `• ${s.designation}` : ''}
                    </p>
                  </div>
                  <StatusBadge status={s.isActive ? 'active' : 'inactive'} />
                </div>
                <div className="mt-3 space-y-1 text-xs text-slate-600 dark:text-slate-300">
                  <p>{s.email} • {s.phone || '—'}</p>
                  <p>
                    Shift: <strong>{s.shift}</strong> ({s.shiftStart} – {s.shiftEnd})
                  </p>
                  {s.role === 'trainer' && (
                    <p className="flex items-center gap-1">
                      <Users className="w-3.5 h-3.5 text-indigo-500" />
                      Assigned Members: <strong>{s.assignedMembersCount || 0}</strong>
                    </p>
                  )}
                  {s.salary !== undefined && (
                    <p>
                      Base Salary: <strong>{formatINR(s.salary)}</strong> • Comm: <strong>{s.commissionRate || 0}%</strong>
                    </p>
                  )}
                </div>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-200/60 dark:border-slate-700/60 flex gap-2">
                {(canManage || user?._id === s._id) && (
                  <button onClick={() => openOverview(s)} className="btn-secondary flex-1 py-1.5 text-xs">
                    <Eye className="w-3.5 h-3.5" /> Overview & Salary
                  </button>
                )}
                {canManage && (
                  <button onClick={() => openEdit(s)} className="btn-secondary py-1.5 px-3 text-xs">
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </GlassCard>
          ))}
        </div>
      )}

      {/* Add/Edit Staff */}
      <Modal open={formOpen} onClose={() => setFormOpen(false)} title={editing ? `Edit ${editing.name}` : 'Add Staff Account'}>
        <form onSubmit={handleSave} className="space-y-3">
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">Full Name *</label>
              <input type="text" required className="input-field" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Email *</label>
              <input
                type="email"
                required
                disabled={Boolean(editing)}
                className="input-field"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Phone</label>
              <input type="text" className="input-field" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">{editing ? 'New Password (optional)' : 'Password *'}</label>
              <input
                type="password"
                required={!editing}
                minLength={6}
                className="input-field"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Role *</label>
              <select className="input-field" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
                {user?.role === 'owner' && <option value="owner">Owner</option>}
                <option value="manager">Manager</option>
                <option value="receptionist">Receptionist</option>
                <option value="trainer">Trainer</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Designation</label>
              <input type="text" className="input-field" placeholder="e.g. Senior Strength Coach" value={form.designation} onChange={(e) => setForm({ ...form, designation: e.target.value })} />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Shift</label>
              <select className="input-field" value={form.shift} onChange={(e) => setForm({ ...form, shift: e.target.value })}>
                <option value="Morning">Morning</option>
                <option value="Evening">Evening</option>
                <option value="Full Day">Full Day</option>
                <option value="Custom">Custom</option>
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-semibold mb-1">Start</label>
                <input type="time" className="input-field" value={form.shiftStart} onChange={(e) => setForm({ ...form, shiftStart: e.target.value })} />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">End</label>
                <input type="time" className="input-field" value={form.shiftEnd} onChange={(e) => setForm({ ...form, shiftEnd: e.target.value })} />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Monthly Salary (INR)</label>
              <input type="number" min={0} className="input-field" value={form.salary} onChange={(e) => setForm({ ...form, salary: e.target.value })} />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Commission Rate (%)</label>
              <input type="number" min={0} max={100} className="input-field" value={form.commissionRate} onChange={(e) => setForm({ ...form, commissionRate: e.target.value })} />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setFormOpen(false)} className="btn-secondary">Cancel</button>
            <button type="submit" disabled={saving} className="btn-primary">{saving ? 'Saving...' : 'Save Staff'}</button>
          </div>
        </form>
      </Modal>

      {/* Staff Overview & Salary Payout Modal */}
      <Modal
        open={Boolean(overview)}
        onClose={() => setOverview(null)}
        title={`Staff Overview — ${overview?.staff?.name}`}
        maxWidth="max-w-2xl"
      >
        {overview && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-3 gap-3">
              <div className="p-3 rounded-xl bg-white/60 dark:bg-slate-800/60">
                <p className="text-slate-500">Assigned Revenue (Month)</p>
                <p className="text-base font-extrabold">{formatINR(overview.currentMonthStats?.assignedCollection)}</p>
              </div>
              <div className="p-3 rounded-xl bg-white/60 dark:bg-slate-800/60">
                <p className="text-slate-500">Est. Commission ({overview.staff.commissionRate}%)</p>
                <p className="text-base font-extrabold text-emerald-600">{formatINR(overview.currentMonthStats?.estimatedCommission)}</p>
              </div>
              <div className="p-3 rounded-xl bg-white/60 dark:bg-slate-800/60">
                <p className="text-slate-500">Attendance This Month</p>
                <p className="text-base font-extrabold">{overview.currentMonthStats?.attendanceDays} day(s)</p>
              </div>
            </div>

            {overview.assignedMembers?.length > 0 && (
              <div>
                <p className="font-bold uppercase text-slate-500 mb-1.5">Assigned Members ({overview.assignedMembers.length})</p>
                <div className="flex flex-wrap gap-1.5">
                  {overview.assignedMembers.map((m) => (
                    <span key={m._id} className="px-2.5 py-1 rounded-lg bg-indigo-50 dark:bg-indigo-950/50 font-medium">
                      {m.name} ({m.memberCode})
                    </span>
                  ))}
                </div>
              </div>
            )}

            {canManage && (
              <form onSubmit={handlePaySalary} className="p-3.5 rounded-xl bg-slate-100/80 dark:bg-slate-800/70 space-y-3">
                <p className="font-bold flex items-center gap-1.5"><Banknote className="w-4 h-4 text-emerald-600" /> Record Salary & Commission Payout</p>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  <div>
                    <label className="block mb-1">Month</label>
                    <input type="month" required className="input-field" value={salaryForm.month} onChange={(e) => setSalaryForm({ ...salaryForm, month: e.target.value })} />
                  </div>
                  <div>
                    <label className="block mb-1">Base Salary (₹)</label>
                    <input type="number" min={0} className="input-field" value={salaryForm.baseSalary} onChange={(e) => setSalaryForm({ ...salaryForm, baseSalary: e.target.value })} />
                  </div>
                  <div>
                    <label className="block mb-1">Commission (₹)</label>
                    <input type="number" min={0} className="input-field" value={salaryForm.commissionAmount} onChange={(e) => setSalaryForm({ ...salaryForm, commissionAmount: e.target.value })} />
                  </div>
                  <div>
                    <label className="block mb-1">Bonus (₹)</label>
                    <input type="number" min={0} className="input-field" value={salaryForm.bonus} onChange={(e) => setSalaryForm({ ...salaryForm, bonus: e.target.value })} />
                  </div>
                  <div>
                    <label className="block mb-1">Deductions (₹)</label>
                    <input type="number" min={0} className="input-field" value={salaryForm.deductions} onChange={(e) => setSalaryForm({ ...salaryForm, deductions: e.target.value })} />
                  </div>
                  <div>
                    <label className="block mb-1">Method</label>
                    <select className="input-field" value={salaryForm.method} onChange={(e) => setSalaryForm({ ...salaryForm, method: e.target.value })}>
                      <option value="bank_transfer">Bank Transfer</option>
                      <option value="upi">UPI</option>
                      <option value="cash">Cash</option>
                    </select>
                  </div>
                </div>
                <button type="submit" disabled={saving} className="btn-primary text-xs">
                  {saving ? 'Recording...' : 'Record Payout & Log Expense'}
                </button>
              </form>
            )}

            <div>
              <p className="font-bold uppercase text-slate-500 mb-1.5">Recent Payout History</p>
              {overview.salaryLogs?.length === 0 ? (
                <p className="text-slate-500">No payouts recorded yet.</p>
              ) : (
                <div className="space-y-1.5">
                  {overview.salaryLogs.map((l) => (
                    <div key={l._id} className="flex justify-between p-2 rounded-lg bg-white/60 dark:bg-slate-800/60">
                      <span>{l.month} ({formatISTDate(l.paidAt)})</span>
                      <span className="font-bold">{formatINR(l.netPaid)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
