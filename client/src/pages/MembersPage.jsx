import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Ban,
  Edit3,
  Eye,
  Plus,
  RefreshCw,
  Search,
  Snowflake,
  Sun,
  UserCheck,
} from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { formatINR, formatISTDate, hasRole } from '../utils/format';
import {
  ConfirmModal,
  EmptyState,
  ErrorState,
  GlassCard,
  LoadingState,
  Modal,
  Pagination,
  StatusBadge,
} from '../components/UI';

const initialMemberForm = {
  name: '',
  phone: '',
  email: '',
  gender: 'Male',
  address: '',
  planId: '',
  assignedTrainer: '',
  includeJoiningFee: true,
  customDiscount: 0,
  amountPaid: 0,
  paymentMethod: 'cash',
  createPortalLogin: false,
  portalPassword: 'Member@123',
  bloodGroup: '',
  medicalConditions: '',
  allergies: '',
  fitnessGoal: '',
  emergencyContactName: '',
  emergencyContactPhone: '',
};

export default function MembersPage() {
  const { user } = useAuth();
  const canManage = hasRole(user, 'owner', 'manager', 'receptionist');
  const [searchParams] = useSearchParams();

  const [members, setMembers] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [plans, setPlans] = useState([]);
  const [trainers, setTrainers] = useState([]);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState(() => searchParams.get('filter') || '');
  const [planFilter, setPlanFilter] = useState('');
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Add/Edit Modal
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(initialMemberForm);
  const [photoFile, setPhotoFile] = useState(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  // Renew Modal
  const [renewTarget, setRenewTarget] = useState(null);
  const [renewForm, setRenewForm] = useState({ planId: '', amountPaid: 0, method: 'cash', customDiscount: 0 });

  // Freeze Modal
  const [freezeTarget, setFreezeTarget] = useState(null);
  const [freezeForm, setFreezeForm] = useState({ days: 7, reason: 'Travel / Medical', extendExpiry: true });

  // Deactivate/Activate Confirm
  const [statusTarget, setStatusTarget] = useState(null);

  const loadData = async (targetPage = page) => {
    setLoading(true);
    setError('');
    try {
      const qs = new URLSearchParams({
        page: String(targetPage),
        limit: '12',
        ...(search ? { search } : {}),
        ...(statusFilter ? { status: statusFilter } : {}),
        ...(planFilter ? { planId: planFilter } : {}),
      });
      const [mRes, pRes, tRes] = await Promise.all([
        api.get(`/members?${qs.toString()}`),
        api.get('/plans'),
        api.get('/staff/trainers'),
      ]);
      setMembers(mRes.members || []);
      setPagination(mRes.pagination || { page: 1, totalPages: 1, total: 0 });
      setPlans(pRes.plans || []);
      setTrainers(tRes.trainers || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData(page);
  }, [page, statusFilter, planFilter]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setPage(1);
    loadData(1);
  };

  const openCreate = () => {
    setEditing(null);
    const firstPlan = plans.find((p) => p.isActive);
    setForm({
      ...initialMemberForm,
      planId: firstPlan?._id || '',
      amountPaid: firstPlan ? firstPlan.price + (firstPlan.joiningFee || 0) : 0,
    });
    setPhotoFile(null);
    setFormError('');
    setFormOpen(true);
  };

  const openEdit = (m) => {
    setEditing(m);
    setForm({
      ...initialMemberForm,
      name: m.name || '',
      phone: m.phone || '',
      email: m.email || '',
      gender: m.gender || 'Male',
      address: m.address || '',
      assignedTrainer: m.assignedTrainer?._id || m.assignedTrainer || '',
      bloodGroup: m.healthNotes?.bloodGroup || '',
      medicalConditions: m.healthNotes?.medicalConditions || '',
      allergies: m.healthNotes?.allergies || '',
      fitnessGoal: m.healthNotes?.fitnessGoal || '',
      emergencyContactName: m.healthNotes?.emergencyContactName || '',
      emergencyContactPhone: m.healthNotes?.emergencyContactPhone || '',
    });
    setPhotoFile(null);
    setFormError('');
    setFormOpen(true);
  };

  const handlePlanChangeInForm = (planId) => {
    const p = plans.find((item) => item._id === planId);
    const fee = p
      ? Math.max(
          0,
          p.price +
            (form.includeJoiningFee ? p.joiningFee || 0 : 0) -
            (p.discountType === 'percent' ? Math.round((p.price * p.discount) / 100) : p.discount || 0)
        )
      : 0;
    setForm((prev) => ({ ...prev, planId, amountPaid: fee }));
  };

  const handleSaveMember = async (e) => {
    e.preventDefault();
    setSaving(true);
    setFormError('');
    try {
      const fd = new FormData();
      fd.append('name', form.name);
      fd.append('phone', form.phone);
      fd.append('email', form.email);
      fd.append('gender', form.gender);
      fd.append('address', form.address);
      if (form.assignedTrainer) fd.append('assignedTrainer', form.assignedTrainer);
      fd.append(
        'healthNotes',
        JSON.stringify({
          bloodGroup: form.bloodGroup,
          medicalConditions: form.medicalConditions,
          allergies: form.allergies,
          fitnessGoal: form.fitnessGoal,
          emergencyContactName: form.emergencyContactName,
          emergencyContactPhone: form.emergencyContactPhone,
        })
      );
      if (photoFile) fd.append('photo', photoFile);

      if (editing) {
        await api.put(`/members/${editing._id}`, fd);
      } else {
        if (form.planId) fd.append('planId', form.planId);
        fd.append('includeJoiningFee', String(form.includeJoiningFee));
        fd.append('customDiscount', String(form.customDiscount || 0));
        fd.append('amountPaid', String(form.amountPaid || 0));
        fd.append('paymentMethod', form.paymentMethod);
        fd.append('createPortalLogin', String(form.createPortalLogin));
        fd.append('portalPassword', form.portalPassword);
        await api.post('/members', fd);
      }
      setFormOpen(false);
      await loadData(page);
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const openRenew = (m) => {
    const p = plans.find((x) => x._id === (m.planId?._id || m.planId)) || plans[0];
    setRenewTarget(m);
    setRenewForm({
      planId: p?._id || '',
      amountPaid: p ? p.price : 0,
      method: 'cash',
      customDiscount: 0,
    });
  };

  const handleRenewSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.post(`/members/${renewTarget._id}/renew`, renewForm);
      setRenewTarget(null);
      await loadData(page);
    } catch (err) {
      alert(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleFreezeSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.post(`/members/${freezeTarget._id}/freeze`, freezeForm);
      setFreezeTarget(null);
      await loadData(page);
    } catch (err) {
      alert(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleUnfreeze = async (m) => {
    await api.post(`/members/${m._id}/unfreeze`);
    await loadData(page);
  };

  const handleStatusToggle = async () => {
    if (!statusTarget) return;
    const nextStatus = statusTarget.status === 'inactive' ? 'active' : 'inactive';
    await api.patch(`/members/${statusTarget._id}/status`, { status: nextStatus });
    setStatusTarget(null);
    await loadData(page);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold">Members Directory</h1>
          <p className="text-xs text-slate-600 dark:text-slate-300">
            Manage member profiles, photos, health notes, renewals, freezes and dues.
          </p>
        </div>
        {canManage && (
          <button onClick={openCreate} className="btn-primary">
            <Plus className="w-4 h-4" /> Add Member
          </button>
        )}
      </div>

      {/* Filters Bar */}
      <GlassCard className="p-4">
        <form onSubmit={handleSearchSubmit} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="lg:col-span-2 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name, phone, member ID..."
              className="input-field pl-9"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => {
              setPage(1);
              setStatusFilter(e.target.value);
            }}
            className="input-field"
          >
            <option value="">All Statuses</option>
            <option value="active">Active</option>
            <option value="expiring">Expiring in 7 Days</option>
            <option value="expired">Expired</option>
            <option value="frozen">Frozen</option>
            <option value="dues">With Pending Dues</option>
            <option value="inactive">Inactive</option>
          </select>
          <select
            value={planFilter}
            onChange={(e) => {
              setPage(1);
              setPlanFilter(e.target.value);
            }}
            className="input-field"
          >
            <option value="">All Plans</option>
            {plans.map((p) => (
              <option key={p._id} value={p._id}>
                {p.name}
              </option>
            ))}
          </select>
          <button type="submit" className="btn-primary">
            Search
          </button>
        </form>
      </GlassCard>

      {loading ? (
        <LoadingState label="Loading members..." />
      ) : error ? (
        <ErrorState message={error} onRetry={() => loadData(page)} />
      ) : members.length === 0 ? (
        <EmptyState
          title="No members matched"
          description="Try clearing search or filter criteria, or add a new member."
        />
      ) : (
        <GlassCard className="p-4 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs uppercase text-slate-500 border-b border-slate-200/70 dark:border-slate-700/70">
                  <th className="pb-3 pr-3">Member</th>
                  <th className="pb-3 pr-3">Plan</th>
                  <th className="pb-3 pr-3">Expiry (IST)</th>
                  <th className="pb-3 pr-3">Trainer</th>
                  <th className="pb-3 pr-3">Status</th>
                  <th className="pb-3 pr-3 text-right">Dues</th>
                  <th className="pb-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/60 dark:divide-slate-700/60">
                {members.map((m) => (
                  <tr key={m._id} className="hover:bg-white/40 dark:hover:bg-slate-800/40">
                    <td className="py-3 pr-3">
                      <div className="flex items-center gap-3">
                        {m.photo ? (
                          <img src={m.photo} alt={m.name} className="w-9 h-9 rounded-xl object-cover" />
                        ) : (
                          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-500 to-violet-600 text-white text-xs font-bold flex items-center justify-center">
                            {m.name?.charAt(0)}
                          </div>
                        )}
                        <div>
                          <Link
                            to={`/members/${m._id}`}
                            className="font-bold text-indigo-600 dark:text-indigo-400 hover:underline"
                          >
                            {m.name}
                          </Link>
                          <p className="text-xs text-slate-500">
                            {m.memberCode} • {m.phone}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 pr-3 text-xs">{m.planId?.name || 'No Plan'}</td>
                    <td className="py-3 pr-3 text-xs">
                      <p>{formatISTDate(m.expiryDate)}</p>
                      {m.daysRemaining !== null && (
                        <p className={m.daysRemaining < 0 ? 'text-rose-500 font-semibold' : 'text-slate-500'}>
                          {m.daysRemaining < 0 ? `${Math.abs(m.daysRemaining)}d overdue` : `${m.daysRemaining}d left`}
                        </p>
                      )}
                    </td>
                    <td className="py-3 pr-3 text-xs">{m.assignedTrainer?.name || 'Unassigned'}</td>
                    <td className="py-3 pr-3">
                      <StatusBadge status={m.effectiveStatus || m.status} />
                    </td>
                    <td className="py-3 pr-3 text-right font-semibold">
                      {m.currentCycleDue > 0 ? (
                        <span className="text-rose-600 dark:text-rose-400">{formatINR(m.currentCycleDue)}</span>
                      ) : (
                        <span className="text-emerald-600 dark:text-emerald-400">Clear</span>
                      )}
                    </td>
                    <td className="py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <Link
                          to={`/members/${m._id}`}
                          className="p-1.5 rounded-lg hover:bg-slate-200/70 dark:hover:bg-slate-700"
                          title="View Profile"
                        >
                          <Eye className="w-4 h-4" />
                        </Link>
                        {canManage && (
                          <>
                            <button
                              onClick={() => openEdit(m)}
                              className="p-1.5 rounded-lg hover:bg-slate-200/70 dark:hover:bg-slate-700"
                              title="Edit"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => openRenew(m)}
                              className="p-1.5 rounded-lg hover:bg-indigo-100 text-indigo-600 dark:hover:bg-indigo-900/40"
                              title="Renew"
                            >
                              <RefreshCw className="w-4 h-4" />
                            </button>
                            {m.status === 'frozen' ? (
                              <button
                                onClick={() => handleUnfreeze(m)}
                                className="p-1.5 rounded-lg hover:bg-amber-100 text-amber-600"
                                title="Unfreeze"
                              >
                                <Sun className="w-4 h-4" />
                              </button>
                            ) : (
                              m.status !== 'inactive' && (
                                <button
                                  onClick={() => {
                                    setFreezeTarget(m);
                                    setFreezeForm({ days: 7, reason: 'Travel / Medical', extendExpiry: true });
                                  }}
                                  className="p-1.5 rounded-lg hover:bg-sky-100 text-sky-600"
                                  title="Freeze Membership"
                                >
                                  <Snowflake className="w-4 h-4" />
                                </button>
                              )
                            )}
                            <button
                              onClick={() => setStatusTarget(m)}
                              className="p-1.5 rounded-lg hover:bg-rose-100 text-rose-600"
                              title={m.status === 'inactive' ? 'Reactivate' : 'Deactivate'}
                            >
                              {m.status === 'inactive' ? <UserCheck className="w-4 h-4" /> : <Ban className="w-4 h-4" />}
                            </button>
                          </>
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
            onPageChange={(p) => setPage(p)}
          />
        </GlassCard>
      )}

      {/* Add/Edit Member Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? `Edit ${editing.name}` : 'Add New Member'}
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSaveMember} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">Full Name *</label>
              <input
                type="text"
                required
                className="input-field"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Phone *</label>
              <input
                type="text"
                required
                className="input-field"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Email</label>
              <input
                type="email"
                className="input-field"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Gender</label>
              <select
                className="input-field"
                value={form.gender}
                onChange={(e) => setForm({ ...form, gender: e.target.value })}
              >
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Other">Other</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Assigned Trainer</label>
              <select
                className="input-field"
                value={form.assignedTrainer}
                onChange={(e) => setForm({ ...form, assignedTrainer: e.target.value })}
              >
                <option value="">No Trainer Assigned</option>
                {trainers.map((t) => (
                  <option key={t._id} value={t._id}>
                    {t.name} ({t.shift})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Member Photo</label>
              <input
                type="file"
                accept="image/*"
                className="input-field text-xs"
                onChange={(e) => setPhotoFile(e.target.files?.[0] || null)}
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">Address</label>
            <input
              type="text"
              className="input-field"
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
            />
          </div>

          {!editing && (
            <div className="p-3.5 rounded-xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200/70 dark:border-indigo-800/60 space-y-3">
              <p className="text-xs font-bold uppercase text-indigo-700 dark:text-indigo-300">
                Membership Plan & Initial Payment
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Plan</label>
                  <select
                    className="input-field"
                    value={form.planId}
                    onChange={(e) => handlePlanChangeInForm(e.target.value)}
                  >
                    <option value="">No Initial Plan</option>
                    {plans
                      .filter((p) => p.isActive)
                      .map((p) => (
                        <option key={p._id} value={p._id}>
                          {p.name} — {formatINR(p.price)} ({p.durationDays}d)
                        </option>
                      ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Amount Paid Now (INR)</label>
                  <input
                    type="number"
                    min={0}
                    className="input-field"
                    value={form.amountPaid}
                    onChange={(e) => setForm({ ...form, amountPaid: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Payment Method</label>
                  <select
                    className="input-field"
                    value={form.paymentMethod}
                    onChange={(e) => setForm({ ...form, paymentMethod: e.target.value })}
                  >
                    <option value="cash">Cash</option>
                    <option value="upi">UPI</option>
                    <option value="card">Card</option>
                  </select>
                </div>
                <div className="flex items-center gap-2 pt-5">
                  <input
                    id="joinFee"
                    type="checkbox"
                    checked={form.includeJoiningFee}
                    onChange={(e) => setForm({ ...form, includeJoiningFee: e.target.checked })}
                  />
                  <label htmlFor="joinFee" className="text-xs font-medium">
                    Include plan joining fee
                  </label>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <label className="flex items-center gap-2 text-xs font-medium">
                  <input
                    type="checkbox"
                    checked={form.createPortalLogin}
                    onChange={(e) => setForm({ ...form, createPortalLogin: e.target.checked })}
                  />
                  Create Member Portal Login (requires Email)
                </label>
                {form.createPortalLogin && (
                  <input
                    type="text"
                    placeholder="Portal Password"
                    className="input-field w-44 py-1 text-xs"
                    value={form.portalPassword}
                    onChange={(e) => setForm({ ...form, portalPassword: e.target.value })}
                  />
                )}
              </div>
            </div>
          )}

          <div className="p-3.5 rounded-xl bg-slate-100/70 dark:bg-slate-800/60 space-y-2">
            <p className="text-xs font-bold uppercase text-slate-500">Health & Emergency Notes</p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input
                type="text"
                placeholder="Blood Group (e.g. O+)"
                className="input-field"
                value={form.bloodGroup}
                onChange={(e) => setForm({ ...form, bloodGroup: e.target.value })}
              />
              <input
                type="text"
                placeholder="Fitness Goal"
                className="input-field"
                value={form.fitnessGoal}
                onChange={(e) => setForm({ ...form, fitnessGoal: e.target.value })}
              />
              <input
                type="text"
                placeholder="Allergies"
                className="input-field"
                value={form.allergies}
                onChange={(e) => setForm({ ...form, allergies: e.target.value })}
              />
              <input
                type="text"
                placeholder="Medical Conditions"
                className="input-field sm:col-span-3"
                value={form.medicalConditions}
                onChange={(e) => setForm({ ...form, medicalConditions: e.target.value })}
              />
              <input
                type="text"
                placeholder="Emergency Contact Name"
                className="input-field"
                value={form.emergencyContactName}
                onChange={(e) => setForm({ ...form, emergencyContactName: e.target.value })}
              />
              <input
                type="text"
                placeholder="Emergency Contact Phone"
                className="input-field sm:col-span-2"
                value={form.emergencyContactPhone}
                onChange={(e) => setForm({ ...form, emergencyContactPhone: e.target.value })}
              />
            </div>
          </div>

          {formError && <p className="text-xs text-rose-600">{formError}</p>}
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setFormOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="btn-primary">
              {saving ? 'Saving...' : editing ? 'Save Member' : 'Create Member'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Renew Modal */}
      <Modal
        open={Boolean(renewTarget)}
        onClose={() => setRenewTarget(null)}
        title={`Renew Membership — ${renewTarget?.name}`}
        maxWidth="max-w-md"
      >
        <form onSubmit={handleRenewSubmit} className="space-y-4">
          <div className="p-3 rounded-xl bg-indigo-50/80 dark:bg-indigo-950/40 text-xs text-indigo-800 dark:text-indigo-200">
            {renewTarget?.daysRemaining !== null && renewTarget?.daysRemaining >= 0
              ? `Active plan expires on ${formatISTDate(renewTarget.expiryDate)}. Renewing now extends from the expiry date.`
              : `Plan is expired or inactive. Renewing starts fresh from today (IST).`}
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Select Plan</label>
            <select
              required
              className="input-field"
              value={renewForm.planId}
              onChange={(e) => {
                const p = plans.find((x) => x._id === e.target.value);
                setRenewForm({ ...renewForm, planId: e.target.value, amountPaid: p ? p.price : 0 });
              }}
            >
              {plans.map((p) => (
                <option key={p._id} value={p._id}>
                  {p.name} — {formatINR(p.price)} ({p.durationDays} days)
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
                value={renewForm.amountPaid}
                onChange={(e) => setRenewForm({ ...renewForm, amountPaid: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Method</label>
              <select
                className="input-field"
                value={renewForm.method}
                onChange={(e) => setRenewForm({ ...renewForm, method: e.target.value })}
              >
                <option value="cash">Cash</option>
                <option value="upi">UPI</option>
                <option value="card">Card</option>
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setRenewTarget(null)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="btn-primary">
              {saving ? 'Renewing...' : 'Confirm Renewal'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Freeze Modal */}
      <Modal
        open={Boolean(freezeTarget)}
        onClose={() => setFreezeTarget(null)}
        title={`Freeze Membership — ${freezeTarget?.name}`}
        maxWidth="max-w-md"
      >
        <form onSubmit={handleFreezeSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold mb-1">Freeze Duration (Days)</label>
            <input
              type="number"
              min={1}
              max={180}
              required
              className="input-field"
              value={freezeForm.days}
              onChange={(e) => setFreezeForm({ ...freezeForm, days: e.target.value })}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Reason</label>
            <input
              type="text"
              required
              className="input-field"
              value={freezeForm.reason}
              onChange={(e) => setFreezeForm({ ...freezeForm, reason: e.target.value })}
            />
          </div>
          <label className="flex items-center gap-2 text-xs font-medium">
            <input
              type="checkbox"
              checked={freezeForm.extendExpiry}
              onChange={(e) => setFreezeForm({ ...freezeForm, extendExpiry: e.target.checked })}
            />
            Extend expiry date by freeze days
          </label>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setFreezeTarget(null)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="btn-primary">
              {saving ? 'Freezing...' : 'Freeze Membership'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Deactivate/Reactivate Confirm */}
      <ConfirmModal
        open={Boolean(statusTarget)}
        onClose={() => setStatusTarget(null)}
        onConfirm={handleStatusToggle}
        title={statusTarget?.status === 'inactive' ? 'Reactivate Member' : 'Deactivate Member'}
        message={`Are you sure you want to ${
          statusTarget?.status === 'inactive' ? 'reactivate' : 'deactivate'
        } ${statusTarget?.name} (${statusTarget?.memberCode})?`}
        confirmLabel={statusTarget?.status === 'inactive' ? 'Reactivate' : 'Deactivate'}
        danger={statusTarget?.status !== 'inactive'}
      />
    </div>
  );
}
