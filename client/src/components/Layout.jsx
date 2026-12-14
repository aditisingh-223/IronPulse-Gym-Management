import React, { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  Activity,
  BarChart3,
  Bell,
  CalendarDays,
  ClipboardCheck,
  CreditCard,
  Dumbbell,
  FileText,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Moon,
  Package,
  QrCode,
  Receipt,
  Search,
  Send,
  Settings,
  ShoppingBag,
  Sun,
  UserCheck,
  UserPlus,
  Users,
  Utensils,
  Wrench,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { api } from '../api/client';
import { Modal } from './UI';
import { ROLE_LABELS } from '../utils/format';

function getNavGroups(role) {
  if (role === 'member') {
    return [
      {
        title: 'Member Portal',
        items: [
          { to: '/portal', label: 'Overview', icon: LayoutDashboard, end: true },
          { to: '/portal/plan', label: 'My Plan & Renew', icon: CreditCard },
          { to: '/portal/payments', label: 'Payments & Receipts', icon: Receipt },
          { to: '/portal/attendance', label: 'My Attendance', icon: ClipboardCheck },
          { to: '/portal/workout', label: 'My Workout', icon: Dumbbell },
          { to: '/portal/diet', label: 'My Diet Plan', icon: Utensils },
          { to: '/portal/progress', label: 'My Progress', icon: Activity },
          { to: '/classes', label: 'Class Booking', icon: CalendarDays },
          { to: '/feedback', label: 'Feedback', icon: MessageSquare },
          { to: '/portal/profile', label: 'My Profile', icon: Users },
        ],
      },
    ];
  }

  const groups = [
    {
      title: 'Overview',
      items: [{ to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard }],
    },
    {
      title: 'Front Desk & Members',
      items: [
        ...(role !== 'trainer' ? [{ to: '/enquiries', label: 'Enquiries & Trials', icon: UserPlus }] : []),
        { to: '/members', label: 'Members', icon: Users },
        ...(role !== 'trainer' ? [{ to: '/plans', label: 'Plans', icon: FileText }] : []),
        { to: '/attendance', label: 'Attendance', icon: ClipboardCheck },
        { to: '/qr-checkin', label: 'QR Check-in', icon: QrCode },
      ],
    },
    {
      title: 'Training & Classes',
      items: [
        ...(role === 'owner' || role === 'manager' || role === 'trainer'
          ? [
              { to: '/workouts', label: 'Workouts & Library', icon: Dumbbell },
              { to: '/diets', label: 'Diet Plans', icon: Utensils },
              { to: '/progress', label: 'Member Progress', icon: Activity },
            ]
          : []),
        { to: '/classes', label: 'Classes & Waitlist', icon: CalendarDays },
        { to: '/staff', label: role === 'trainer' ? 'My Trainer Profile' : 'Trainers & Staff', icon: UserCheck },
      ],
    },
  ];

  if (role === 'owner' || role === 'manager' || role === 'receptionist') {
    groups.push({
      title: 'Billing & Business',
      items: [
        { to: '/payments', label: 'Payments & Dues', icon: Receipt },
        { to: '/store', label: 'Store & POS', icon: ShoppingBag },
        ...(role === 'owner' || role === 'manager'
          ? [
              { to: '/equipment', label: 'Equipment', icon: Wrench },
              { to: '/expenses', label: 'Expenses & Profit', icon: Package },
              { to: '/reports', label: 'Reports & Export', icon: BarChart3 },
            ]
          : []),
      ],
    });

    groups.push({
      title: 'Engagement & Admin',
      items: [
        { to: '/communications', label: 'Reminders & Alerts', icon: Send },
        { to: '/feedback', label: 'Feedback', icon: MessageSquare },
        ...(role === 'owner' || role === 'manager'
          ? [{ to: '/settings', label: 'Settings & Audit', icon: Settings }]
          : []),
      ],
    });
  }

  return groups;
}

export default function Layout({ children }) {
  const { user, logout, integrationModes, refreshMe } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();

  const [sidebarOpen, setSidebarOpen] = useState(() => {
    const saved = localStorage.getItem('ironpulse_sidebar_open');
    return saved === null ? true : saved === 'true';
  });
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Search
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const searchRef = useRef(null);

  // Notifications
  const [notifications, setNotifications] = useState([]);
  const [notifOpen, setNotifOpen] = useState(false);

  // Profile dropdown, profile editor & change password
  const [profileOpen, setProfileOpen] = useState(false);
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [profileForm, setProfileForm] = useState({ name: '', phone: '', designation: '' });
  const [avatarFile, setAvatarFile] = useState(null);
  const [profileMsg, setProfileMsg] = useState('');
  const [pwModalOpen, setPwModalOpen] = useState(false);
  const [pwForm, setPwForm] = useState({ currentPassword: '', newPassword: '' });
  const [pwMsg, setPwMsg] = useState('');

  useEffect(() => {
    localStorage.setItem('ironpulse_sidebar_open', String(sidebarOpen));
  }, [sidebarOpen]);

  useEffect(() => {
    setMobileMenuOpen(false);
    setSearchOpen(false);
    setNotifOpen(false);
    setProfileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    api
      .get('/dashboard/notifications')
      .then((d) => setNotifications(d.notifications || []))
      .catch(() => {});
  }, [location.pathname]);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (searchQuery.trim().length >= 2) {
        api
          .get(`/dashboard/search?q=${encodeURIComponent(searchQuery.trim())}`)
          .then((d) => {
            setSearchResults(d);
            setSearchOpen(true);
          })
          .catch(() => {});
      } else {
        setSearchResults(null);
        setSearchOpen(false);
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const navGroups = getNavGroups(user?.role);

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    setPwMsg('');
    try {
      await api.post('/auth/change-password', pwForm);
      setPwMsg('Password updated successfully!');
      setPwForm({ currentPassword: '', newPassword: '' });
      setTimeout(() => {
        setPwModalOpen(false);
        setPwMsg('');
      }, 1200);
    } catch (err) {
      setPwMsg(err.message);
    }
  };

  const openProfileModal = () => {
    setProfileOpen(false);
    setProfileForm({
      name: user?.name || '',
      phone: user?.phone || '',
      designation: user?.designation || '',
    });
    setAvatarFile(null);
    setProfileMsg('');
    setProfileModalOpen(true);
  };

  const handleProfileSave = async (e) => {
    e.preventDefault();
    setProfileMsg('');
    try {
      const fd = new FormData();
      fd.append('name', profileForm.name);
      fd.append('phone', profileForm.phone);
      fd.append('designation', profileForm.designation);
      if (avatarFile) fd.append('avatar', avatarFile);
      await api.put('/auth/me', fd);
      await refreshMe();
      setProfileMsg('Profile updated successfully!');
      setTimeout(() => {
        setProfileModalOpen(false);
        setProfileMsg('');
      }, 1000);
    } catch (err) {
      setProfileMsg(err.message);
    }
  };

  const renderNavContent = () => (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between px-4 h-16 border-b border-white/40 dark:border-white/10">
        <Link to="/" className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-600 to-violet-600 flex items-center justify-center text-white shadow-md">
            <Dumbbell className="w-5 h-5" />
          </div>
          <div>
            <p className="font-extrabold text-sm tracking-tight text-slate-900 dark:text-white leading-none">
              IronPulse
            </p>
            <p className="text-[10px] font-medium text-indigo-600 dark:text-indigo-300 mt-0.5">Gym Platform</p>
          </div>
        </Link>
        <button
          onClick={() => setMobileMenuOpen(false)}
          className="lg:hidden p-1.5 rounded-lg text-slate-500 hover:bg-slate-200/60 dark:hover:bg-slate-800"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        {navGroups.map((group) => (
          <div key={group.title}>
            <p className="px-3 mb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {group.title}
            </p>
            <div className="space-y-1">
              {group.items.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    className={({ isActive }) =>
                      `flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-medium transition ${
                        isActive
                          ? 'bg-gradient-to-r from-blue-600 to-violet-600 text-white shadow-md shadow-indigo-500/20'
                          : 'text-slate-700 dark:text-slate-200 hover:bg-white/70 dark:hover:bg-slate-800/70'
                      }`
                    }
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </NavLink>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="p-3 border-t border-white/40 dark:border-white/10 text-xs text-slate-600 dark:text-slate-400">
        <div className="px-3 py-2 rounded-xl bg-white/50 dark:bg-slate-800/50">
          <p className="font-semibold text-slate-900 dark:text-white truncate">{user?.name}</p>
          <p className="text-[11px] text-indigo-600 dark:text-indigo-300 font-medium">
            {ROLE_LABELS[user?.role] || user?.role} • IST • INR
          </p>
        </div>
      </div>
    </div>
  );

  return (
    <div className="w-full min-h-screen flex overflow-x-hidden">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:block shrink-0 transition-all duration-300 overflow-hidden ${
          sidebarOpen ? 'w-64' : 'w-0'
        }`}
      >
        <div className="w-64 h-screen sticky top-0 glass-panel border-r border-white/50 dark:border-white/10">
          {renderNavContent()}
        </div>
      </aside>

      {/* Mobile Slide-Over Sidebar */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm" onClick={() => setMobileMenuOpen(false)} />
          <div className="relative w-72 max-w-[85vw] h-full glass-panel border-r border-white/20 z-10">
            {renderNavContent()}
          </div>
        </div>
      )}

      {/* Main Content Area (full width, no outer margins) */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 h-16 glass-panel border-b border-white/50 dark:border-white/10 px-3 sm:px-5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 sm:gap-3 flex-1 min-w-0">
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 rounded-xl hover:bg-white/70 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>

            <button
              onClick={() => setSidebarOpen((v) => !v)}
              className="hidden lg:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl hover:bg-white/70 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-medium border border-slate-300/60 dark:border-slate-700/60"
              title={sidebarOpen ? 'Hide Sidebar' : 'Show Sidebar'}
            >
              <Menu className="w-4 h-4" />
              <span className="hidden xl:inline">{sidebarOpen ? 'Hide Menu' : 'Show Menu'}</span>
            </button>

            {/* Global Search */}
            <div ref={searchRef} className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search members, ID, phone, plans..."
                className="w-full pl-9 pr-3 py-1.5 rounded-xl text-sm bg-white/70 dark:bg-slate-800/70 border border-slate-300/60 dark:border-slate-700/60 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              {searchOpen && searchResults && (
                <div className="absolute left-0 right-0 mt-2 glass-card p-2 z-40 max-h-80 overflow-y-auto">
                  {searchResults.members?.length === 0 &&
                  searchResults.plans?.length === 0 &&
                  searchResults.enquiries?.length === 0 ? (
                    <p className="p-2 text-xs text-slate-500">No matches for "{searchQuery}"</p>
                  ) : (
                    <div className="space-y-2 text-xs">
                      {searchResults.members?.length > 0 && (
                        <div>
                          <p className="px-2 py-1 font-bold text-slate-400 uppercase">Members</p>
                          {searchResults.members.map((m) => (
                            <button
                              key={m._id}
                              onClick={() => {
                                setSearchOpen(false);
                                navigate(`/members/${m._id}`);
                              }}
                              className="w-full text-left px-2 py-1.5 rounded-lg hover:bg-indigo-50 dark:hover:bg-slate-800 flex justify-between"
                            >
                              <span className="font-semibold">{m.name}</span>
                              <span className="text-slate-500">{m.memberCode}</span>
                            </button>
                          ))}
                        </div>
                      )}
                      {searchResults.enquiries?.length > 0 && (
                        <div>
                          <p className="px-2 py-1 font-bold text-slate-400 uppercase">Enquiries</p>
                          {searchResults.enquiries.map((eq) => (
                            <button
                              key={eq._id}
                              onClick={() => {
                                setSearchOpen(false);
                                navigate('/enquiries');
                              }}
                              className="w-full text-left px-2 py-1.5 rounded-lg hover:bg-indigo-50 dark:hover:bg-slate-800 flex justify-between"
                            >
                              <span>{eq.name}</span>
                              <span className="text-slate-500">{eq.status}</span>
                            </button>
                          ))}
                        </div>
                      )}
                      {searchResults.plans?.length > 0 && (
                        <div>
                          <p className="px-2 py-1 font-bold text-slate-400 uppercase">Plans</p>
                          {searchResults.plans.map((p) => (
                            <button
                              key={p._id}
                              onClick={() => {
                                setSearchOpen(false);
                                navigate(user?.role === 'member' ? '/portal/plan' : '/plans');
                              }}
                              className="w-full text-left px-2 py-1.5 rounded-lg hover:bg-indigo-50 dark:hover:bg-slate-800 flex justify-between"
                            >
                              <span>{p.name}</span>
                              <span className="text-slate-500">₹{p.price}</span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            {(integrationModes?.razorpayTestMode || integrationModes?.whatsappTestMode) && (
              <span className="hidden md:inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-semibold bg-amber-100/90 text-amber-800 dark:bg-amber-900/50 dark:text-amber-200 border border-amber-300/60 dark:border-amber-700/60">
                Test Mode (Keys Optional)
              </span>
            )}

            {/* Notifications */}
            <div className="relative">
              <button
                onClick={() => setNotifOpen((v) => !v)}
                className="relative p-2 rounded-xl hover:bg-white/70 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
                aria-label="Notifications"
              >
                <Bell className="w-5 h-5" />
                {notifications.length > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 w-4 h-4 rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center">
                    {notifications.length}
                  </span>
                )}
              </button>
              {notifOpen && (
                <div className="absolute right-0 mt-2 w-72 glass-card p-3 z-40">
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
                    Alerts & Reminders
                  </p>
                  {notifications.length === 0 ? (
                    <p className="text-xs text-slate-500 py-2">All clear! No urgent alerts.</p>
                  ) : (
                    <div className="space-y-1.5">
                      {notifications.map((n) => (
                        <button
                          key={n.id}
                          onClick={() => {
                            setNotifOpen(false);
                            navigate(n.path);
                          }}
                          className="w-full text-left p-2 rounded-xl text-xs bg-white/70 dark:bg-slate-800/70 hover:bg-indigo-50 dark:hover:bg-slate-800 border border-slate-200/60 dark:border-slate-700/60"
                        >
                          {n.title}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Theme Switch */}
            <button
              onClick={toggleTheme}
              className="p-2 rounded-xl hover:bg-white/70 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
              aria-label="Toggle theme"
              title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            >
              {theme === 'dark' ? <Sun className="w-5 h-5 text-amber-400" /> : <Moon className="w-5 h-5" />}
            </button>

            {/* Profile */}
            <div className="relative">
              <button
                onClick={() => setProfileOpen((v) => !v)}
                className="flex items-center gap-2 pl-2 pr-3 py-1.5 rounded-xl bg-white/70 dark:bg-slate-800/70 border border-slate-300/60 dark:border-slate-700/60"
              >
                <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-blue-600 to-violet-600 text-white text-xs font-bold flex items-center justify-center overflow-hidden">
                  {user?.avatar ? (
                    <img src={user.avatar} alt={user.name} className="w-full h-full object-cover" />
                  ) : (
                    user?.name?.charAt(0)?.toUpperCase() || 'U'
                  )}
                </div>
                <div className="hidden sm:block text-left">
                  <p className="text-xs font-semibold leading-none">{user?.name}</p>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                    {ROLE_LABELS[user?.role] || user?.role}
                  </p>
                </div>
              </button>
              {profileOpen && (
                <div className="absolute right-0 mt-2 w-52 glass-card p-2 z-40 space-y-1 text-sm">
                  <button
                    onClick={openProfileModal}
                    className="w-full flex items-center gap-2 px-3 py-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-left text-xs font-medium"
                  >
                    <Users className="w-4 h-4" /> My Profile
                  </button>
                  <button
                    onClick={() => {
                      setProfileOpen(false);
                      setPwModalOpen(true);
                    }}
                    className="w-full flex items-center gap-2 px-3 py-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-left text-xs font-medium"
                  >
                    <KeyRound className="w-4 h-4" /> Change Password
                  </button>
                  <button
                    onClick={logout}
                    className="w-full flex items-center gap-2 px-3 py-2 rounded-xl hover:bg-rose-50 dark:hover:bg-rose-950/50 text-rose-600 dark:text-rose-400 text-left text-xs font-semibold"
                  >
                    <LogOut className="w-4 h-4" /> Sign Out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Page Body (Full width, compact clean padding inside, zero outer page margin) */}
        <main className="flex-1 w-full p-3 sm:p-5">{children}</main>
      </div>

      {/* My Profile Modal */}
      <Modal open={profileModalOpen} onClose={() => setProfileModalOpen(false)} title="My Profile" maxWidth="max-w-md">
        <form onSubmit={handleProfileSave} className="space-y-4">
          <div className="flex items-center gap-3 p-3 rounded-xl bg-white/60 dark:bg-slate-800/60">
            <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-blue-600 to-violet-600 text-white text-lg font-extrabold flex items-center justify-center overflow-hidden">
              {user?.avatar ? (
                <img src={user.avatar} alt={user.name} className="w-full h-full object-cover" />
              ) : (
                user?.name?.charAt(0)?.toUpperCase() || 'U'
              )}
            </div>
            <div>
              <p className="font-bold text-sm">{user?.name}</p>
              <p className="text-xs text-slate-500">{user?.email}</p>
              <span className="inline-block mt-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-100 text-indigo-700 dark:bg-indigo-900/50 dark:text-indigo-300">
                {ROLE_LABELS[user?.role] || user?.role}
              </span>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">Full Name</label>
            <input
              type="text"
              required
              className="input-field"
              value={profileForm.name}
              onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Phone</label>
            <input
              type="text"
              className="input-field"
              value={profileForm.phone}
              onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })}
            />
          </div>
          {user?.role !== 'member' && (
            <div>
              <label className="block text-xs font-semibold mb-1">Designation</label>
              <input
                type="text"
                className="input-field"
                value={profileForm.designation}
                onChange={(e) => setProfileForm({ ...profileForm, designation: e.target.value })}
              />
            </div>
          )}
          <div>
            <label className="block text-xs font-semibold mb-1">Profile Photo</label>
            <input
              type="file"
              accept="image/*"
              className="input-field text-xs"
              onChange={(e) => setAvatarFile(e.target.files?.[0] || null)}
            />
          </div>
          {profileMsg && <p className="text-xs font-medium text-indigo-600 dark:text-indigo-400">{profileMsg}</p>}
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setProfileModalOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" className="btn-primary">
              Save Profile
            </button>
          </div>
        </form>
      </Modal>

      {/* Change Password Modal */}
      <Modal open={pwModalOpen} onClose={() => setPwModalOpen(false)} title="Change Password" maxWidth="max-w-md">
        <form onSubmit={handlePasswordChange} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold mb-1">Current Password</label>
            <input
              type="password"
              required
              className="input-field"
              value={pwForm.currentPassword}
              onChange={(e) => setPwForm({ ...pwForm, currentPassword: e.target.value })}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">New Password (min 6 chars)</label>
            <input
              type="password"
              required
              minLength={6}
              className="input-field"
              value={pwForm.newPassword}
              onChange={(e) => setPwForm({ ...pwForm, newPassword: e.target.value })}
            />
          </div>
          {pwMsg && <p className="text-xs font-medium text-indigo-600 dark:text-indigo-400">{pwMsg}</p>}
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setPwModalOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" className="btn-primary">
              Update Password
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
