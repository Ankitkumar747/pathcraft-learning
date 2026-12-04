import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Compass,
  LayoutDashboard,
  LogOut,
  Menu,
  PlusCircle,
  UserCircle,
  X,
  MailCheck,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ThemeToggle } from '../components/ThemeToggle';
import { AIAssistantWidget } from '../components/AIAssistantWidget';

interface DashboardLayoutProps {
  children: React.ReactNode;
  breadcrumb?: string;
  primaryAction?: React.ReactNode;
}

export function DashboardLayout({ children, breadcrumb, primaryAction }: DashboardLayoutProps) {
  const { user, profile, logout, resendVerificationEmail, refreshProfile } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [verifMessage, setVerifMessage] = useState<string | null>(null);

  const studentNav = [
    { label: 'Dashboard', to: '/dashboard', icon: LayoutDashboard },
    { label: 'Create Roadmap', to: '/create-roadmap', icon: PlusCircle },
    { label: 'Profile', to: '/profile', icon: UserCircle },
  ];

  const displayName = profile?.displayName || user?.displayName || 'Learner';
  const initials = displayName
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('') || 'L';

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const handleResend = async () => {
    try {
      await resendVerificationEmail();
      setVerifMessage('Verification email sent. Check your inbox and click the link, then refresh.');
    } catch (err) {
      setVerifMessage(err instanceof Error ? err.message : 'Unable to send verification email.');
    }
  };

  const NavContent = () => (
    <div className="flex flex-col h-full">
      <div className="px-5 h-20 flex items-center border-b border-zinc-200/80 dark:border-zinc-800/80">
        <Link
          to="/dashboard"
          className="flex items-center gap-3 text-base font-bold tracking-tight text-zinc-950 dark:text-white whitespace-nowrap"
          onClick={() => setMobileOpen(false)}
        >
          <span className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white inline-flex items-center justify-center shrink-0 shadow-sm shadow-blue-900/15">
            <Compass className="w-5 h-5" />
          </span>
          <span>
            <span className="block">PathCraft</span>
            <span className="block text-[10px] font-medium tracking-[0.16em] text-zinc-500 dark:text-zinc-400">
              STUDENT WORKSPACE
            </span>
          </span>
        </Link>
      </div>

      <nav className="flex-1 px-3 py-5 space-y-1 overflow-y-auto" aria-label="Workspace navigation">
        <p className="px-3 pb-2 text-xs font-medium text-zinc-400 dark:text-zinc-500">Workspace</p>
        {studentNav.map((item) => {
          const Icon = item.icon;
          const active =
            location.pathname === item.to || location.pathname.startsWith(`${item.to}/`);
          return (
            <Link
              key={item.to}
              to={item.to}
              onClick={() => setMobileOpen(false)}
              aria-current={active ? 'page' : undefined}
              className={`flex items-center gap-3 rounded-xl border px-3 py-2.5 text-sm transition-colors whitespace-nowrap ${
                active
                  ? 'border-blue-100 bg-blue-50 text-blue-800 dark:border-blue-900/60 dark:bg-blue-950/40 dark:text-blue-200 font-semibold'
                  : 'border-transparent text-zinc-600 dark:text-zinc-400 font-medium hover:bg-zinc-100/80 dark:hover:bg-zinc-900/60 hover:text-zinc-950 dark:hover:text-zinc-100'
              }`}
            >
              <Icon
                className={`w-4 h-4 shrink-0 ${
                  active ? 'text-blue-600 dark:text-blue-400' : 'text-zinc-400 dark:text-zinc-500'
                }`}
              />
              <span>{item.label}</span>
            </Link>
          );
        })}

      </nav>

      <div className="p-3.5 border-t border-zinc-200/80 dark:border-zinc-800/80 space-y-3">
        <div className="flex items-center justify-between gap-2 px-1.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-8 h-8 rounded-full bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-semibold inline-flex items-center justify-center shrink-0">
              {initials}
            </span>
            <div className="min-w-0">
              <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100 truncate">
                {displayName}
              </p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                {user?.email}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            title="Sign out"
            aria-label="Sign out"
            className="p-2 text-zinc-400 hover:text-red-600 dark:text-zinc-500 dark:hover:text-red-400 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-900 transition-colors shrink-0 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
        <ThemeToggle className="w-full justify-center" />
      </div>
    </div>
  );

  return (
    <div className="workspace-background min-h-screen flex bg-[#F8FAFC] text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
      {/* Desktop Sidebar */}
      <a
        href="#main-content"
        className="sr-only fixed left-4 top-4 z-[100] rounded-lg bg-white px-4 py-2 text-sm font-semibold text-blue-700 shadow-lg focus:not-sr-only dark:bg-zinc-900 dark:text-blue-300"
      >
        Skip to main content
      </a>

      <aside className="sticky top-0 hidden h-screen w-[272px] shrink-0 border-r border-zinc-200/80 bg-white/95 dark:border-zinc-800/80 dark:bg-zinc-950 lg:block">
        <NavContent />
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-[80] flex lg:hidden">
          <button
            type="button"
            className="fixed inset-0 bg-zinc-950/60 backdrop-blur-xs cursor-default"
            onClick={() => setMobileOpen(false)}
            aria-label="Close navigation menu"
          />
          <aside className="relative z-10 h-full w-72 max-w-[85vw] border-r border-zinc-200 bg-white shadow-2xl dark:border-zinc-800 dark:bg-zinc-950">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="absolute top-4 right-4 p-2 text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100"
              aria-label="Close navigation menu"
            >
              <X className="w-5 h-5" />
            </button>
            <NavContent />
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-zinc-200/80 bg-white/90 px-4 backdrop-blur-xl dark:border-zinc-800/80 dark:bg-zinc-950/90 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="-ml-2 rounded-lg p-2 text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800 lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <span className="text-xs sm:text-sm font-semibold text-zinc-600 dark:text-zinc-300 truncate">
              {breadcrumb || 'Student Workspace'}
            </span>
          </div>
          {primaryAction && <div className="shrink-0">{primaryAction}</div>}
        </header>

        {user && !user.emailVerified && (
          <div className="bg-amber-50 dark:bg-amber-950/40 border-b border-amber-200 dark:border-amber-800 px-4 sm:px-8 py-3">
            <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 text-sm text-amber-900 dark:text-amber-200">
                <MailCheck className="w-4 h-4 shrink-0" />
                <span>
                  Your email address ({user.email}) is not verified yet. You can use your roadmaps now, but verifying your email helps secure your account.
                  {verifMessage ? ` ${verifMessage}` : ''}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleResend}
                  className="px-3 py-1.5 text-xs font-medium bg-white dark:bg-zinc-900 border border-amber-300 dark:border-amber-700 text-amber-900 dark:text-amber-200 rounded-lg hover:bg-amber-100 dark:hover:bg-amber-900/50 transition-colors whitespace-nowrap"
                >
                  Resend Email
                </button>
                <button
                  type="button"
                  onClick={() => void refreshProfile()}
                  className="px-3 py-1.5 text-xs font-medium bg-amber-700 hover:bg-amber-800 text-white rounded-lg transition-colors whitespace-nowrap"
                >
                  I Have Verified
                </button>
              </div>
            </div>
          </div>
        )}

        <main id="main-content" className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>
      {user && <AIAssistantWidget />}
    </div>
  );
}
