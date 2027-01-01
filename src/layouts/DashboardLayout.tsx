import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  Calendar,
  Compass,
  CirclePlus,
  LayoutDashboard,
  Map as MapIcon,
  Menu,
  MessageSquare,
  PanelLeftClose,
  PanelLeftOpen,
  Sparkles,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { AppearanceControl } from '../components/AppearanceControl';
import { AIAssistantWidget } from '../components/AIAssistantWidget';
import { BrandHomeLink } from '../components/BrandHomeLink';
import { GlobalNavbar } from '../components/GlobalNavbar';
import { LearnerAccountMenu } from '../components/LearnerAccountMenu';
import { SpatialMotionLayer } from '../components/spatial/SpatialMotionLayer';
import type { Roadmap, Subtopic, Topic } from '../types/models';
import { resolveRouteNavigation } from '../utils/routeNavigation';

interface LearningSidebarContext {
  roadmap: Roadmap;
  topic: Topic;
  subtopics: Subtopic[];
  activeSubtopicId: string | null;
}

interface DashboardLayoutProps {
  children: React.ReactNode;
  breadcrumb?: React.ReactNode;
  hideTutorAction?: boolean;
  examHeader?: React.ReactNode;
  navigationGuard?: (target: string) => boolean;
  fullHeightContent?: boolean;
  disableTutorWidget?: boolean;
  examMode?: boolean;
  primaryAction?:
    | React.ReactNode
    | ((
        actions: {
          openTutor: () => void;
          tutorOpen: boolean;
          focusMode: boolean;
          toggleFocusMode: () => void;
          learningPanelOpen: boolean;
          toggleLearningPanel: () => void;
        }
      ) => React.ReactNode);
  learningContext?: LearningSidebarContext;
  learningPanel?: React.ReactNode;
  learningPanelOpen?: boolean;
  onLearningPanelOpenChange?: (open: boolean) => void;
}

export function AppShell({
  children,
  breadcrumb,
  hideTutorAction = false,
  examHeader,
  navigationGuard,
  fullHeightContent = false,
  disableTutorWidget = false,
  examMode = false,
  primaryAction,
  learningContext,
  learningPanel,
  learningPanelOpen: controlledLearningPanelOpen,
  onLearningPanelOpenChange,
}: DashboardLayoutProps) {
  const { user } = useAuth();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [internalLearningPanelOpen, setInternalLearningPanelOpen] = useState(false);
  const [focusMode, setFocusMode] = useState(false);
  const [tutorOpen, setTutorOpen] = useState(location.pathname === '/assistant');
  const previousLayoutRef = useRef<{ collapsed: boolean; learningPanelOpen: boolean } | null>(null);

  const isLearningRoute = /^\/roadmaps\/[^/]+\/topics\/[^/]+(?:\/subtopics\/[^/]+|\/assessment)?$/.test(
    location.pathname
  );
  const learningPanelOpen = controlledLearningPanelOpen ?? internalLearningPanelOpen;
  const setLearningPanelOpen = (open: boolean) => {
    if (onLearningPanelOpenChange) onLearningPanelOpenChange(open);
    else setInternalLearningPanelOpen(open);
  };
  const isDashboardPage = location.pathname === '/dashboard';
  const showRoadmapList =
    isDashboardPage && new URLSearchParams(location.search).get('view') === 'roadmaps';
  const showWorkspaceGradient =
    (isDashboardPage && !showRoadmapList) ||
    /^\/create-roadmap(?:\/|$)/.test(location.pathname);
  const showCurrentLearning = isLearningRoute && Boolean(learningContext);
  const learningPanelVisible =
    showCurrentLearning && Boolean(learningPanel) && learningPanelOpen && !focusMode && !tutorOpen;
  const contextualTutorVisible = !examMode && showCurrentLearning && tutorOpen && !focusMode;
  const hasLearningWorkspace = isLearningRoute && Boolean(learningPanel);
  const spatialMotionEnabled = !examMode && !isLearningRoute;
  const showTutorTrigger =
    !examMode && !isLearningRoute && location.pathname !== '/assistant' && !hideTutorAction;
  const activeSubtopicTitle =
    learningContext?.subtopics.find((item) => item.id === learningContext.activeSubtopicId)?.title || null;
  const routeNavigation = resolveRouteNavigation(
    location,
    breadcrumb,
    learningContext
      ? {
          roadmap: learningContext.roadmap,
          topic: learningContext.topic,
          activeSubtopicTitle,
        }
      : undefined
  );

  useEffect(() => {
    if (location.pathname === '/assistant') setTutorOpen(true);
    else setTutorOpen(false);
  }, [location.pathname, isLearningRoute]);

  useEffect(() => {
    if (!examMode) return;
    setMobileOpen(false);
    setTutorOpen(false);
  }, [examMode]);

  useEffect(() => {
    if (!learningPanelVisible) return;
    const handlePanelKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      if (onLearningPanelOpenChange) onLearningPanelOpenChange(false);
      else setInternalLearningPanelOpen(false);
    };
    window.addEventListener('keydown', handlePanelKeyDown);
    return () => window.removeEventListener('keydown', handlePanelKeyDown);
  }, [learningPanelVisible, onLearningPanelOpenChange]);

  useEffect(() => {
    if (isLearningRoute || !focusMode) return;
    setFocusMode(false);
    const previousLayout = previousLayoutRef.current;
    if (previousLayout) {
      setCollapsed(previousLayout.collapsed);
      setLearningPanelOpen(previousLayout.learningPanelOpen);
      previousLayoutRef.current = null;
    }
  }, [focusMode, isLearningRoute]);

  const toggleFocusMode = () => {
    if (focusMode) {
      setFocusMode(false);
      const previousLayout = previousLayoutRef.current;
      if (previousLayout) {
        setCollapsed(previousLayout.collapsed);
        setLearningPanelOpen(previousLayout.learningPanelOpen);
        previousLayoutRef.current = null;
      }
      return;
    }

    previousLayoutRef.current = { collapsed, learningPanelOpen };
    setFocusMode(true);
    setCollapsed(true);
    setLearningPanelOpen(false);
  };

  const toggleLearningPanel = () => setLearningPanelOpen(!learningPanelOpen);

  const studentNav = [
    { label: 'Dashboard', to: '/dashboard', icon: LayoutDashboard },
    { label: 'My Roadmaps', to: '/dashboard?view=roadmaps', icon: MapIcon },
    { label: 'Study Planner', to: '/study-planner', icon: Calendar },
    { label: 'Create Roadmap', to: '/create-roadmap', icon: CirclePlus },
    { label: 'AI Tutor', to: '/assistant', icon: Sparkles },
  ];

  const closeMobileNavigation = () => setMobileOpen(false);

  const NavContent = () => (
    <div className="flex h-full min-h-0 flex-col">
      <div
        className={`flex min-h-[4.5rem] shrink-0 items-center justify-between gap-2 border-b border-zinc-200 px-4 dark:border-zinc-800 ${
          collapsed ? 'lg:flex-col lg:justify-center lg:gap-0 lg:px-1 lg:py-1' : ''
        }`}
      >
        <BrandHomeLink
          to="/dashboard"
          className="flex min-w-0 items-center gap-3 text-base font-bold tracking-tight text-zinc-950 dark:text-white"
          onClick={closeMobileNavigation}
          title={collapsed ? 'PathCraft Learning Workspace' : undefined}
        >
          <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white  group-hover:bg-blue-700">
            <Compass className="h-[18px] w-[18px]" aria-hidden="true" />
          </span>
          <span data-sidebar-label>
            <span className="block">PathCraft</span>
            <span className="block text-[10px] font-semibold tracking-[0.14em] text-zinc-500 dark:text-zinc-400">
              PERSONALIZED LEARNING
            </span>
          </span>
        </BrandHomeLink>
        <button
          type="button"
          onClick={closeMobileNavigation}
          aria-label="Close navigation menu"
          className="shrink-0 rounded-lg p-2 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-white lg:hidden"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <nav className="shrink-0 space-y-1 px-3 py-5" aria-label="Workspace navigation">
        <p className={`px-3 pb-2 text-xs font-medium text-zinc-400 dark:text-zinc-500 ${collapsed ? 'lg:sr-only' : ''}`}>
          Workspace
        </p>
        {studentNav.map((item) => {
          const Icon = item.icon;
          const active =
            item.to === '/dashboard'
              ? location.pathname === item.to && !showRoadmapList
              : item.to === '/dashboard?view=roadmaps'
                ? showRoadmapList || /^\/roadmaps(?:\/|$)/.test(location.pathname)
                : location.pathname === item.to || location.pathname.startsWith(`${item.to}/`);
          return (
            <Link
              key={item.to}
              to={item.to}
              onClick={closeMobileNavigation}
              aria-current={active ? 'page' : undefined}
              aria-label={collapsed ? item.label : undefined}
              data-tooltip={collapsed ? item.label : undefined}
              className={`flex items-center gap-3 rounded-xl border px-3 py-2.5 text-sm  ${
                collapsed ? 'lg:justify-center lg:gap-0 lg:px-2' : ''
              } ${
                active
                  ? 'border-transparent border-l-2 border-l-blue-600 bg-blue-50 font-semibold text-zinc-950 dark:border-l-blue-400 dark:bg-blue-950/40 dark:text-white'
                  : 'border-transparent font-medium text-zinc-600 hover:bg-zinc-100/80 hover:text-zinc-950 dark:text-zinc-400 dark:hover:bg-zinc-900/60 dark:hover:text-zinc-100'
              }`}
            >
              <Icon
                aria-hidden="true"
                className={`h-4 w-4 shrink-0 ${
                  active ? 'text-blue-600 dark:text-blue-400' : 'text-zinc-400 dark:text-zinc-500'
                }`}
              />
              <span data-sidebar-label>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="mt-auto shrink-0 space-y-3 border-t border-zinc-200/80 p-3.5 dark:border-zinc-800/80">
        <AppearanceControl collapsed={collapsed} />
        <div className="border-t border-zinc-200/80 pt-3 dark:border-zinc-800/80">
          <LearnerAccountMenu collapsed={collapsed} onNavigate={closeMobileNavigation} />
        </div>
      </div>
    </div>
  );

  const renderedPrimaryAction =
    typeof primaryAction === 'function'
      ? primaryAction({
          openTutor: () => setTutorOpen(true),
          tutorOpen,
          focusMode,
          toggleFocusMode,
          learningPanelOpen,
          toggleLearningPanel,
        })
      : primaryAction;

  return (
    <div
      data-learning-panel-open={learningPanelVisible ? 'true' : 'false'}
      data-focus-mode={focusMode ? 'true' : 'false'}
      data-exam-mode={examMode ? 'true' : 'false'}
      onClickCapture={(event) => {
        if (!navigationGuard) return;
        const anchor = (event.target as HTMLElement | null)?.closest<HTMLAnchorElement>('a[href]');
        if (!anchor || anchor.target === '_blank') return;
        const target = anchor.getAttribute('href');
        if (!target || target.startsWith('#')) return;
        if (!navigationGuard(target)) event.preventDefault();
      }}
      className={`workspace-background motion-page-scope relative isolate flex h-dvh flex-col overflow-hidden bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100 lg:flex-row ${
        spatialMotionEnabled ? 'spatial-motion-enabled' : ''
      }`}
    >
      <SpatialMotionLayer key={spatialMotionEnabled ? 'ambient' : 'interaction'} ambient={spatialMotionEnabled} />
      <a
        href="#main-content"
        className="sr-only fixed left-4 top-4 z-[100] rounded-lg bg-white px-4 py-2 text-sm font-semibold text-blue-700 shadow-lg focus:not-sr-only dark:bg-zinc-900 dark:text-blue-300"
      >
        Skip to main content
      </a>

      {!examMode && mobileOpen && (
        <button
          type="button"
          className="workspace-drawer-backdrop fixed inset-0 z-50 cursor-default bg-slate-950/45 lg:hidden"
          onClick={closeMobileNavigation}
          aria-label="Close navigation menu"
        />
      )}

      {!examMode && (
        <aside
          data-sidebar-collapsed={collapsed ? 'true' : 'false'}
          className={`${
            mobileOpen
              ? 'workspace-mobile-drawer fixed inset-y-0 left-0 z-[60] flex w-72 max-w-[85vw]'
              : 'hidden'
          } relative z-10 h-dvh shrink-0 flex-col overflow-visible border-r border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950 lg:relative lg:z-40 lg:flex lg:max-w-none ${
            collapsed ? 'lg:w-[68px]' : 'lg:w-64'
          }`}
        >
          <NavContent />
        </aside>
      )}

      <div className="relative z-10 flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        {!examMode && (
          <GlobalNavbar
          backTo={routeNavigation.backTo}
          backLabel={routeNavigation.backLabel}
          backIconOnly={routeNavigation.backIconOnly}
          breadcrumbs={routeNavigation.breadcrumbs}
          navigationControl={
            <>
              <button
                type="button"
                onClick={() => setCollapsed((value) => !value)}
                aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                aria-expanded={!collapsed}
                title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                className="hidden rounded-lg p-2 text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800 lg:inline-flex"
              >
                {collapsed ? (
                  <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
              <button
                type="button"
                onClick={() => setMobileOpen((value) => !value)}
                aria-expanded={mobileOpen}
                aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
                className="-ml-1 rounded-lg p-2 text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800 lg:hidden"
              >
                <Menu className="h-5 w-5" aria-hidden="true" />
              </button>
            </>
          }
          actions={
            <>
              {renderedPrimaryAction}
              {showTutorTrigger && user && (
                <button
                  type="button"
                  onClick={() => setTutorOpen(true)}
                  aria-label="Ask the AI Tutor"
                  aria-expanded={tutorOpen}
                  className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-medium text-blue-700  hover:bg-blue-50 dark:text-blue-300 dark:hover:bg-blue-950/40"
                >
                  <MessageSquare className="h-4 w-4" aria-hidden="true" />
                  <span className="hidden sm:inline">Ask AI Tutor</span>
                </button>
              )}
            </>
          }
          />
        )}

        <main
          id="main-content"
          className={`min-h-0 min-w-0 w-full flex-1 ${showWorkspaceGradient ? 'workspace-gradient' : ''} ${
            fullHeightContent
              ? 'overflow-hidden p-0'
              : examMode
              ? 'learning-main-shell overflow-hidden p-0'
              : hasLearningWorkspace
              ? 'learning-main-shell px-3 sm:px-4 lg:px-5'
              : `mx-auto max-w-[1440px] overflow-y-auto overscroll-contain ${
                  isDashboardPage ? 'xl:overflow-hidden' : ''
                } ${
                  isDashboardPage
                    ? 'px-4 py-4 sm:px-5 lg:px-6'
                    : 'px-4 py-7 sm:px-6 lg:px-9'
                }`
          }`}
        >
          {fullHeightContent ? (
            <div className="h-full min-h-0 min-w-0 w-full">{children}</div>
          ) : hasLearningWorkspace ? (
            <>
              {examMode && examHeader}
              <div
                className={`learning-workspace-grid ${
                  learningPanelVisible ? 'learning-workspace-grid-with-panel' : ''
                } ${
                  contextualTutorVisible ? 'learning-workspace-grid-with-tutor' : ''
                }`}
              >
                <div id="learning-article-scroll" className="learning-workspace-article">
                  {children}
                </div>
                <button
                  type="button"
                  aria-label={contextualTutorVisible ? 'Close AI Tutor' : 'Close learning panel'}
                  onClick={() => {
                    if (contextualTutorVisible) setTutorOpen(false);
                    else setLearningPanelOpen(false);
                  }}
                  className={`learning-context-backdrop ${
                    learningPanelVisible || contextualTutorVisible ? 'learning-context-backdrop-visible' : ''
                  }`}
                />
                <aside
                  id={contextualTutorVisible ? 'contextual-tutor-panel' : 'learning-context-panel'}
                  aria-label={contextualTutorVisible ? 'AI Tutor' : 'Learning context and lesson navigation'}
                  aria-hidden={!learningPanelVisible && !contextualTutorVisible}
                  className={`learning-context-panel ${
                    learningPanelVisible || contextualTutorVisible ? 'learning-context-panel-visible' : ''
                  } ${
                    contextualTutorVisible ? 'learning-context-tutor-visible' : ''
                  }`}
                >
                  <div className={contextualTutorVisible ? 'hidden' : 'block h-full min-h-0'}>
                    {learningPanel}
                  </div>
                  {!examMode && (
                    <div className={contextualTutorVisible ? 'block h-full min-h-0' : 'hidden'}>
                      <AIAssistantWidget
                        open={tutorOpen}
                        onOpenChange={setTutorOpen}
                        presentation="contextual"
                        context={
                          learningContext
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
                    </div>
                  )}
                </aside>
              </div>
            </>
          ) : (
            children
          )}
        </main>
      </div>

      {user && !examMode && !disableTutorWidget && !showCurrentLearning && (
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

export const DashboardLayout = AppShell;
