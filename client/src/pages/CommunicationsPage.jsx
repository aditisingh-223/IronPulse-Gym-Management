import React, { useEffect, useState } from 'react';
import { Send } from 'lucide-react';
import { api } from '../api/client';
import { formatISTDate } from '../utils/format';
import { EmptyState, ErrorState, GlassCard, LoadingState, StatusBadge } from '../components/UI';

export default function CommunicationsPage() {
  const [logs, setLogs] = useState([]);
  const [channelModes, setChannelModes] = useState({});
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [form, setForm] = useState({
    type: 'reminder',
    channel: 'whatsapp',
    audience: 'expiring_7_days',
    memberId: '',
    subject: 'Membership Reminder',
    message: 'Hi {{name}}, your IronPulse membership ({{code}}) is expiring soon. Renew before expiry to continue uninterrupted!',
  });
  const [sending, setSending] = useState(false);
  const [resultMsg, setResultMsg] = useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const [cRes, mRes] = await Promise.all([api.get('/communications'), api.get('/members?limit=100')]);
      setLogs(cRes.logs || []);
      setChannelModes(cRes.channelModes || {});
      setMembers(mRes.members || []);
      if (mRes.members?.[0]?._id && !form.memberId) {
        setForm((prev) => ({ ...prev, memberId: mRes.members[0]._id }));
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

  const handleSend = async (e) => {
    e.preventDefault();
    setSending(true);
    setResultMsg('');
    try {
      const res = await api.post('/communications/send', form);
      setResultMsg(
        `${res.isTestMode ? '[TEST MODE] ' : ''}Dispatched ${res.sentCount} of ${res.totalTargeted} message(s). Skipped (opt-out): ${res.skippedOptOut}.`
      );
      await load();
    } catch (err) {
      alert(err.message);
    } finally {
      setSending(false);
    }
  };

  if (loading) return <LoadingState label="Loading reminders & logs..." />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold">Reminders & Announcements</h1>
        <p className="text-xs text-slate-600 dark:text-slate-300">
          Send WhatsApp, SMS, or Email alerts while automatically honoring each member's opt-out preferences.
        </p>
      </div>

      {(channelModes.whatsappTestMode || channelModes.smsTestMode || channelModes.emailTestMode) && (
        <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-300 dark:border-amber-700 text-xs text-amber-800 dark:text-amber-200">
          <strong>Test Mode Active:</strong>{' '}
          {channelModes.whatsappTestMode && 'WhatsApp '}
          {channelModes.smsTestMode && '• SMS '}
          {channelModes.emailTestMode && '• Email '}
          provider keys are not configured in <code>.env</code>. Messages are logged in Test Mode and respect opt-outs.
        </div>
      )}

      <div className="grid lg:grid-cols-3 gap-5">
        <GlassCard className="p-5">
          <h2 className="font-bold text-base mb-3">Compose Message</h2>
          <form onSubmit={handleSend} className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <select className="input-field" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
                <option value="reminder">Reminder</option>
                <option value="announcement">Announcement</option>
              </select>
              <select className="input-field" value={form.channel} onChange={(e) => setForm({ ...form, channel: e.target.value })}>
                <option value="whatsapp">WhatsApp</option>
                <option value="sms">SMS</option>
                <option value="email">Email</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Audience</label>
              <select className="input-field" value={form.audience} onChange={(e) => setForm({ ...form, audience: e.target.value })}>
                <option value="expiring_7_days">Expiring in 7 Days</option>
                <option value="pending_dues">Members with Pending Dues</option>
                <option value="all_active">All Active Members</option>
                <option value="single">Single Member</option>
              </select>
            </div>

            {form.audience === 'single' && (
              <select className="input-field" value={form.memberId} onChange={(e) => setForm({ ...form, memberId: e.target.value })}>
                {members.map((m) => (
                  <option key={m._id} value={m._id}>{m.memberCode} — {m.name}</option>
                ))}
              </select>
            )}

            {form.channel === 'email' && (
              <input type="text" placeholder="Email Subject" className="input-field" value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} />
            )}

            <div>
              <label className="block text-xs font-semibold mb-1">
                Message (placeholders: <code>{'{{name}}'}</code>, <code>{'{{code}}'}</code>, <code>{'{{due}}'}</code>)
              </label>
              <textarea
                rows={4}
                required
                className="input-field"
                value={form.message}
                onChange={(e) => setForm({ ...form, message: e.target.value })}
              />
            </div>

            {resultMsg && (
              <p className="text-xs font-semibold text-indigo-600 dark:text-indigo-300">{resultMsg}</p>
            )}

            <button type="submit" disabled={sending} className="btn-primary w-full">
              <Send className="w-4 h-4" /> {sending ? 'Dispatching...' : 'Send Campaign'}
            </button>
          </form>
        </GlassCard>

        <GlassCard className="p-5 lg:col-span-2">
          <h2 className="font-bold text-base mb-3">Delivery & Opt-Out Log</h2>
          {logs.length === 0 ? (
            <EmptyState title="No messages sent yet" />
          ) : (
            <div className="overflow-x-auto max-h-[480px] overflow-y-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="text-left uppercase text-slate-500 border-b border-slate-200/70 dark:border-slate-700/70">
                    <th className="pb-2">Time</th>
                    <th className="pb-2">Recipient</th>
                    <th className="pb-2">Channel</th>
                    <th className="pb-2">Message</th>
                    <th className="pb-2">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/60 dark:divide-slate-700/60">
                  {logs.map((l) => (
                    <tr key={l._id}>
                      <td className="py-2">{formatISTDate(l.createdAt, true)}</td>
                      <td className="py-2">
                        <p className="font-semibold">{l.recipientName}</p>
                        <p className="text-slate-500">{l.recipientContact}</p>
                      </td>
                      <td className="py-2 uppercase font-semibold">{l.channel}</td>
                      <td className="py-2 max-w-xs truncate" title={l.message}>{l.message}</td>
                      <td className="py-2"><StatusBadge status={l.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </GlassCard>
      </div>
    </div>
  );
}
