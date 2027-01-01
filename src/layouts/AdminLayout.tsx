import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  GraduationCap,
  Layers,
  Library,
  LogOut,
  Menu,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { BrandHomeLink } from '../components/BrandHomeLink';
import { AppearanceControl } from '../components/AppearanceControl';
import { GlobalNavbar } from '../components/GlobalNavbar';
import { IconButton } from '../components/PagePrimitives';
import { SpatialMotionLayer } from '../components/spatial/SpatialMotionLayer';
import { resolveRouteNavigation } from '../utils/routeNavigation';

interface AdminLayoutProps {
  children: ReactNode;
  breadcrumb?: string;
}

const adminNav = [
  { label: 'Overview', to: '/admin', icon: ShieldCheck },
  { label: 'Users', to: '/admin/users', icon: Users },
  { label: 'Roadmap Templates', to: '/admin/templates', icon: BookOpen },
  { label: 'Topic Catalog', to: '/admin/topics', icon: Layers },
  { label: 'Resources', to: '/admin/resources', icon: Library },
  { label: 'Reports', to: '/admin/reports', icon: AlertCircle },
  { label: 'Learner Workspace', to: '/dashboard', icon: GraduationCap },
];

export function AdminLayout({ children, breadcrumb }: AdminLayoutProps) {
  const { user, profile, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState<string | null>(null);
  const mobileNavRef = useRef<HTMLElement>(null);
  const mobileCloseRef = useRef<HTMLButtonElement>(null);

  const displayName = profile?.displayName || user?.displayName || 'Administrator';
  const initials = displayName
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('') || 'A';

  const handleLogout = async () => {
    setLogoutError(null);
    setLoggingOut(true);
    try {
      await logout();
      navigate('/admin/login', { replace: true });
    } catch (err) {
      setLogoutError(err instanceof Error ? err.message : 'Unable to sign out.');
    } finally {
      setLoggingOut(false);
    }
  };

  useEffect(() => {
    if (!mobileOpen) return;
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    mobileCloseRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setMobileOpen(false);
        return;
      }
      if (event.key !== 'Tab') return;

      const focusable = mobileNavRef.current?.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])'
      );
      if (!focusable?.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      previousFocus?.focus();
    };
  }, [mobileOpen]);

  const SidebarContent = ({ mobile = false }: { mobile?: boolean }) => {
    const isCollapsed = collapsed && !mobile;

    return (
      <div className="flex h-full min-h-0 flex-col">
      <div
        className={`flex min-h-[4.5rem] shrink-0 items-center border-b border-zinc-200 dark:border-zinc-800 ${
          isCollapsed ? 'flex-col justify-center gap-1 py-2' : 'h-[4.5rem] justify-between px-4'
        }`}
      >
        <BrandHomeLink
          to="/admin"
          onClick={() => setMobileOpen(false)}
          title={isCollapsed ? 'PathCraft Admin Overview' : undefined}
          className={`flex min-w-0 items-center whitespace-nowrap text-base font-bold tracking-tight text-zinc-950 dark:text-white ${
            isCollapsed ? 'justify-center' : 'gap-3'
          }`}
        >
          <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white transition-colors group-hover:bg-blue-700">
            <ShieldCheck className="h-[18px] w-[18px]" aria-hidden="true" />
          </span>
          <span data-sidebar-label>
            <span className="block">PathCraft Admin</span>
            <span className="block text-[10px] font-semibold tracking-[0.14em] text-zinc-500 dark:text-zinc-400">
              PLATFORM MANAGEMENT
            </span>
          </span>
        </BrandHomeLink>
        {!mobile && (
          <IconButton
            label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            onClick={() => setCollapsed((value) => !value)}
            className={isCollapsed ? 'h-7 w-7' : 'h-8 w-8'}
          >
            {isCollapsed ? (
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            ) : (
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            )}
          </IconButton>
        )}
      </div>

      <nav
        className={`min-h-0 flex-1 space-y-1 overflow-y-auto py-5 ${isCollapsed ? 'px-2' : 'px-3'}`}
        aria-label="Admin navigation"
      >
        <p className={`px-3 pb-2 text-xs font-medium text-zinc-400 dark:text-zinc-500 ${isCollapsed ? 'lg:sr-only' : ''}`}>
          ADMINISTRATION
        </p>
        {adminNav.map((item) => {
          const Icon = item.icon;
          const active =
            item.to === '/admin'
              ? location.pathname === item.to
              : location.pathname === item.to || location.pathname.startsWith(`${item.to}/`);

          return (
            <Link
              key={item.to}
              to={item.to}
              onClick={() => setMobileOpen(false)}
              aria-current={active ? 'page' : undefined}
              aria-label={isCollapsed ? item.label : undefined}
              title={isCollapsed ? item.label : undefined}
              className={`flex items-center rounded-xl border py-2.5 text-sm transition-colors whitespace-nowrap ${
                isCollapsed ? 'justify-center px-0' : 'gap-3 px-3'
              } ${
                active
                  ? 'border-transparent border-l-2 border-l-blue-600 bg-blue-50 font-semibold text-zinc-950 dark:border-l-blue-400 dark:bg-blue-950/40 dark:text-white'
                  : 'border-transparent font-medium text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100/80 hover:text-zinc-950 dark:hover:bg-zinc-900/60 dark:hover:text-zinc-100'
              }`}
            >
              <Icon
                className={`h-4 w-4 shrink-0 ${
                  active ? 'text-blue-600 dark:text-blue-400' : 'text-zinc-400 dark:text-zinc-500'
                }`}
                aria-hidden="true"
              />
              <span data-sidebar-label>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div
        className={`shrink-0 space-y-3 border-t border-zinc-200/80 dark:border-zinc-800/80 ${
          isCollapsed ? 'p-2' : 'p-3.5'
        }`}
      >
        {logoutError && (
          <p
            role="alert"
            title={isCollapsed ? logoutError : undefined}
            className={`rounded-lg bg-red-50 px-2 py-1.5 text-xs text-red-700 dark:bg-red-950/40 dark:text-red-300 ${
              isCollapsed ? 'sr-only' : ''
            }`}
          >
            {logoutError}
          </p>
        )}
        <div className={`flex items-center gap-2 ${isCollapsed ? 'flex-col' : 'justify-between px-1.5'}`}>
          <div className="flex min-w-0 items-center gap-2.5">
            <span
              title={isCollapsed ? `${displayName}${user?.email ? ` · ${user.email}` : ''}` : undefined}
              className="relative inline-flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-zinc-900 text-xs font-semibold text-white dark:bg-zinc-100 dark:text-zinc-900"
            >
              {initials}
              {(profile?.photoURL || user?.photoURL) && (
                <img
                  src={profile?.photoURL || user?.photoURL || undefined}
                  alt=""
                  className="absolute inset-0 h-full w-full object-cover"
                  onError={(event) => {
                    event.currentTarget.hidden = true;
                  }}
                />
              )}
            </span>
            <div className={`min-w-0 ${isCollapsed ? 'lg:sr-only' : ''}`}>
              <p className="truncate text-sm font-medium text-zinc-900 dark:text-zinc-100">{displayName}</p>
              <p className="truncate text-xs text-zinc-500 dark:text-zinc-400">{user?.email}</p>
            </div>
          </div>
          <IconButton
            label="Sign out"
            disabled={loggingOut}
            onClick={() => void handleLogout()}
            className="shrink-0 text-zinc-400 hover:text-red-600 dark:text-zinc-500 dark:hover:text-red-400"
          >
            <LogOut className={`h-4 w-4 ${loggingOut ? 'animate-pulse' : ''}`} />
          </IconButton>
        </div>
        <AppearanceControl collapsed={isCollapsed} />
      </div>
    </div>
    );
  };

  const routeNavigation = resolveRouteNavigation(location, breadcrumb);

  return (
    <div className="workspace-background spatial-motion-enabled relative isolate flex h-dvh overflow-hidden bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <SpatialMotionLayer />
      <a
        href="#main-content"
        className="sr-only fixed left-4 top-4 z-[100] rounded-lg bg-white px-4 py-2 text-sm font-semibold text-blue-700 shadow-lg focus:not-sr-only dark:bg-zinc-900 dark:text-blue-300"
      >
        Skip to main content
      </a>

      <aside
        data-sidebar-collapsed={collapsed ? 'true' : 'false'}
        className={`relative z-10 hidden h-full shrink-0 overflow-hidden border-r border-zinc-200 bg-white transition-[width] duration-300 dark:border-zinc-800 dark:bg-zinc-950 lg:block ${
          collapsed ? 'w-[4.5rem]' : 'w-64'
        }`}
      >
        <SidebarContent />
      </aside>

      {mobileOpen && (
        <div className="workspace-drawer-backdrop fixed inset-0 z-50 flex lg:hidden">
          <button
            type="button"
            className="fixed inset-0 cursor-default bg-zinc-950/60 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
            aria-label="Close admin navigation"
          />
          <aside
            ref={mobileNavRef}
            id="admin-mobile-navigation"
            role="dialog"
            aria-modal="true"
            aria-label="Admin navigation"
            tabIndex={-1}
            className="workspace-mobile-drawer relative z-10 h-full w-72 max-w-[85vw] overflow-hidden border-r border-zinc-200 bg-white shadow-2xl dark:border-zinc-800 dark:bg-zinc-950"
          >
            <button
              ref={mobileCloseRef}
              type="button"
              onClick={() => setMobileOpen(false)}
              className="absolute right-4 top-4 p-2 text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100"
              aria-label="Close admin navigation"
            >
              <X className="h-5 w-5" />
            </button>
            <SidebarContent mobile />
          </aside>
        </div>
      )}

      <div className="relative z-10 flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        <GlobalNavbar
          backTo={routeNavigation.backTo}
          backLabel={routeNavigation.backLabel}
          breadcrumbs={routeNavigation.breadcrumbs}
          navigationControl={
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="-ml-1 rounded-lg p-2 text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800 lg:hidden"
              aria-label="Open admin navigation"
            >
              <Menu className="h-5 w-5" />
            </button>
          }
          status={
            <span className="hidden shrink-0 rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-800 dark:border-blue-900 dark:bg-blue-950/40 dark:text-blue-200 sm:inline-flex">
              Administrator
            </span>
          }
        />
        <main id="main-content" className="min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain">
          <div className="mx-auto w-full max-w-[1440px] p-4 py-7 sm:px-6 sm:py-7 lg:px-9">{children}</div>
        </main>
      </div>
    </div>
  );
}
