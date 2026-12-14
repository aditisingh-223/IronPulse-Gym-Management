import React, { useEffect, useState } from 'react';
import { CalendarDays, Clock, Plus, UserCheck, UserMinus, Users } from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { formatISTDate, hasRole } from '../utils/format';
import { EmptyState, ErrorState, GlassCard, LoadingState, Modal, StatusBadge } from '../components/UI';

export default function ClassesPage() {
  const { user, memberProfile } = useAuth();
  const canCreate = hasRole(user, 'owner', 'manager', 'trainer');
  const canBookForOthers = hasRole(user, 'owner', 'manager', 'receptionist', 'trainer');

  const [classes, setClasses] = useState([]);
  const [trainers, setTrainers] = useState([]);
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState({
    title: '',
    category: 'HIIT',
    trainerId: '',
    startTime: '',
    durationMinutes: 60,
    room: 'Main Studio',
    capacity: 15,
    description: '',
  });

  const [bookTarget, setBookTarget] = useState(null);
  const [bookMemberId, setBookMemberId] = useState('');
  const [feedbackMsg, setFeedbackMsg] = useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const cRes = await api.get('/classes');
      setClasses(cRes.classes || []);
      if (canBookForOthers) {
        const [tRes, mRes] = await Promise.all([api.get('/staff/trainers'), api.get('/members?limit=100')]);
        setTrainers(tRes.trainers || []);
        setMembers(mRes.members || []);
      }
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
    await api.post('/classes', form);
    setCreateOpen(false);
    await load();
  };

  const handleBook = async (classId, memberId) => {
    setFeedbackMsg('');
    try {
      const res = await api.post(`/classes/${classId}/book`, memberId ? { memberId } : {});
      setFeedbackMsg(
        res.outcome === 'waitlisted'
          ? 'Class is full — added to the Waiting List!'
          : 'Booking confirmed!'
      );
      setBookTarget(null);
      await load();
    } catch (err) {
      alert(err.message);
    }
  };

  const handleCancelBooking = async (classId, memberId) => {
    setFeedbackMsg('');
    try {
      const res = await api.post(`/classes/${classId}/cancel-booking`, memberId ? { memberId } : {});
      setFeedbackMsg(
        res.promotedMemberId
          ? 'Booking cancelled & first person on waitlist was automatically promoted!'
          : 'Booking cancelled.'
      );
      await load();
    } catch (err) {
      alert(err.message);
    }
  };

  if (loading) return <LoadingState label="Loading class timetable..." />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold">Group Classes & Waitlist</h1>
          <p className="text-xs text-slate-600 dark:text-slate-300">
            Live class timetable with capacity limits and automatic waiting list promotion.
          </p>
        </div>
        {canCreate && (
          <button
            onClick={() => {
              setForm((prev) => ({ ...prev, trainerId: trainers[0]?._id || user?._id || '' }));
              setCreateOpen(true);
            }}
            className="btn-primary"
          >
            <Plus className="w-4 h-4" /> Schedule Class
          </button>
        )}
      </div>

      {feedbackMsg && (
        <div className="p-3 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 border border-indigo-200 dark:border-indigo-800 text-xs font-semibold text-indigo-800 dark:text-indigo-200">
          {feedbackMsg}
        </div>
      )}

      {classes.length === 0 ? (
        <EmptyState title="No classes scheduled" />
      ) : (
        <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
          {classes.map((c) => {
            const myId = memberProfile?._id;
            const isBooked =
              myId && (c.bookings || []).some((b) => String(b.memberId?._id || b.memberId) === String(myId) && b.status === 'confirmed');
            const isWaitlisted =
              myId && (c.waitlist || []).some((w) => String(w.memberId?._id || w.memberId) === String(myId));

            return (
              <GlassCard key={c._id} hover className="p-5 flex flex-col justify-between space-y-3">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-300">
                        {c.category}
                      </span>
                      <h3 className="font-extrabold text-base mt-1.5">{c.title}</h3>
                    </div>
                    {c.isCancelled ? (
                      <StatusBadge status="cancelled" />
                    ) : c.spotsLeft === 0 ? (
                      <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-300">
                        Full (Waitlist: {c.waitlistCount})
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-300">
                        {c.spotsLeft} spots left
                      </span>
                    )}
                  </div>

                  <div className="mt-3 space-y-1 text-xs text-slate-600 dark:text-slate-300">
                    <p className="flex items-center gap-1.5">
                      <CalendarDays className="w-3.5 h-3.5 text-indigo-500" />
                      {formatISTDate(c.startTime, true)}
                    </p>
                    <p className="flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-indigo-500" />
                      {c.durationMinutes} mins • {c.room} • Coach {c.trainerId?.name}
                    </p>
                    <p className="flex items-center gap-1.5">
                      <Users className="w-3.5 h-3.5 text-indigo-500" />
                      Capacity: {c.confirmedCount}/{c.capacity} • Waitlist: {c.waitlistCount}
                    </p>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-200/60 dark:border-slate-700/60 flex flex-wrap gap-2">
                  {user?.role === 'member' ? (
                    isBooked || isWaitlisted ? (
                      <button
                        onClick={() => handleCancelBooking(c._id)}
                        className="btn-secondary flex-1 py-1.5 text-xs text-rose-600"
                      >
                        <UserMinus className="w-3.5 h-3.5" /> {isWaitlisted ? 'Leave Waitlist' : 'Cancel Booking'}
                      </button>
                    ) : (
                      <button
                        disabled={c.isCancelled}
                        onClick={() => handleBook(c._id)}
                        className="btn-primary flex-1 py-1.5 text-xs"
                      >
                        <UserCheck className="w-3.5 h-3.5" /> {c.spotsLeft === 0 ? 'Join Waitlist' : 'Book Spot'}
                      </button>
                    )
                  ) : (
                    <>
                      <button
                        disabled={c.isCancelled}
                        onClick={() => {
                          setBookTarget(c);
                          setBookMemberId(members[0]?._id || '');
                        }}
                        className="btn-primary flex-1 py-1.5 text-xs"
                      >
                        Book / Manage
                      </button>
                      {canCreate && (
                        <button
                          onClick={async () => {
                            await api.patch(`/classes/${c._id}/cancel`);
                            await load();
                          }}
                          className="btn-secondary py-1.5 px-3 text-xs"
                        >
                          {c.isCancelled ? 'Restore' : 'Cancel'}
                        </button>
                      )}
                    </>
                  )}
                </div>
              </GlassCard>
            );
          })}
        </div>
      )}

      {/* Create Class Modal */}
      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Schedule Group Class">
        <form onSubmit={handleCreate} className="space-y-3">
          <div className="grid sm:grid-cols-2 gap-3">
            <input type="text" required placeholder="Class Title *" className="input-field" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
            <select className="input-field" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
              {['Yoga', 'HIIT', 'Strength', 'CrossFit', 'Zumba', 'Spinning', 'Mobility', 'Boxing'].map((cat) => (
                <option key={cat} value={cat}>{cat}</option>
              ))}
            </select>
            <select className="input-field" value={form.trainerId} onChange={(e) => setForm({ ...form, trainerId: e.target.value })}>
              {trainers.map((t) => (
                <option key={t._id} value={t._id}>{t.name}</option>
              ))}
            </select>
            <input type="datetime-local" required className="input-field" value={form.startTime} onChange={(e) => setForm({ ...form, startTime: e.target.value })} />
            <input type="number" min={15} placeholder="Duration (mins)" className="input-field" value={form.durationMinutes} onChange={(e) => setForm({ ...form, durationMinutes: e.target.value })} />
            <input type="number" min={1} placeholder="Capacity" className="input-field" value={form.capacity} onChange={(e) => setForm({ ...form, capacity: e.target.value })} />
            <input type="text" placeholder="Room / Studio" className="input-field sm:col-span-2" value={form.room} onChange={(e) => setForm({ ...form, room: e.target.value })} />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setCreateOpen(false)} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn-primary">Create Class</button>
          </div>
        </form>
      </Modal>

      {/* Staff Booking & Roster Modal */}
      <Modal open={Boolean(bookTarget)} onClose={() => setBookTarget(null)} title={`Roster — ${bookTarget?.title}`} maxWidth="max-w-lg">
        {bookTarget && (
          <div className="space-y-4 text-xs">
            <div className="flex gap-2">
              <select className="input-field flex-1" value={bookMemberId} onChange={(e) => setBookMemberId(e.target.value)}>
                {members.map((m) => (
                  <option key={m._id} value={m._id}>{m.memberCode} — {m.name}</option>
                ))}
              </select>
              <button onClick={() => handleBook(bookTarget._id, bookMemberId)} className="btn-primary">
                {bookTarget.spotsLeft === 0 ? 'Add to Waitlist' : 'Book Member'}
              </button>
            </div>

            <div>
              <p className="font-bold uppercase text-slate-500 mb-1">Confirmed Bookings</p>
              {(bookTarget.bookings || []).filter((b) => b.status === 'confirmed').length === 0 ? (
                <p className="text-slate-500">No bookings yet.</p>
              ) : (
                <div className="space-y-1">
                  {bookTarget.bookings
                    .filter((b) => b.status === 'confirmed')
                    .map((b, idx) => (
                      <div key={idx} className="flex justify-between items-center p-2 rounded-lg bg-white/60 dark:bg-slate-800/60">
                        <span>{b.memberId?.name} ({b.memberId?.memberCode})</span>
                        <button onClick={() => handleCancelBooking(bookTarget._id, b.memberId?._id)} className="text-rose-600 font-semibold">
                          Cancel
                        </button>
                      </div>
                    ))}
                </div>
              )}
            </div>

            {(bookTarget.waitlist || []).length > 0 && (
              <div>
                <p className="font-bold uppercase text-amber-600 mb-1">Waiting List</p>
                <div className="space-y-1">
                  {bookTarget.waitlist.map((w, idx) => (
                    <div key={idx} className="flex justify-between items-center p-2 rounded-lg bg-amber-50/70 dark:bg-amber-950/40">
                      <span>#{idx + 1} {w.memberId?.name} ({w.memberId?.memberCode})</span>
                      <button onClick={() => handleCancelBooking(bookTarget._id, w.memberId?._id)} className="text-rose-600">
                        Remove
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
