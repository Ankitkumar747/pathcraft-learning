import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  Circle,
  CircleDot,
  Compass,
  LayoutDashboard,
  Lock,
  LogOut,
  Menu,
  MessageSquare,
  PanelLeftClose,
  PanelLeftOpen,
  PlusCircle,
  UserCircle,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ThemeToggle } from '../components/ThemeToggle';
import { AIAssistantWidget } from '../components/AIAssistantWidget';
import type { Roadmap, Subtopic, Topic } from '../types/models';

interface LearningSidebarContext {
  roadmap: Roadmap;
  topic: Topic;
  subtopics: Subtopic[];
  activeSubtopicId: string | null;
  navigationDisabled: boolean;
  onSelectSubtopic: (subtopic: Subtopic) => void;
}

interface DashboardLayoutProps {
  children: React.ReactNode;
  breadcrumb?: React.ReactNode;
  hideTutorAction?: boolean;
  primaryAction?:
    | React.ReactNode
    | ((actions: { openTutor: () => void; tutorOpen: boolean }) => React.ReactNode);
  learningContext?: LearningSidebarContext;
}

export function DashboardLayout({
  children,
  breadcrumb,
  hideTutorAction = false,
  primaryAction,
  learningContext,
}: DashboardLayoutProps) {
  const { user, profile, logout, resendVerificationEmail, refreshProfile } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [learningOpen, setLearningOpen] = useState(true);
  const [tutorOpen, setTutorOpen] = useState(location.pathname === '/assistant');
  const [verifMessage, setVerifMessage] = useState<string | null>(null);

  const isLearningRoute = /^\/roadmaps\/[^/]+\/topics\/[^/]+(?:\/subtopics\/[^/]+)?$/.test(
    location.pathname
  );
  const isDashboardPage = location.pathname === '/dashboard';
  const showCurrentLearning = isLearningRoute && Boolean(learningContext);
  const showTutorTrigger =
    !isLearningRoute && location.pathname !== '/assistant' && !hideTutorAction;

  useEffect(() => {
    if (location.pathname === '/assistant') setTutorOpen(true);
  }, [location.pathname]);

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

  const closeMobileNavigation = () => setMobileOpen(false);

  const NavContent = () => (
    <div className="flex h-full min-h-0 flex-col">
      <div
        className={`flex min-h-[4.5rem] shrink-0 items-center justify-between gap-2 border-b border-zinc-200 px-4 dark:border-zinc-800 ${
          collapsed ? 'lg:flex-col lg:justify-center lg:gap-0 lg:px-1 lg:py-1' : ''
        }`}
      >
        <Link
          to="/dashboard"
          className="flex min-w-0 items-center gap-3 text-base font-bold tracking-tight text-zinc-950 dark:text-white"
          onClick={closeMobileNavigation}
          title={collapsed ? 'PathCraft Learning Workspace' : undefined}
        >
          <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white">
            <Compass className="h-[18px] w-[18px]" />
          </span>
          <span className={collapsed ? 'lg:hidden' : ''}>
            <span className="block">PathCraft</span>
            <span className="block text-[10px] font-semibold tracking-[0.14em] text-zinc-500 dark:text-zinc-400">
              LEARNING WORKSPACE
            </span>
          </span>
        </Link>
        <button
          type="button"
          onClick={closeMobileNavigation}
          aria-label="Close navigation menu"
          className="shrink-0 rounded-lg p-2 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-white lg:hidden"
        >
          <X className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => setCollapsed((value) => !value)}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          aria-expanded={!collapsed}
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className={`hidden shrink-0 rounded-lg p-2 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-white lg:inline-flex ${
            collapsed ? 'lg:p-1.5' : ''
          }`}
        >
          {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
        </button>
      </div>

      <nav className="shrink-0 space-y-1 px-3 py-5" aria-label="Workspace navigation">
        <p className={`px-3 pb-2 text-xs font-medium text-zinc-400 dark:text-zinc-500 ${collapsed ? 'lg:sr-only' : ''}`}>
          Workspace
        </p>
        {studentNav.map((item) => {
          const Icon = item.icon;
          const active =
            location.pathname === item.to || location.pathname.startsWith(`${item.to}/`);
          return (
            <Link
              key={item.to}
              to={item.to}
              onClick={closeMobileNavigation}
              aria-current={active ? 'page' : undefined}
              title={collapsed ? item.label : undefined}
              className={`flex items-center gap-3 rounded-xl border px-3 py-2.5 text-sm transition-colors ${
                collapsed ? 'lg:justify-center lg:px-2' : ''
              } ${
                active
                  ? 'border-transparent border-l-2 border-l-blue-600 bg-blue-50 font-semibold text-zinc-950 dark:border-l-blue-400 dark:bg-blue-950/40 dark:text-white'
                  : 'border-transparent font-medium text-zinc-600 hover:bg-zinc-100/80 hover:text-zinc-950 dark:text-zinc-400 dark:hover:bg-zinc-900/60 dark:hover:text-zinc-100'
              }`}
            >
              <Icon
                className={`h-4 w-4 shrink-0 ${
                  active ? 'text-blue-600 dark:text-blue-400' : 'text-zinc-400 dark:text-zinc-500'
                }`}
              />
              <span className={collapsed ? 'lg:hidden' : ''}>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      {showCurrentLearning && learningContext && (
        <section className="min-h-0 flex-1 overflow-y-auto overscroll-contain border-t border-zinc-200 px-3 py-4 dark:border-zinc-800">
          <button
            type="button"
            onClick={() => {
              if (collapsed) {
                setCollapsed(false);
                setLearningOpen(true);
              } else {
                setLearningOpen((value) => !value);
              }
            }}
            aria-expanded={learningOpen}
            className={`flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-zinc-500 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-900 ${
              collapsed ? 'lg:justify-center lg:px-2' : ''
            }`}
            title={collapsed ? 'Current Learning' : undefined}
          >
            <BookOpen className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className={collapsed ? 'lg:hidden' : ''}>Current Learning</span>
            <ChevronDown
              className={`ml-auto h-3.5 w-3.5 transition-transform ${
                learningOpen ? '' : '-rotate-90'
              } ${collapsed ? 'lg:hidden' : ''}`}
            />
          </button>
          {learningOpen && (
            <div className={collapsed ? 'lg:hidden' : ''}>
              <Link
                to={`/roadmaps/${learningContext.roadmap.id}`}
                onClick={closeMobileNavigation}
                className="mt-2 inline-flex items-center gap-2 px-3 py-2 text-xs font-medium text-zinc-500 hover:text-blue-700 dark:text-zinc-400 dark:hover:text-blue-300"
              >
                <ArrowLeft className="h-3.5 w-3.5 shrink-0" />
                Back to Roadmap
              </Link>
              <h2 className="px-3 pt-2 text-sm font-semibold leading-5 text-zinc-900 dark:text-zinc-100">
                {learningContext.topic.title}
              </h2>
              <div className="px-3 pt-3">
                <div className="mb-1.5 flex items-center justify-between gap-2 text-[11px] text-zinc-500 dark:text-zinc-400">
                  <span>Subtopics</span>
                  <span>
                    {learningContext.subtopics.filter((item) => item.status === 'completed').length}/
                    {learningContext.subtopics.length} complete
                  </span>
                </div>
                <div
                  role="progressbar"
                  aria-label="Subtopic completion"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={
                    learningContext.subtopics.length
                      ? Math.round(
                          (learningContext.subtopics.filter((item) => item.status === 'completed')
                            .length /
                            learningContext.subtopics.length) *
                            100
                        )
                      : 0
                  }
                  className="h-1 overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800"
                >
                  <div
                    className="h-full rounded-full bg-blue-600 transition-[width]"
                    style={{
                      width: `${
                        learningContext.subtopics.length
                          ? Math.round(
                              (learningContext.subtopics.filter(
                                (item) => item.status === 'completed'
                              ).length /
                                learningContext.subtopics.length) *
                                100
                            )
                          : 0
                      }%`,
                    }}
                  />
                </div>
              </div>
              <nav className="mt-3 grid gap-0.5" aria-label="Subtopic navigation">
                {learningContext.subtopics.map((subtopic) => {
                  const isCurrent = subtopic.id === learningContext.activeSubtopicId;
                  const isCompleted = subtopic.status === 'completed';
                  const isLocked = learningContext.topic.status === 'locked';
                  const StateIcon = isLocked
                    ? Lock
                    : isCompleted
                      ? CheckCircle2
                      : isCurrent
                        ? CircleDot
                        : Circle;
                  return (
                    <button
                      key={subtopic.id}
                      type="button"
                      disabled={isLocked || learningContext.navigationDisabled}
                      onClick={() => {
                        learningContext.onSelectSubtopic(subtopic);
                        closeMobileNavigation();
                      }}
                      aria-label={`${isLocked ? 'Locked' : isCompleted ? 'Completed' : isCurrent ? 'Current' : 'Available'} subtopic: ${subtopic.title}`}
                      aria-current={isCurrent ? 'step' : undefined}
                      title={collapsed ? subtopic.title : undefined}
                      className={`flex min-w-0 items-start gap-2.5 rounded-lg px-3 py-2 text-left text-xs leading-5 transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
                        collapsed ? 'lg:justify-center lg:px-2' : ''
                      } ${
                        isCurrent
                          ? 'bg-blue-50 font-semibold text-blue-800 dark:bg-blue-950/40 dark:text-blue-200'
                          : 'text-zinc-600 hover:bg-zinc-100 hover:text-zinc-950 dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-zinc-100'
                      }`}
                    >
                      <StateIcon
                        aria-hidden="true"
                        className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${
                          isCompleted
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : isCurrent
                              ? 'text-blue-600 dark:text-blue-400'
                              : 'text-zinc-400 dark:text-zinc-500'
                        }`}
                      />
                      <span className={`min-w-0 whitespace-normal break-words ${collapsed ? 'lg:hidden' : ''}`}>
                        {subtopic.title}
                      </span>
                    </button>
                  );
                })}
              </nav>
            </div>
          )}
        </section>
      )}

      <div className="mt-auto shrink-0 space-y-3 border-t border-zinc-200/80 p-3.5 dark:border-zinc-800/80">
        <div className={`flex items-center justify-between gap-2 px-1.5 ${collapsed ? 'lg:justify-center' : ''}`}>
          <div className={`flex min-w-0 items-center gap-2.5 ${collapsed ? 'lg:justify-center' : ''}`}>
            <span
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-zinc-900 text-xs font-semibold text-white dark:bg-zinc-100 dark:text-zinc-900"
              aria-label={`Signed in as ${displayName}`}
            >
              {profile?.photoURL || user?.photoURL ? (
                <img
                  src={profile?.photoURL || user?.photoURL || undefined}
                  alt=""
                  className="h-full w-full rounded-full object-cover"
                />
              ) : (
                initials
              )}
            </span>
            <div className={`min-w-0 ${collapsed ? 'lg:hidden' : ''}`}>
              <p className="truncate text-sm font-medium text-zinc-900 dark:text-zinc-100">{displayName}</p>
              <p className="truncate text-xs text-zinc-500 dark:text-zinc-400">{user?.email}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void handleLogout()}
            title="Sign out"
            aria-label="Sign out"
            className={`shrink-0 rounded-lg p-2 text-zinc-400 hover:bg-zinc-100 hover:text-red-600 dark:text-zinc-500 dark:hover:bg-zinc-900 dark:hover:text-red-400 ${
              collapsed ? 'lg:hidden' : ''
            }`}
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
        <div className={`flex items-center gap-2 ${collapsed ? 'lg:flex-col' : ''}`}>
          <ThemeToggle
            className={`w-full justify-center ${collapsed ? 'lg:px-2' : ''}`}
            compact={collapsed}
          />
          {collapsed && (
            <button
              type="button"
              onClick={() => void handleLogout()}
              title="Sign out"
              aria-label="Sign out"
              className="hidden rounded-lg p-2 text-zinc-400 hover:bg-zinc-100 hover:text-red-600 dark:text-zinc-500 dark:hover:bg-zinc-900 dark:hover:text-red-400 lg:inline-flex"
            >
              <LogOut className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );

  const renderedPrimaryAction =
    typeof primaryAction === 'function'
      ? primaryAction({ openTutor: () => setTutorOpen(true), tutorOpen })
      : primaryAction;

  return (
    <div className="workspace-background flex h-dvh flex-col overflow-hidden bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100 lg:flex-row">
      <a
        href="#main-content"
        className="sr-only fixed left-4 top-4 z-[100] rounded-lg bg-white px-4 py-2 text-sm font-semibold text-blue-700 shadow-lg focus:not-sr-only dark:bg-zinc-900 dark:text-blue-300"
      >
        Skip to main content
      </a>

      {mobileOpen && (
        <button
          type="button"
          className="fixed inset-0 z-50 cursor-default bg-slate-950/45 lg:hidden"
          onClick={closeMobileNavigation}
          aria-label="Close navigation menu"
        />
      )}

      <aside
        className={`${
          mobileOpen
            ? 'fixed inset-y-0 left-0 z-[60] flex w-72 max-w-[85vw]'
            : 'hidden'
        } h-dvh shrink-0 flex-col overflow-hidden border-r border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950 lg:static lg:inset-auto lg:z-auto lg:flex lg:max-w-none ${
          collapsed ? 'lg:w-[68px]' : 'lg:w-[272px]'
        }`}
      >
        <NavContent />
      </aside>

      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        <header className="z-30 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-zinc-200 bg-white/90 px-3 backdrop-blur-xl dark:border-zinc-800 dark:bg-zinc-950/90 sm:px-5 lg:px-7">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileOpen((value) => !value)}
              aria-expanded={mobileOpen}
              aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
              className="-ml-1 rounded-lg p-2 text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            {showCurrentLearning && learningContext ? (
              <>
                <Link
                  to={`/roadmaps/${learningContext.roadmap.id}`}
                  className="inline-flex shrink-0 items-center gap-1.5 text-xs font-medium text-zinc-500 hover:text-blue-700 dark:text-zinc-400 dark:hover:text-blue-300"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Back to Roadmap</span>
                  <span className="sm:hidden">Roadmap</span>
                </Link>
                <span aria-hidden="true" className="text-zinc-300 dark:text-zinc-700">/</span>
                <nav aria-label="Breadcrumb" className="min-w-0 truncate text-xs font-medium text-zinc-600 dark:text-zinc-300 sm:text-sm">
                  <span className="hidden md:inline">{learningContext.roadmap.title} / </span>
                  <span>{learningContext.topic.title}</span>
                  {learningContext.activeSubtopicId && (
                    <>
                      <span className="mx-1 text-zinc-400">/</span>
                      <span className="text-zinc-500 dark:text-zinc-400">
                        {learningContext.subtopics.find(
                          (item) => item.id === learningContext.activeSubtopicId
                        )?.title}
                      </span>
                    </>
                  )}
                </nav>
              </>
            ) : (
              <div className="min-w-0 truncate text-xs font-semibold text-zinc-600 dark:text-zinc-300 sm:text-sm">
                {breadcrumb || 'Student Workspace'}
              </div>
            )}
          </div>
          <div className="flex shrink-0 items-center gap-1 sm:gap-2">
            {renderedPrimaryAction}
            {showTutorTrigger && user && (
              <button
                type="button"
                onClick={() => setTutorOpen(true)}
                aria-label="Ask the AI Tutor"
                aria-expanded={tutorOpen}
                className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-medium text-blue-700 transition-colors hover:bg-blue-50 dark:text-blue-300 dark:hover:bg-blue-950/40"
              >
                <MessageSquare className="h-4 w-4" aria-hidden="true" />
                <span className="hidden sm:inline">Ask AI Tutor</span>
              </button>
            )}
          </div>
        </header>

        {user && !user.emailVerified && (
          <div className="border-b border-amber-200 bg-amber-50 px-4 py-3 dark:border-amber-800 dark:bg-amber-950/40 sm:px-8">
            <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-amber-900 dark:text-amber-200">
                Your email address ({user.email}) is not verified yet. You can use your roadmaps now, but verifying your email helps secure your account.
                {verifMessage ? ` ${verifMessage}` : ''}
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleResend()}
                  className="rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-medium text-amber-900 hover:bg-amber-100 dark:border-amber-700 dark:bg-zinc-900 dark:text-amber-200 dark:hover:bg-amber-900/50"
                >
                  Resend Email
                </button>
                <button
                  type="button"
                  onClick={() => void refreshProfile()}
                  className="rounded-lg bg-amber-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-amber-800"
                >
                  I Have Verified
                </button>
              </div>
            </div>
          </div>
        )}

        <main
          id="main-content"
          className={`mx-auto min-h-0 w-full max-w-[1440px] flex-1 overflow-y-auto overscroll-contain ${
            isDashboardPage
              ? 'px-4 py-4 sm:px-5 lg:px-6'
              : `px-4 py-7 sm:px-6 lg:px-9 ${showCurrentLearning ? 'py-6 sm:py-7' : ''}`
          }`}
        >
          {children}
        </main>
      </div>

      {user && (
        <AIAssistantWidget
          open={tutorOpen}
          onOpenChange={setTutorOpen}
          context={
            showCurrentLearning && learningContext
              ? {
                  roadmapId: learningContext.roadmap.id,
                  topicId: learningContext.topic.id,
                  topicTitle: learningContext.topic.title,
                  subtopicTitle:
                    learningContext.subtopics.find(
                      (item) => item.id === learningContext.activeSubtopicId
                    )?.title || '',
                }
              : undefined
          }
        />
      )}
    </div>
  );
}
