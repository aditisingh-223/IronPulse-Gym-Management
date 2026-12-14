import React, { useEffect, useState } from 'react';
import { MessageSquare, Plus, Star } from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { formatISTDate, hasRole } from '../utils/format';
import { EmptyState, ErrorState, GlassCard, LoadingState, Modal, StatusBadge } from '../components/UI';

export default function FeedbackPage() {
  const { user } = useAuth();
  const canRespond = hasRole(user, 'owner', 'manager', 'receptionist');

  const [items, setItems] = useState([]);
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [addOpen, setAddOpen] = useState(false);
  const [form, setForm] = useState({ memberId: '', category: 'Facility', rating: 5, subject: '', message: '' });

  const [respondTarget, setRespondTarget] = useState(null);
  const [respForm, setRespForm] = useState({ status: 'Resolved', response: '' });

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const fRes = await api.get('/feedback');
      setItems(fRes.items || []);
      if (canRespond) {
        const mRes = await api.get('/members?limit=100');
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
    await api.post('/feedback', form);
    setAddOpen(false);
    setForm({ memberId: '', category: 'Facility', rating: 5, subject: '', message: '' });
    await load();
  };

  const handleRespond = async (e) => {
    e.preventDefault();
    await api.patch(`/feedback/${respondTarget._id}/respond`, respForm);
    setRespondTarget(null);
    await load();
  };

  if (loading) return <LoadingState label="Loading feedback & complaints..." />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold">Feedback & Complaints</h1>
          <p className="text-xs text-slate-600 dark:text-slate-300">
            Track member ratings, facility suggestions, and complaint resolutions.
          </p>
        </div>
        <button
          onClick={() => {
            if (canRespond && members[0]?._id) setForm((prev) => ({ ...prev, memberId: members[0]._id }));
            setAddOpen(true);
          }}
          className="btn-primary"
        >
          <Plus className="w-4 h-4" /> Submit Feedback
        </button>
      </div>

      {items.length === 0 ? (
        <EmptyState title="No feedback submitted yet" />
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          {items.map((item) => (
            <GlassCard key={item._id} hover className="p-5 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-300">
                      {item.category}
                    </span>
                    <span className="flex items-center gap-0.5 text-amber-500 text-xs font-bold">
                      <Star className="w-3.5 h-3.5 fill-amber-400" /> {item.rating}/5
                    </span>
                  </div>
                  <h3 className="font-bold text-base mt-1.5">{item.subject}</h3>
                  <p className="text-xs text-slate-500">
                    {item.memberId?.name} ({item.memberId?.memberCode}) • {formatISTDate(item.createdAt, true)}
                  </p>
                </div>
                <StatusBadge status={item.status} />
              </div>

              <p className="text-sm text-slate-700 dark:text-slate-200">{item.message}</p>

              {item.response && (
                <div className="p-3 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-800/50 text-xs">
                  <p className="font-bold text-emerald-700 dark:text-emerald-300">
                    Response {item.respondedBy?.name ? `by ${item.respondedBy.name}` : ''}:
                  </p>
                  <p className="mt-0.5">{item.response}</p>
                </div>
              )}

              {canRespond && (
                <button
                  onClick={() => {
                    setRespondTarget(item);
                    setRespForm({ status: item.status === 'Open' ? 'Resolved' : item.status, response: item.response || '' });
                  }}
                  className="btn-secondary text-xs py-1.5"
                >
                  <MessageSquare className="w-3.5 h-3.5" /> Respond / Update Status
                </button>
              )}
            </GlassCard>
          ))}
        </div>
      )}

      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Submit Feedback / Complaint" maxWidth="max-w-md">
        <form onSubmit={handleCreate} className="space-y-3">
          {canRespond && (
            <select required className="input-field" value={form.memberId} onChange={(e) => setForm({ ...form, memberId: e.target.value })}>
              <option value="">Select Member</option>
              {members.map((m) => (
                <option key={m._id} value={m._id}>{m.memberCode} — {m.name}</option>
              ))}
            </select>
          )}
          <div className="grid grid-cols-2 gap-2">
            <select className="input-field" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
              {['Facility', 'Trainer', 'Equipment', 'Cleanliness', 'Billing', 'Classes', 'Suggestion', 'Other'].map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
            <select className="input-field" value={form.rating} onChange={(e) => setForm({ ...form, rating: Number(e.target.value) })}>
              {[5, 4, 3, 2, 1].map((r) => (
                <option key={r} value={r}>{r} Star{r > 1 ? 's' : ''}</option>
              ))}
            </select>
          </div>
          <input type="text" required placeholder="Subject *" className="input-field" value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} />
          <textarea rows={3} required placeholder="Your feedback or complaint..." className="input-field" value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setAddOpen(false)} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn-primary">Submit</button>
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(respondTarget)} onClose={() => setRespondTarget(null)} title="Respond to Feedback" maxWidth="max-w-md">
        <form onSubmit={handleRespond} className="space-y-3">
          <select className="input-field" value={respForm.status} onChange={(e) => setRespForm({ ...respForm, status: e.target.value })}>
            <option value="Open">Open</option>
            <option value="In Progress">In Progress</option>
            <option value="Resolved">Resolved</option>
          </select>
          <textarea rows={3} required placeholder="Resolution notes..." className="input-field" value={respForm.response} onChange={(e) => setRespForm({ ...respForm, response: e.target.value })} />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setRespondTarget(null)} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn-primary">Save Response</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
