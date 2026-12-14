import React, { useEffect, useState } from 'react';
import { Check, Edit3, Plus, Power } from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { formatINR, hasRole } from '../utils/format';
import { ConfirmModal, EmptyState, ErrorState, GlassCard, LoadingState, Modal, StatusBadge } from '../components/UI';

const emptyForm = {
  name: '',
  description: '',
  price: 1500,
  durationDays: 30,
  joiningFee: 500,
  discount: 0,
  discountType: 'flat',
  featuresText: 'Full Gym Access\nLocker Facility\nGeneral Floor Trainer',
};

export default function PlansPage() {
  const { user } = useAuth();
  const canEdit = hasRole(user, 'owner', 'manager');

  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const [toggleTarget, setToggleTarget] = useState(null);

  const loadPlans = async () => {
    setLoading(true);
    setError('');
    try {
      const data = await api.get('/plans');
      setPlans(data.plans || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPlans();
  }, []);

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm);
    setFormError('');
    setModalOpen(true);
  };

  const openEdit = (p) => {
    setEditing(p);
    setForm({
      name: p.name,
      description: p.description || '',
      price: p.price,
      durationDays: p.durationDays,
      joiningFee: p.joiningFee || 0,
      discount: p.discount || 0,
      discountType: p.discountType || 'flat',
      featuresText: (p.features || []).join('\n'),
    });
    setFormError('');
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setFormError('');
    try {
      const payload = {
        name: form.name,
        description: form.description,
        price: Number(form.price),
        durationDays: Number(form.durationDays),
        joiningFee: Number(form.joiningFee) || 0,
        discount: Number(form.discount) || 0,
        discountType: form.discountType,
        features: form.featuresText
          .split('\n')
          .map((s) => s.trim())
          .filter(Boolean),
      };
      if (editing) {
        await api.put(`/plans/${editing._id}`, payload);
      } else {
        await api.post('/plans', payload);
      }
      setModalOpen(false);
      await loadPlans();
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const confirmToggle = async () => {
    if (!toggleTarget) return;
    await api.patch(`/plans/${toggleTarget._id}/toggle`);
    setToggleTarget(null);
    await loadPlans();
  };

  if (loading) return <LoadingState label="Loading membership plans..." />;
  if (error) return <ErrorState message={error} onRetry={loadPlans} />;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold">Membership Plans</h1>
          <p className="text-xs text-slate-600 dark:text-slate-300">
            Configure INR pricing, duration, joining fees, and flat or percentage discounts.
          </p>
        </div>
        {canEdit && (
          <button onClick={openCreate} className="btn-primary">
            <Plus className="w-4 h-4" /> New Plan
          </button>
        )}
      </div>

      {plans.length === 0 ? (
        <EmptyState
          title="No membership plans yet"
          description="Create your first membership plan to start enrolling members."
          action={
            canEdit && (
              <button onClick={openCreate} className="btn-primary">
                <Plus className="w-4 h-4" /> Add Plan
              </button>
            )
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5">
          {plans.map((p) => (
            <GlassCard key={p._id} hover className="p-5 flex flex-col justify-between">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">{p.name}</h3>
                    <p className="text-xs text-slate-500">{p.durationDays} Days</p>
                  </div>
                  <StatusBadge status={p.isActive ? 'active' : 'inactive'} />
                </div>

                <div className="mt-4">
                  <span className="text-3xl font-extrabold bg-gradient-to-r from-blue-600 to-violet-600 bg-clip-text text-transparent">
                    {formatINR(p.price)}
                  </span>
                  <div className="mt-1 flex flex-wrap gap-2 text-xs text-slate-600 dark:text-slate-300">
                    <span>Joining Fee: {formatINR(p.joiningFee)}</span>
                    {p.discount > 0 && (
                      <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                        • Discount: {p.discountType === 'percent' ? `${p.discount}%` : formatINR(p.discount)}
                      </span>
                    )}
                  </div>
                </div>

                {p.description && <p className="mt-3 text-xs text-slate-600 dark:text-slate-300">{p.description}</p>}

                <ul className="mt-4 space-y-1.5">
                  {(p.features || []).map((f, idx) => (
                    <li key={idx} className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-200">
                      <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {canEdit && (
                <div className="mt-5 pt-3 border-t border-slate-200/60 dark:border-slate-700/60 flex gap-2">
                  <button onClick={() => openEdit(p)} className="btn-secondary flex-1 py-1.5 text-xs">
                    <Edit3 className="w-3.5 h-3.5" /> Edit
                  </button>
                  <button
                    onClick={() => setToggleTarget(p)}
                    className="btn-secondary py-1.5 px-3 text-xs"
                    title={p.isActive ? 'Deactivate' : 'Activate'}
                  >
                    <Power className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </GlassCard>
          ))}
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Plan' : 'Create Plan'}>
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold mb-1">Plan Name</label>
              <input
                type="text"
                required
                className="input-field"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Price (INR)</label>
              <input
                type="number"
                required
                min={0}
                className="input-field"
                value={form.price}
                onChange={(e) => setForm({ ...form, price: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Duration (Days)</label>
              <input
                type="number"
                required
                min={1}
                className="input-field"
                value={form.durationDays}
                onChange={(e) => setForm({ ...form, durationDays: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Joining Fee (INR)</label>
              <input
                type="number"
                min={0}
                className="input-field"
                value={form.joiningFee}
                onChange={(e) => setForm({ ...form, joiningFee: e.target.value })}
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-semibold mb-1">Discount</label>
                <input
                  type="number"
                  min={0}
                  className="input-field"
                  value={form.discount}
                  onChange={(e) => setForm({ ...form, discount: e.target.value })}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Type</label>
                <select
                  className="input-field"
                  value={form.discountType}
                  onChange={(e) => setForm({ ...form, discountType: e.target.value })}
                >
                  <option value="flat">Flat ₹</option>
                  <option value="percent">Percent %</option>
                </select>
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">Description</label>
            <input
              type="text"
              className="input-field"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">Features (one per line)</label>
            <textarea
              rows={3}
              className="input-field"
              value={form.featuresText}
              onChange={(e) => setForm({ ...form, featuresText: e.target.value })}
            />
          </div>

          {formError && <p className="text-xs text-rose-600">{formError}</p>}

          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="btn-primary">
              {saving ? 'Saving...' : editing ? 'Save Changes' : 'Create Plan'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmModal
        open={Boolean(toggleTarget)}
        onClose={() => setToggleTarget(null)}
        onConfirm={confirmToggle}
        title={toggleTarget?.isActive ? 'Deactivate Plan' : 'Activate Plan'}
        message={`Are you sure you want to ${toggleTarget?.isActive ? 'deactivate' : 'activate'} "${toggleTarget?.name}"?`}
        confirmLabel={toggleTarget?.isActive ? 'Deactivate' : 'Activate'}
        danger={Boolean(toggleTarget?.isActive)}
      />
    </div>
  );
}
