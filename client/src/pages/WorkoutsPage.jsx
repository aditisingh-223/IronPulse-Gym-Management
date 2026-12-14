import React, { useEffect, useState } from 'react';
import { Dumbbell, Plus, Trash2, UserPlus } from 'lucide-react';
import { api } from '../api/client';
import { ConfirmModal, EmptyState, ErrorState, GlassCard, LoadingState, Modal } from '../components/UI';

export default function WorkoutsPage() {
  const [tab, setTab] = useState('plans'); // plans | templates | exercises
  const [workouts, setWorkouts] = useState([]);
  const [exercises, setExercises] = useState([]);
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Create Exercise
  const [exOpen, setExOpen] = useState(false);
  const [exForm, setExForm] = useState({ name: '', muscleGroup: 'Chest', equipment: 'Barbell', difficulty: 'Beginner', instructions: '' });

  // Create Workout Plan/Template
  const [wpOpen, setWpOpen] = useState(false);
  const [wpForm, setWpForm] = useState({
    title: '',
    goal: 'Muscle Gain',
    level: 'Intermediate',
    isTemplate: true,
    memberId: '',
    notes: '',
    days: [{ dayName: 'Day 1 - Push', focus: 'Chest, Shoulders & Triceps', exercises: [{ name: 'Bench Press', sets: 4, reps: '8-10', restSeconds: 90 }] }],
  });

  // Assign Template
  const [assignTarget, setAssignTarget] = useState(null);
  const [assignMemberId, setAssignMemberId] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const [wRes, eRes, mRes] = await Promise.all([
        api.get('/training/workouts'),
        api.get('/training/exercises'),
        api.get('/members?limit=100'),
      ]);
      setWorkouts(wRes.workouts || []);
      setExercises(eRes.exercises || []);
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

  const handleCreateExercise = async (e) => {
    e.preventDefault();
    await api.post('/training/exercises', exForm);
    setExOpen(false);
    setExForm({ name: '', muscleGroup: 'Chest', equipment: 'Barbell', difficulty: 'Beginner', instructions: '' });
    await load();
  };

  const handleCreateWorkout = async (e) => {
    e.preventDefault();
    await api.post('/training/workouts', wpForm);
    setWpOpen(false);
    await load();
  };

  const handleAssignTemplate = async (e) => {
    e.preventDefault();
    await api.post(`/training/workouts/${assignTarget._id}/assign`, { memberId: assignMemberId });
    setAssignTarget(null);
    await load();
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    if (deleteTarget.type === 'exercise') {
      await api.del(`/training/exercises/${deleteTarget.id}`);
    } else {
      await api.del(`/training/workouts/${deleteTarget.id}`);
    }
    setDeleteTarget(null);
    await load();
  };

  const addDay = () => {
    setWpForm((prev) => ({
      ...prev,
      days: [...prev.days, { dayName: `Day ${prev.days.length + 1}`, focus: '', exercises: [{ name: '', sets: 3, reps: '10-12', restSeconds: 60 }] }],
    }));
  };

  const addExToDay = (dayIdx) => {
    const copy = [...wpForm.days];
    copy[dayIdx].exercises.push({ name: '', sets: 3, reps: '10-12', restSeconds: 60 });
    setWpForm({ ...wpForm, days: copy });
  };

  if (loading) return <LoadingState label="Loading workouts & exercise library..." />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  const memberPlans = workouts.filter((w) => !w.isTemplate);
  const templates = workouts.filter((w) => w.isTemplate);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold">Workout Plans & Exercise Library</h1>
          <p className="text-xs text-slate-600 dark:text-slate-300">
            Build reusable templates, manage the exercise library, and assign tailored workouts to members.
          </p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => setExOpen(true)} className="btn-secondary">
            <Plus className="w-4 h-4" /> New Exercise
          </button>
          <button
            onClick={() => {
              setWpForm({
                title: '',
                goal: 'Strength & Hypertrophy',
                level: 'Intermediate',
                isTemplate: tab === 'templates',
                memberId: members[0]?._id || '',
                notes: '',
                days: [{ dayName: 'Day 1', focus: 'Full Body', exercises: [{ name: exercises[0]?.name || 'Squats', sets: 3, reps: '10-12', restSeconds: 60 }] }],
              });
              setWpOpen(true);
            }}
            className="btn-primary"
          >
            <Plus className="w-4 h-4" /> New Workout Plan
          </button>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <button onClick={() => setTab('plans')} className={tab === 'plans' ? 'btn-primary' : 'btn-secondary'}>
          Assigned Plans ({memberPlans.length})
        </button>
        <button onClick={() => setTab('templates')} className={tab === 'templates' ? 'btn-primary' : 'btn-secondary'}>
          Templates ({templates.length})
        </button>
        <button onClick={() => setTab('exercises')} className={tab === 'exercises' ? 'btn-primary' : 'btn-secondary'}>
          Exercise Library ({exercises.length})
        </button>
      </div>

      {tab === 'exercises' ? (
        exercises.length === 0 ? (
          <EmptyState title="Exercise library is empty" />
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {exercises.map((ex) => (
              <GlassCard key={ex._id} hover className="p-4 flex justify-between items-start gap-2">
                <div>
                  <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-700 dark:bg-indigo-900/50 dark:text-indigo-300">
                    {ex.muscleGroup} • {ex.difficulty}
                  </span>
                  <h3 className="font-bold text-base mt-2">{ex.name}</h3>
                  <p className="text-xs text-slate-500">Equipment: {ex.equipment}</p>
                  {ex.instructions && <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">{ex.instructions}</p>}
                </div>
                <button onClick={() => setDeleteTarget({ type: 'exercise', id: ex._id, name: ex.name })} className="text-rose-500 p-1">
                  <Trash2 className="w-4 h-4" />
                </button>
              </GlassCard>
            ))}
          </div>
        )
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          {(tab === 'templates' ? templates : memberPlans).length === 0 ? (
            <div className="md:col-span-2">
              <EmptyState title={tab === 'templates' ? 'No workout templates' : 'No member workout plans'} />
            </div>
          ) : (
            (tab === 'templates' ? templates : memberPlans).map((wp) => (
              <GlassCard key={wp._id} hover className="p-5 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <Dumbbell className="w-4 h-4 text-indigo-600" />
                      <h3 className="font-extrabold text-base">{wp.title}</h3>
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {wp.goal} • {wp.level}
                      {wp.memberId ? ` • Member: ${wp.memberId.name} (${wp.memberId.memberCode})` : ' • Reusable Template'}
                    </p>
                  </div>
                  <div className="flex gap-1">
                    {wp.isTemplate && (
                      <button
                        onClick={() => {
                          setAssignTarget(wp);
                          setAssignMemberId(members[0]?._id || '');
                        }}
                        className="btn-primary py-1 px-2.5 text-xs"
                      >
                        <UserPlus className="w-3.5 h-3.5" /> Assign
                      </button>
                    )}
                    <button onClick={() => setDeleteTarget({ type: 'workout', id: wp._id, name: wp.title })} className="p-1.5 text-rose-500">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
                <div className="space-y-2 text-xs">
                  {(wp.days || []).map((day, idx) => (
                    <div key={idx} className="p-2.5 rounded-xl bg-white/60 dark:bg-slate-800/60">
                      <p className="font-bold text-indigo-700 dark:text-indigo-300">
                        {day.dayName} {day.focus ? `— ${day.focus}` : ''}
                      </p>
                      <ul className="mt-1 space-y-0.5">
                        {(day.exercises || []).map((ex, eIdx) => (
                          <li key={eIdx} className="flex justify-between">
                            <span>{ex.name}</span>
                            <span className="text-slate-500">{ex.sets} × {ex.reps} ({ex.restSeconds}s rest)</span>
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

      {/* New Exercise Modal */}
      <Modal open={exOpen} onClose={() => setExOpen(false)} title="Add Exercise to Library" maxWidth="max-w-md">
        <form onSubmit={handleCreateExercise} className="space-y-3">
          <input type="text" required placeholder="Exercise Name *" className="input-field" value={exForm.name} onChange={(e) => setExForm({ ...exForm, name: e.target.value })} />
          <div className="grid grid-cols-2 gap-2">
            <select className="input-field" value={exForm.muscleGroup} onChange={(e) => setExForm({ ...exForm, muscleGroup: e.target.value })}>
              {['Chest', 'Back', 'Legs', 'Shoulders', 'Arms', 'Core', 'Cardio', 'Full Body'].map((g) => (
                <option key={g} value={g}>{g}</option>
              ))}
            </select>
            <select className="input-field" value={exForm.difficulty} onChange={(e) => setExForm({ ...exForm, difficulty: e.target.value })}>
              {['Beginner', 'Intermediate', 'Advanced'].map((d) => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>
          </div>
          <input type="text" placeholder="Equipment (e.g. Dumbbell, Cable)" className="input-field" value={exForm.equipment} onChange={(e) => setExForm({ ...exForm, equipment: e.target.value })} />
          <textarea rows={2} placeholder="Form cues / instructions" className="input-field" value={exForm.instructions} onChange={(e) => setExForm({ ...exForm, instructions: e.target.value })} />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setExOpen(false)} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn-primary">Save Exercise</button>
          </div>
        </form>
      </Modal>

      {/* New Workout Plan Modal */}
      <Modal open={wpOpen} onClose={() => setWpOpen(false)} title="Create Workout Plan" maxWidth="max-w-2xl">
        <form onSubmit={handleCreateWorkout} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-3">
            <input type="text" required placeholder="Plan Title *" className="input-field" value={wpForm.title} onChange={(e) => setWpForm({ ...wpForm, title: e.target.value })} />
            <input type="text" placeholder="Goal (e.g. Fat Loss, Hypertrophy)" className="input-field" value={wpForm.goal} onChange={(e) => setWpForm({ ...wpForm, goal: e.target.value })} />
          </div>
          <div className="flex flex-wrap items-center gap-4 text-xs">
            <label className="flex items-center gap-2 font-medium">
              <input type="checkbox" checked={wpForm.isTemplate} onChange={(e) => setWpForm({ ...wpForm, isTemplate: e.target.checked })} />
              Save as reusable template
            </label>
            {!wpForm.isTemplate && (
              <select className="input-field w-64" value={wpForm.memberId} onChange={(e) => setWpForm({ ...wpForm, memberId: e.target.value })}>
                <option value="">Select Member</option>
                {members.map((m) => (
                  <option key={m._id} value={m._id}>{m.memberCode} — {m.name}</option>
                ))}
              </select>
            )}
          </div>

          <div className="space-y-3">
            {wpForm.days.map((day, dIdx) => (
              <div key={dIdx} className="p-3 rounded-xl bg-slate-100/80 dark:bg-slate-800/70 space-y-2">
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    required
                    placeholder="Day Name"
                    className="input-field text-xs"
                    value={day.dayName}
                    onChange={(e) => {
                      const copy = [...wpForm.days];
                      copy[dIdx].dayName = e.target.value;
                      setWpForm({ ...wpForm, days: copy });
                    }}
                  />
                  <input
                    type="text"
                    placeholder="Focus (e.g. Chest & Triceps)"
                    className="input-field text-xs"
                    value={day.focus}
                    onChange={(e) => {
                      const copy = [...wpForm.days];
                      copy[dIdx].focus = e.target.value;
                      setWpForm({ ...wpForm, days: copy });
                    }}
                  />
                </div>
                {day.exercises.map((ex, eIdx) => (
                  <div key={eIdx} className="grid grid-cols-4 gap-2">
                    <input
                      type="text"
                      required
                      list="exercise-lib-list"
                      placeholder="Exercise"
                      className="input-field text-xs col-span-2"
                      value={ex.name}
                      onChange={(e) => {
                        const copy = [...wpForm.days];
                        copy[dIdx].exercises[eIdx].name = e.target.value;
                        setWpForm({ ...wpForm, days: copy });
                      }}
                    />
                    <input
                      type="number"
                      min={1}
                      placeholder="Sets"
                      className="input-field text-xs"
                      value={ex.sets}
                      onChange={(e) => {
                        const copy = [...wpForm.days];
                        copy[dIdx].exercises[eIdx].sets = Number(e.target.value);
                        setWpForm({ ...wpForm, days: copy });
                      }}
                    />
                    <input
                      type="text"
                      placeholder="Reps"
                      className="input-field text-xs"
                      value={ex.reps}
                      onChange={(e) => {
                        const copy = [...wpForm.days];
                        copy[dIdx].exercises[eIdx].reps = e.target.value;
                        setWpForm({ ...wpForm, days: copy });
                      }}
                    />
                  </div>
                ))}
                <button type="button" onClick={() => addExToDay(dIdx)} className="text-xs font-semibold text-indigo-600">
                  + Add Exercise
                </button>
              </div>
            ))}
            <datalist id="exercise-lib-list">
              {exercises.map((ex) => (
                <option key={ex._id} value={ex.name} />
              ))}
            </datalist>
            <button type="button" onClick={addDay} className="btn-secondary text-xs">
              + Add Workout Day
            </button>
          </div>

          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setWpOpen(false)} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn-primary">Save Workout Plan</button>
          </div>
        </form>
      </Modal>

      {/* Assign Template Modal */}
      <Modal open={Boolean(assignTarget)} onClose={() => setAssignTarget(null)} title={`Assign "${assignTarget?.title}"`} maxWidth="max-w-md">
        <form onSubmit={handleAssignTemplate} className="space-y-4">
          <select required className="input-field" value={assignMemberId} onChange={(e) => setAssignMemberId(e.target.value)}>
            <option value="">Select Member</option>
            {members.map((m) => (
              <option key={m._id} value={m._id}>{m.memberCode} — {m.name}</option>
            ))}
          </select>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setAssignTarget(null)} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn-primary">Assign to Member</button>
          </div>
        </form>
      </Modal>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Confirm Deletion"
        message={`Delete "${deleteTarget?.name}"?`}
        confirmLabel="Delete"
      />
    </div>
  );
}
