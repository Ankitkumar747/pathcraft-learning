import {
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ChevronDown, ChevronUp, LogOut, ShieldCheck, UserCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

interface LearnerAccountMenuProps {
  collapsed: boolean;
  onNavigate: () => void;
}

export function LearnerAccountMenu({ collapsed, onNavigate }: LearnerAccountMenuProps) {
  const { user, profile, isAdmin, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const menuId = useId();
  const displayName = profile?.displayName || user?.displayName || 'Learner';
  const email = profile?.email || user?.email || 'Learner account';
  const initials =
    displayName
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() || '')
      .join('') || 'L';
  const isProfilePage = location.pathname === '/profile';

  useEffect(() => {
    if (!open) return;

    menuRef.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus();
    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target;
      if (
        target instanceof Node &&
        !triggerRef.current?.contains(target) &&
        !menuRef.current?.contains(target)
      ) {
        setOpen(false);
      }
    };
    const handleKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setOpen(false);
        triggerRef.current?.focus();
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const handleMenuKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    const items = Array.from(
      menuRef.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') || []
    );
    if (!items.length) return;

    const currentIndex = items.indexOf(document.activeElement as HTMLElement);
    let nextIndex: number | null = null;
    if (event.key === 'ArrowDown') nextIndex = (currentIndex + 1 + items.length) % items.length;
    if (event.key === 'ArrowUp') nextIndex = (currentIndex - 1 + items.length) % items.length;
    if (event.key === 'Home') nextIndex = 0;
    if (event.key === 'End') nextIndex = items.length - 1;
    if (nextIndex !== null) {
      event.preventDefault();
      items[nextIndex].focus();
    }
  };

  const handleLogout = async () => {
    setOpen(false);
    onNavigate();
    await logout();
    navigate('/login');
  };

  return (
    <div className="relative min-w-0">
      <button
        ref={triggerRef}
        id={`${menuId}-trigger`}
        type="button"
        aria-label={`${displayName}, account menu`}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        aria-current={isProfilePage ? 'page' : undefined}
        title={collapsed ? `${displayName} — My Account` : undefined}
        onClick={() => setOpen((value) => !value)}
        onKeyDown={(event) => {
          if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault();
            setOpen(true);
          }
        }}
        className={`flex min-h-11 w-full min-w-0 items-center gap-2.5 rounded-xl px-2 py-1.5 text-left transition-colors hover:bg-zinc-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:hover:bg-zinc-900 ${
          collapsed ? 'lg:justify-center lg:px-1' : ''
        } ${
          isProfilePage
            ? 'bg-blue-50 text-zinc-950 dark:bg-blue-950/40 dark:text-white'
            : 'text-zinc-700 dark:text-zinc-200'
        }`}
      >
        <span
          aria-hidden="true"
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-zinc-900 text-xs font-semibold text-white dark:bg-zinc-100 dark:text-zinc-900"
        >
          {profile?.photoURL || user?.photoURL ? (
            <img
              src={profile?.photoURL || user?.photoURL || undefined}
              alt=""
              className="h-full w-full object-cover"
            />
          ) : (
            initials
          )}
        </span>
        <span className={`min-w-0 flex-1 ${collapsed ? 'lg:hidden' : ''}`}>
          <span className="block truncate text-sm font-medium">{displayName}</span>
          <span className="block truncate text-xs text-zinc-500 dark:text-zinc-400">
            {email}
          </span>
        </span>
        {open ? (
          <ChevronUp
            aria-hidden="true"
            className={`h-4 w-4 shrink-0 text-zinc-400 ${collapsed ? 'lg:hidden' : ''}`}
          />
        ) : (
          <ChevronDown
            aria-hidden="true"
            className={`h-4 w-4 shrink-0 text-zinc-400 ${collapsed ? 'lg:hidden' : ''}`}
          />
        )}
      </button>

      {open && (
        <div
          ref={menuRef}
          id={menuId}
          role="menu"
          aria-labelledby={`${menuId}-trigger`}
          onKeyDown={handleMenuKeyDown}
          className="absolute bottom-full left-0 z-[70] mb-2 w-60 max-w-[calc(100vw_-_1rem)] rounded-xl border border-zinc-200 bg-white p-1.5 shadow-xl dark:border-zinc-700 dark:bg-zinc-900"
        >
          <div className="px-2.5 py-2">
            <p className="truncate text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              {displayName}
            </p>
            <p className="truncate text-xs text-zinc-500 dark:text-zinc-400">{email}</p>
          </div>
          <div role="separator" className="my-1 border-t border-zinc-200 dark:border-zinc-700" />
          {[
            { to: '/profile', label: 'My Profile', icon: UserCircle },
            ...(isAdmin ? [{ to: '/admin', label: 'Admin Workspace', icon: ShieldCheck }] : []),
          ].map(({ to, label, icon: Icon }) => (
            <Link
              key={to}
              to={to}
              role="menuitem"
              tabIndex={0}
              aria-current={location.pathname === to ? 'page' : undefined}
              onClick={() => {
                setOpen(false);
                onNavigate();
              }}
              className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm text-zinc-700 outline-none hover:bg-zinc-100 focus-visible:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-800 dark:focus-visible:bg-zinc-800"
            >
              <Icon aria-hidden="true" className="h-4 w-4 text-zinc-500" />
              {label}
            </Link>
          ))}
          <div role="separator" className="my-1 border-t border-zinc-200 dark:border-zinc-700" />
          <button
            type="button"
            role="menuitem"
            tabIndex={0}
            onClick={() => void handleLogout()}
            className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm text-red-700 outline-none hover:bg-red-50 focus-visible:bg-red-50 dark:text-red-300 dark:hover:bg-red-950/40 dark:focus-visible:bg-red-950/40"
          >
            <LogOut aria-hidden="true" className="h-4 w-4" />
            Log out
          </button>
        </div>
      )}
    </div>
  );
}
