import React, { useEffect, useState } from 'react';
import { Plus, Trash2, UserPlus, Utensils } from 'lucide-react';
import { api } from '../api/client';
import { ConfirmModal, EmptyState, ErrorState, GlassCard, LoadingState, Modal } from '../components/UI';

export default function DietsPage() {
  const [tab, setTab] = useState('plans'); // plans | templates
  const [diets, setDiets] = useState([]);
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    title: '',
    goal: 'Fat Loss',
    dietType: 'Veg',
    isTemplate: true,
    memberId: '',
    dailyCalories: 1800,
    proteinG: 130,
    carbsG: 180,
    fatsG: 55,
    waterLiters: 3.5,
    meals: [
      { slot: 'Breakfast', time: '08:00 AM', items: 'Oats + Paneer Bhurji + Green Tea', calories: 420, proteinG: 28 },
      { slot: 'Lunch', time: '01:30 PM', items: '2 Multigrain Roti + Dal + Sabzi + Salad', calories: 580, proteinG: 24 },
      { slot: 'Dinner', time: '08:00 PM', items: 'Grilled Tofu / Paneer + Steamed Veggies', calories: 450, proteinG: 32 },
    ],
  });

  const [assignTarget, setAssignTarget] = useState(null);
  const [assignMemberId, setAssignMemberId] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const [dRes, mRes] = await Promise.all([api.get('/training/diets'), api.get('/members?limit=100')]);
      setDiets(dRes.diets || []);
      setMembers(mRes.members || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    await api.post('/training/diets', {
      title: form.title,
      goal: form.goal,
      dietType: form.dietType,
      isTemplate: form.isTemplate,
      memberId: form.memberId,
      dailyCalories: Number(form.dailyCalories),
      macros: { proteinG: Number(form.proteinG), carbsG: Number(form.carbsG), fatsG: Number(form.fatsG) },
      waterLiters: Number(form.waterLiters),
      meals: form.meals,
    });
    setOpen(false);
    await load();
  };

  const handleAssign = async (e) => {
    e.preventDefault();
    await api.post(`/training/diets/${assignTarget._id}/assign`, { memberId: assignMemberId });
    setAssignTarget(null);
    await load();
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    await api.del(`/training/diets/${deleteTarget._id}`);
    setDeleteTarget(null);
    await load();
  };

  if (loading) return <LoadingState label="Loading diet plans..." />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  const list = diets.filter((d) => (tab === 'templates' ? d.isTemplate : !d.isTemplate));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold">Diet Plans & Nutrition Templates</h1>
          <p className="text-xs text-slate-600 dark:text-slate-300">
            Create Indian Veg / Non-Veg / Keto nutrition templates and assign customized meal plans to members.
          </p>
        </div>
        <button
          onClick={() => {
            setForm((prev) => ({ ...prev, isTemplate: tab === 'templates', memberId: members[0]?._id || '' }));
            setOpen(true);
          }}
          className="btn-primary"
        >
          <Plus className="w-4 h-4" /> New Diet Plan
        </button>
      </div>

      <div className="flex gap-2">
        <button onClick={() => setTab('plans')} className={tab === 'plans' ? 'btn-primary' : 'btn-secondary'}>
          Assigned Diets ({diets.filter((d) => !d.isTemplate).length})
        </button>
        <button onClick={() => setTab('templates')} className={tab === 'templates' ? 'btn-primary' : 'btn-secondary'}>
          Diet Templates ({diets.filter((d) => d.isTemplate).length})
        </button>
      </div>

      {list.length === 0 ? (
        <EmptyState title={tab === 'templates' ? 'No diet templates yet' : 'No assigned diet plans yet'} />
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          {list.map((d) => (
            <GlassCard key={d._id} hover className="p-5 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <Utensils className="w-4 h-4 text-emerald-600" />
                    <h3 className="font-extrabold text-base">{d.title}</h3>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {d.dietType} • {d.goal} • {d.dailyCalories} kcal/day • Water {d.waterLiters}L
                  </p>
                  {d.memberId && (
                    <p className="text-xs font-semibold text-indigo-600 dark:text-indigo-300 mt-0.5">
                      Member: {d.memberId.name} ({d.memberId.memberCode})
                    </p>
                  )}
                </div>
                <div className="flex gap-1">
                  {d.isTemplate && (
                    <button
                      onClick={() => {
                        setAssignTarget(d);
                        setAssignMemberId(members[0]?._id || '');
                      }}
                      className="btn-primary py-1 px-2.5 text-xs"
                    >
                      <UserPlus className="w-3.5 h-3.5" /> Assign
                    </button>
                  )}
                  <button onClick={() => setDeleteTarget(d)} className="p-1.5 text-rose-500">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="flex gap-3 text-xs font-semibold">
                <span className="px-2 py-0.5 rounded bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300">
                  P: {d.macros?.proteinG || 0}g
                </span>
                <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300">
                  C: {d.macros?.carbsG || 0}g
                </span>
                <span className="px-2 py-0.5 rounded bg-violet-100 text-violet-700 dark:bg-violet-900/40 dark:text-violet-300">
                  F: {d.macros?.fatsG || 0}g
                </span>
              </div>

              <div className="space-y-1.5 text-xs">
                {(d.meals || []).map((m, idx) => (
                  <div key={idx} className="p-2.5 rounded-xl bg-white/60 dark:bg-slate-800/60 flex justify-between gap-2">
                    <div>
                      <p className="font-bold">
                        {m.slot} <span className="font-normal text-slate-500">({m.time})</span>
                      </p>
                      <p className="text-slate-600 dark:text-slate-300">{m.items}</p>
                    </div>
                    <span className="text-slate-500 shrink-0">{m.calories} kcal</span>
                  </div>
                ))}
              </div>
            </GlassCard>
          ))}
        </div>
      )}

      <Modal open={open} onClose={() => setOpen(false)} title="Create Diet Plan" maxWidth="max-w-2xl">
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid sm:grid-cols-3 gap-3">
            <input type="text" required placeholder="Plan Title *" className="input-field sm:col-span-2" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
            <select className="input-field" value={form.dietType} onChange={(e) => setForm({ ...form, dietType: e.target.value })}>
              {['Veg', 'Non-Veg', 'Eggetarian', 'Vegan', 'Keto'].map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
            <input type="text" placeholder="Goal" className="input-field" value={form.goal} onChange={(e) => setForm({ ...form, goal: e.target.value })} />
            <input type="number" placeholder="Daily Calories" className="input-field" value={form.dailyCalories} onChange={(e) => setForm({ ...form, dailyCalories: e.target.value })} />
            <input type="number" step="0.5" placeholder="Water (Liters)" className="input-field" value={form.waterLiters} onChange={(e) => setForm({ ...form, waterLiters: e.target.value })} />
          </div>

          <div className="grid grid-cols-3 gap-2">
            <input type="number" placeholder="Protein (g)" className="input-field text-xs" value={form.proteinG} onChange={(e) => setForm({ ...form, proteinG: e.target.value })} />
            <input type="number" placeholder="Carbs (g)" className="input-field text-xs" value={form.carbsG} onChange={(e) => setForm({ ...form, carbsG: e.target.value })} />
            <input type="number" placeholder="Fats (g)" className="input-field text-xs" value={form.fatsG} onChange={(e) => setForm({ ...form, fatsG: e.target.value })} />
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs">
            <label className="flex items-center gap-2 font-medium">
              <input type="checkbox" checked={form.isTemplate} onChange={(e) => setForm({ ...form, isTemplate: e.target.checked })} />
              Save as reusable template
            </label>
            {!form.isTemplate && (
              <select className="input-field w-64" value={form.memberId} onChange={(e) => setForm({ ...form, memberId: e.target.value })}>
                <option value="">Select Member</option>
                {members.map((m) => (
                  <option key={m._id} value={m._id}>{m.memberCode} — {m.name}</option>
                ))}
              </select>
            )}
          </div>

          <div className="space-y-2">
            <p className="text-xs font-bold uppercase text-slate-500">Meals</p>
            {form.meals.map((meal, idx) => (
              <div key={idx} className="grid grid-cols-5 gap-2">
                <input
                  type="text"
                  placeholder="Slot"
                  className="input-field text-xs"
                  value={meal.slot}
                  onChange={(e) => {
                    const copy = [...form.meals];
                    copy[idx].slot = e.target.value;
                    setForm({ ...form, meals: copy });
                  }}
                />
                <input
                  type="text"
                  placeholder="Time"
                  className="input-field text-xs"
                  value={meal.time}
                  onChange={(e) => {
                    const copy = [...form.meals];
                    copy[idx].time = e.target.value;
                    setForm({ ...form, meals: copy });
                  }}
                />
                <input
                  type="text"
                  placeholder="Food Items"
                  className="input-field text-xs col-span-2"
                  value={meal.items}
                  onChange={(e) => {
                    const copy = [...form.meals];
                    copy[idx].items = e.target.value;
                    setForm({ ...form, meals: copy });
                  }}
                />
                <input
                  type="number"
                  placeholder="kcal"
                  className="input-field text-xs"
                  value={meal.calories}
                  onChange={(e) => {
                    const copy = [...form.meals];
                    copy[idx].calories = Number(e.target.value);
                    setForm({ ...form, meals: copy });
                  }}
                />
              </div>
            ))}
            <button
              type="button"
              onClick={() => setForm({ ...form, meals: [...form.meals, { slot: 'Snack', time: '05:00 PM', items: '', calories: 200, proteinG: 10 }] })}
              className="text-xs font-semibold text-indigo-600"
            >
              + Add Meal Slot
            </button>
          </div>

          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setOpen(false)} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn-primary">Save Diet Plan</button>
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(assignTarget)} onClose={() => setAssignTarget(null)} title={`Assign "${assignTarget?.title}"`} maxWidth="max-w-md">
        <form onSubmit={handleAssign} className="space-y-4">
          <select required className="input-field" value={assignMemberId} onChange={(e) => setAssignMemberId(e.target.value)}>
            <option value="">Select Member</option>
            {members.map((m) => (
              <option key={m._id} value={m._id}>{m.memberCode} — {m.name}</option>
            ))}
          </select>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setAssignTarget(null)} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn-primary">Assign Diet</button>
          </div>
        </form>
      </Modal>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete Diet Plan"
        message={`Delete "${deleteTarget?.title}"?`}
        confirmLabel="Delete"
      />
    </div>
  );
}
