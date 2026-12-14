import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Dumbbell, KeyRound, Lock, Mail, Moon, ShieldCheck, Sun } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { api } from '../api/client';
import { GlassCard, Modal } from '../components/UI';

const DEMO_ACCOUNTS = [
  { role: 'Owner', email: 'owner@ironpulse.in', pass: 'Admin@123', color: 'from-blue-600 to-indigo-600' },
  { role: 'Manager', email: 'manager@ironpulse.in', pass: 'Manager@123', color: 'from-indigo-600 to-violet-600' },
  { role: 'Receptionist', email: 'reception@ironpulse.in', pass: 'Reception@123', color: 'from-violet-600 to-purple-600' },
  { role: 'Trainer', email: 'trainer@ironpulse.in', pass: 'Trainer@123', color: 'from-sky-600 to-blue-600' },
  { role: 'Member', email: 'member@ironpulse.in', pass: 'Member@123', color: 'from-emerald-600 to-teal-600' },
];

export default function LoginPage() {
  const { login } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Forgot/Reset Password
  const [resetOpen, setResetOpen] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [resetInfo, setResetInfo] = useState('');
  const [resetStep, setResetStep] = useState(1);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(email, password);
      navigate('/');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const quickLogin = async (acc) => {
    setEmail(acc.email);
    setPassword(acc.pass);
    setError('');
    setLoading(true);
    try {
      await login(acc.email, acc.pass);
      navigate('/');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleRequestReset = async (e) => {
    e.preventDefault();
    setResetInfo('');
    try {
      const res = await api.post('/auth/forgot-password', { email: resetEmail });
      setResetInfo(res.message);
      if (res.resetToken) setResetToken(res.resetToken);
      setResetStep(2);
    } catch (err) {
      setResetInfo(err.message);
    }
  };

  const handleCompleteReset = async (e) => {
    e.preventDefault();
    setResetInfo('');
    try {
      const res = await api.post('/auth/reset-password', { token: resetToken, newPassword });
      setResetInfo(res.message);
      setTimeout(() => {
        setResetOpen(false);
        setResetStep(1);
        setResetInfo('');
      }, 1500);
    } catch (err) {
      setResetInfo(err.message);
    }
  };

  return (
    <div className="min-h-screen w-full flex flex-col items-center justify-center p-4 relative">
      <button
        onClick={toggleTheme}
        className="absolute top-4 right-4 p-2.5 rounded-xl glass-card text-slate-700 dark:text-slate-200"
        aria-label="Toggle theme"
      >
        {theme === 'dark' ? <Sun className="w-5 h-5 text-amber-400" /> : <Moon className="w-5 h-5" />}
      </button>

      <div className="w-full max-w-4xl grid md:grid-cols-2 gap-6 items-stretch">
        <GlassCard className="p-7 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-blue-600 to-violet-600 flex items-center justify-center text-white shadow-lg">
                <Dumbbell className="w-6 h-6" />
              </div>
              <div>
                <h1 className="text-xl font-extrabold text-slate-900 dark:text-white">IronPulse Gym</h1>
                <p className="text-xs text-indigo-600 dark:text-indigo-300 font-semibold">
                  Complete MERN Management Platform
                </p>
              </div>
            </div>

            <h2 className="mt-6 text-2xl font-extrabold text-slate-900 dark:text-white">Sign in to your account</h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
              Secured with httpOnly JWT cookies & role-based access control.
            </p>

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold mb-1.5">Email Address</label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@ironpulse.in"
                    className="input-field pl-10"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1.5">Password</label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="input-field pl-10"
                  />
                </div>
              </div>

              {error && (
                <div className="p-3 rounded-xl bg-rose-100/90 dark:bg-rose-950/60 border border-rose-300 dark:border-rose-800 text-xs font-medium text-rose-700 dark:text-rose-300">
                  {error}
                </div>
              )}

              <button type="submit" disabled={loading} className="btn-primary w-full py-2.5">
                {loading ? 'Signing in...' : 'Sign In'}
              </button>
            </form>
          </div>

          <div className="mt-5 pt-4 border-t border-slate-200/70 dark:border-slate-700/70 flex items-center justify-between text-xs">
            <button
              type="button"
              onClick={() => setResetOpen(true)}
              className="text-indigo-600 dark:text-indigo-400 font-semibold hover:underline flex items-center gap-1"
            >
              <KeyRound className="w-3.5 h-3.5" /> Forgot / Reset Password?
            </button>
            <span className="text-slate-500">INR • Asia/Kolkata</span>
          </div>
        </GlassCard>

        <GlassCard className="p-7 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 text-indigo-600 dark:text-indigo-300">
              <ShieldCheck className="w-5 h-5" />
              <span className="text-xs font-bold uppercase tracking-wider">One-Click Role Demo</span>
            </div>
            <h3 className="mt-2 text-lg font-bold text-slate-900 dark:text-white">Test Every Role Instantly</h3>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
              After running the seed script, click any role below to inspect server-enforced permissions and views.
            </p>

            <div className="mt-5 space-y-2.5">
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.role}
                  type="button"
                  disabled={loading}
                  onClick={() => quickLogin(acc)}
                  className="w-full p-3 rounded-xl bg-white/70 dark:bg-slate-800/70 hover:bg-white dark:hover:bg-slate-800 border border-slate-200/80 dark:border-slate-700/80 flex items-center justify-between transition text-left"
                >
                  <div>
                    <p className="text-sm font-bold text-slate-900 dark:text-white">{acc.role}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {acc.email} / {acc.pass}
                    </p>
                  </div>
                  <span
                    className={`px-3 py-1 rounded-lg text-xs font-semibold text-white bg-gradient-to-r ${acc.color}`}
                  >
                    Enter
                  </span>
                </button>
              ))}
            </div>
          </div>

          <p className="mt-6 text-[11px] text-slate-500 dark:text-slate-400">
            Includes 50 seeded members, active/expiring/expired/frozen records, plans, payments, workouts, diets,
            classes, store inventory & reports.
          </p>
        </GlassCard>
      </div>

      <Modal open={resetOpen} onClose={() => setResetOpen(false)} title="Password Reset" maxWidth="max-w-md">
        {resetStep === 1 ? (
          <form onSubmit={handleRequestReset} className="space-y-4">
            <p className="text-xs text-slate-600 dark:text-slate-300">
              Enter your registered email to request a password reset token.
            </p>
            <input
              type="email"
              required
              className="input-field"
              placeholder="owner@ironpulse.in"
              value={resetEmail}
              onChange={(e) => setResetEmail(e.target.value)}
            />
            {resetInfo && <p className="text-xs text-indigo-600 dark:text-indigo-300">{resetInfo}</p>}
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setResetOpen(false)} className="btn-secondary">
                Close
              </button>
              <button type="submit" className="btn-primary">
                Generate Reset Token
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={handleCompleteReset} className="space-y-4">
            {resetInfo && (
              <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-200">
                {resetInfo}
              </div>
            )}
            <div>
              <label className="block text-xs font-semibold mb-1">Reset Token</label>
              <input
                type="text"
                required
                className="input-field font-mono text-xs"
                value={resetToken}
                onChange={(e) => setResetToken(e.target.value)}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">New Password</label>
              <input
                type="password"
                required
                minLength={6}
                className="input-field"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
              />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setResetStep(1)} className="btn-secondary">
                Back
              </button>
              <button type="submit" className="btn-primary">
                Reset Password
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
