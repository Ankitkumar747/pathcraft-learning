import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookOpenCheck,
  CheckCircle2,
  Circle,
  CircleDot,
  Compass,
  FileText,
  GraduationCap,
  Lock,
  MessageSquare,
  PlayCircle,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ThemeToggle } from '../components/ThemeToggle';
import { PREBUILT_ROADMAP_TEMPLATES } from '../data/prebuiltRoadmaps';

interface PreviewSubtopic {
  id: string;
  name: string;
  status: 'done' | 'current' | 'pending';
  why: string;
  summary: string;
  resourceLabel: string;
  practicePrompt: string;
}

interface PreviewModeData {
  label: string;
  title: string;
  meta: string;
  groupLabel: string;
  topicTitle: string;
  progressText: string;
  pct: number;
  nextTopic: string;
  subtopics: PreviewSubtopic[];
}

const PREVIEW_MODES: Record<'skill' | 'academic', PreviewModeData> = {
  skill: {
    label: 'Skill Track',
    title: 'Frontend Development',
    meta: 'Skill Track · Web Development · Beginner',
    groupLabel: 'Stage 1 · Web Foundations',
    topicTitle: 'Semantic HTML5 & Document Structure',
    progressText: '2 of 4 subtopics done',
    pct: 50,
    nextTopic: 'Modern CSS, Flexbox & CSS Grid',
    subtopics: [
      {
        id: 'html-anatomy',
        name: 'HTML5 Document Anatomy',
        status: 'done',
        why: 'Every webpage depends on a valid root structure so browsers parse styles and scripts predictably.',
        summary: 'Learn how <!DOCTYPE html>, <head> metadata, viewport tags, and <body> work together cleanly.',
        resourceLabel: 'MDN Docs · Document Structure Guide',
        practicePrompt: 'Spot the missing viewport tag in a mobile-broken HTML starter file.',
      },
      {
        id: 'semantic-landmarks',
        name: 'Semantic Landmark Elements',
        status: 'done',
        why: 'Screen readers and search engines rely on <header>, <main>, <nav>, and <footer> instead of generic divs.',
        summary: 'Replace nested div wrappers with meaningful HTML5 landmarks for cleaner structure and accessibility.',
        resourceLabel: 'web.dev · Landmarks & Accessibility Walkthrough',
        practicePrompt: 'Convert a 4-section blog layout from plain <div> tags into semantic landmarks.',
      },
      {
        id: 'accessible-forms',
        name: 'Accessible HTML Forms',
        status: 'current',
        why: 'Explicit labels and native validation prevent user drop-off and make every input keyboard-friendly.',
        summary: 'Connect <label for="..."> with inputs, group controls with <fieldset>, and handle native form states.',
        resourceLabel: 'YouTube · Accessible Forms in 10 Minutes',
        practicePrompt: 'Wire a sign-up form with email validation and keyboard-navigable error hints.',
      },
      {
        id: 'images-figures',
        name: 'Accessible Images & Captions',
        status: 'pending',
        why: 'Descriptive alt attributes keep visual content meaningful on slow networks and assistive tech.',
        summary: 'Choose between informative vs decorative alt text and pair media cleanly with <figure> and <figcaption>.',
        resourceLabel: 'MDN Docs · Responsive & Accessible Images',
        practicePrompt: 'Write concise alt text for a product card, chart diagram, and decorative divider.',
      },
    ],
  },
  academic: {
    label: 'Academic Syllabus',
    title: 'Data Structures & Algorithms',
    meta: 'University Syllabus · Computer Science · 5 Units',
    groupLabel: 'Unit 2 · Linear Data Structures',
    topicTitle: 'Stacks, Queues & Applications',
    progressText: '4 of 4 subtopics done',
    pct: 100,
    nextTopic: 'Unit 3: Trees & Binary Search Trees',
    subtopics: [
      {
        id: 'stack-ops',
        name: 'Stack Operations & Overflow',
        status: 'done',
        why: 'Stacks power function call frames, undo history, and balanced parentheses checks in exams and interviews.',
        summary: 'Understand LIFO behavior, push/pop/peek O(1) complexity, and array vs linked-list stack limits.',
        resourceLabel: 'GeeksforGeeks · Stack Implementation Notes',
        practicePrompt: 'Trace stack state across 6 push/pop calls and detect overflow at capacity 4.',
      },
      {
        id: 'infix-postfix',
        name: 'Infix to Postfix Evaluation',
        status: 'done',
        why: 'A classic university exam question that demonstrates operator precedence using a single auxiliary stack.',
        summary: 'Convert algebraic expressions to Reverse Polish Notation and evaluate postfix tokens step by step.',
        resourceLabel: 'YouTube · Infix to Postfix Dry Run',
        practicePrompt: 'Convert A + B * (C - D) into postfix notation using an operator stack.',
      },
      {
        id: 'circular-queues',
        name: 'Circular & Priority Queues',
        status: 'done',
        why: 'Circular buffers eliminate wasted slots in fixed arrays while priority queues drive CPU task scheduling.',
        summary: 'Use modulo wrap-around ((rear + 1) % n) and compare FIFO queues against heap-backed priority queues.',
        resourceLabel: 'MIT OCW · Queues & Scheduling Lecture',
        practicePrompt: 'Calculate front and rear indices after 3 enqueues and 2 dequeues in size-5 ring buffer.',
      },
      {
        id: 'bfs-scheduling',
        name: 'BFS Traversal & Buffering',
        status: 'done',
        why: 'Queues guarantee level-by-level exploration in graphs and fair request buffering in operating systems.',
        summary: 'Apply FIFO queues to Breadth-First Search shortest paths in unweighted trees and graphs.',
        resourceLabel: 'Visualgo · Queue & BFS Trace Guide',
        practicePrompt: 'Write the visit order for a 6-node binary tree using a level-order queue.',
      },
    ],
  },
};

const FEATURED_ROADMAP_IDS = [
  'tpl_skill_frontend',
  'tpl_skill_python',
  'tpl_skill_dsa_career',
  'tpl_skill_genai_llm',
  'tpl_skill_cybersecurity',
  'tpl_skill_system_design',
  'tpl_acad_os',
  'tpl_acad_dbms',
  'tpl_acad_cn',
  'tpl_acad_oops',
  'tpl_acad_se',
  'tpl_acad_ai',
];

export function LandingPage() {
  const { user } = useAuth();
  const [previewMode, setPreviewMode] = useState<'skill' | 'academic'>('skill');
  const [selectedSubtopicId, setSelectedSubtopicId] = useState<string>('accessible-forms');
  const [catalogFilter, setCatalogFilter] = useState<'all' | 'skill' | 'academic'>('all');

  const primaryHref = user ? '/dashboard' : '/signup';
  const primaryLabel = user ? 'Open Dashboard' : 'Get Started';
  const trackCtaHref = user ? '/create-roadmap' : '/signup';

  const activePreview = PREVIEW_MODES[previewMode];
  const activeSubtopic =
    activePreview.subtopics.find((s) => s.id === selectedSubtopicId) ??
    activePreview.subtopics.find((s) => s.status === 'current') ??
    activePreview.subtopics[0];

  const handleModeChange = (mode: 'skill' | 'academic') => {
    setPreviewMode(mode);
    const defaultSub =
      PREVIEW_MODES[mode].subtopics.find((s) => s.status === 'current') ??
      PREVIEW_MODES[mode].subtopics[0];
    setSelectedSubtopicId(defaultSub.id);
  };

  const totalTemplates = PREBUILT_ROADMAP_TEMPLATES.length;
  const skillCount = useMemo(
    () => PREBUILT_ROADMAP_TEMPLATES.filter((t) => t.mode === 'skill').length,
    []
  );
  const academicCount = useMemo(
    () => PREBUILT_ROADMAP_TEMPLATES.filter((t) => t.mode === 'academic').length,
    []
  );

  const visibleTracks = useMemo(() => {
    const featured = FEATURED_ROADMAP_IDS.map((id) =>
      PREBUILT_ROADMAP_TEMPLATES.find((t) => t.id === id)
    ).filter((t): t is NonNullable<typeof t> => Boolean(t));

    if (catalogFilter === 'skill') {
      return PREBUILT_ROADMAP_TEMPLATES.filter((t) => t.mode === 'skill').slice(0, 6);
    }
    if (catalogFilter === 'academic') {
      return PREBUILT_ROADMAP_TEMPLATES.filter((t) => t.mode === 'academic').slice(0, 6);
    }
    return featured.filter((_, i) => i % 2 === 0).slice(0, 6);
  }, [catalogFilter]);

  return (
    <div className="landing-background min-h-screen bg-white dark:bg-black text-zinc-900 dark:text-zinc-100">
      <header className="sticky top-0 z-40 bg-white/80 dark:bg-black/80 backdrop-blur-xl border-b border-zinc-200/80 dark:border-zinc-800/80">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3 sm:gap-6">
          <Link
            to="/"
            className="inline-flex items-center gap-2.5 font-display text-sm sm:text-base font-bold tracking-tight text-zinc-950 dark:text-white whitespace-nowrap shrink-0"
          >
            <span className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white inline-flex items-center justify-center shadow-sm shadow-blue-900/15">
              <Compass className="w-4 h-4" />
            </span>
            <span>PathCraft Learning</span>
          </Link>

          <nav className="hidden lg:flex items-center gap-7 text-sm font-medium text-zinc-600 dark:text-zinc-400">
            <a
              href="#roadmaps"
              className="hover:text-zinc-950 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Roadmaps
            </a>
            <a
              href="#modes"
              className="hover:text-zinc-950 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Two Modes
            </a>
            <a
              href="#flow"
              className="hover:text-zinc-950 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              How It Works
            </a>
            <a
              href="#features"
              className="hover:text-zinc-950 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Features
            </a>
          </nav>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <div className="hidden lg:flex">
              <ThemeToggle />
            </div>
            <Link
              to={primaryHref}
              className="px-2 sm:px-5 py-2.5 text-xs sm:text-sm font-semibold text-white bg-[#0071e3] hover:bg-[#0077ed] rounded-full transition-colors whitespace-nowrap shrink-0"
            >
              {primaryLabel}
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden bg-[#f5f5f7] dark:bg-black border-b border-zinc-200/70 dark:border-zinc-800/80">
        <div className="relative max-w-7xl mx-auto px-6 py-12 lg:py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
            {/* Left Proposition */}
            <div className="lg:col-span-6 flex flex-col">
              <div>
                <p className="text-sm font-semibold text-[#0071e3] dark:text-blue-400 mb-5">
                  Structured roadmaps · Subtopic-by-subtopic study
                </p>

                <h1
                  className="font-display font-bold tracking-tight text-zinc-950 dark:text-white leading-[1.06] mb-5"
                  style={{ fontSize: 'clamp(2.75rem, 5vw, 4.5rem)', textWrap: 'balance' }}
                >
                  Learn any skill or college syllabus{' '}
                  <span className="text-[#0071e3] dark:text-blue-400">
                    without getting lost.
                  </span>
                </h1>

                <p className="text-base sm:text-lg text-zinc-600 dark:text-zinc-400 leading-relaxed mb-8 max-w-xl">
                  Start with {totalTemplates} ready-made roadmaps or upload your university syllabus. Follow clear stage and topic trees, study one focused subtopic at a time, and verify understanding with short topic quizzes.
                </p>

                <div className="flex flex-wrap items-center gap-3.5">
                  <Link
                    to={primaryHref}
                    className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-[#0071e3] hover:bg-[#0077ed] rounded-full transition-colors whitespace-nowrap"
                  >
                    <span>{user ? 'Open My Dashboard' : 'Start Learning Free'}</span>
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                  <a
                    href="#roadmaps"
                    className="inline-flex items-center px-5 py-3 text-sm font-medium text-zinc-800 dark:text-zinc-100 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 hover:border-zinc-500 dark:hover:border-zinc-500 rounded-full transition-colors whitespace-nowrap"
                  >
                    Explore Roadmaps
                  </a>
                  {!user && (
                    <Link
                      to="/login"
                      className="px-3 py-2 text-sm font-medium text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white transition-colors whitespace-nowrap"
                    >
                      Sign In
                    </Link>
                  )}
                </div>
              </div>

              {/* Unboxed Quantitative Scope Strip */}
              <div className="mt-8 pt-5 border-t border-zinc-200 dark:border-zinc-800 grid grid-cols-3 gap-4">
                <div>
                  <p className="font-display text-2xl font-bold text-zinc-950 dark:text-white tabular-nums">
                    {totalTemplates}
                  </p>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
                    Pre-stored skill &amp; syllabus tracks
                  </p>
                </div>
                <div>
                  <p className="font-display text-2xl font-bold text-zinc-950 dark:text-white tabular-nums">
                    3 Levels
                  </p>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
                    Stage or Unit → Topic → Subtopic
                  </p>
                </div>
                <div>
                  <p className="font-display text-2xl font-bold text-zinc-950 dark:text-white tabular-nums">
                    70%+
                  </p>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
                    Topic quiz pass bar to unlock next
                  </p>
                </div>
              </div>
            </div>

            {/* Right Interactive Tree + Subtopic Workspace Preview */}
            <div className="lg:col-span-6 flex">
              <div className="w-full rounded-[28px] border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-xl shadow-zinc-900/5 dark:shadow-black/30 overflow-hidden flex flex-col">
                {/* Preview Header */}
                <div className="px-5 py-3.5 bg-white dark:bg-zinc-900 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-4">
                  <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400 truncate">
                    Interactive Tree Preview — Click any subtopic
                  </span>
                  <div className="inline-flex p-0.5 rounded-lg bg-zinc-100 dark:bg-zinc-800 shrink-0">
                    {(['skill', 'academic'] as const).map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => handleModeChange(mode)}
                        className={`px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                          previewMode === mode
                            ? 'bg-white dark:bg-zinc-950 text-zinc-950 dark:text-white shadow-xs'
                            : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white'
                        }`}
                      >
                        {PREVIEW_MODES[mode].label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Tree Structure Section */}
                <div className="p-5 sm:p-6 space-y-4">
                  <div>
                    <div className="flex items-start justify-between gap-4 mb-3">
                      <div>
                        <p className="text-xs text-zinc-500 dark:text-zinc-400">
                          {activePreview.meta}
                        </p>
                        <h2 className="font-display text-lg font-bold text-zinc-950 dark:text-white mt-0.5">
                          {activePreview.title}
                        </h2>
                      </div>
                      <span className="font-mono text-xs font-semibold text-blue-600 dark:text-blue-400 tabular-nums shrink-0 pt-1">
                        {activePreview.pct}%
                      </span>
                    </div>

                    <div className="w-full h-1.5 rounded-full bg-zinc-200 dark:bg-zinc-800 overflow-hidden mb-5">
                      <div
                        className="h-full bg-blue-600 dark:bg-blue-500 transition-all duration-300"
                        style={{ width: `${activePreview.pct}%` }}
                      />
                    </div>

                    {/* Connected Tree Hierarchy */}
                    <div className="text-xs space-y-2">
                      <div className="flex items-center justify-between text-zinc-600 dark:text-zinc-400 font-medium">
                        <span className="text-blue-600 dark:text-blue-400">
                          {activePreview.groupLabel}
                        </span>
                        <span className="tabular-nums">{activePreview.progressText}</span>
                      </div>

                      <div className="pl-3.5 border-l border-zinc-300 dark:border-zinc-700 space-y-2">
                        <p className="text-sm font-semibold text-zinc-950 dark:text-white">
                          {activePreview.topicTitle}
                        </p>

                        <div className="pl-3.5 border-l border-zinc-200 dark:border-zinc-800 space-y-1">
                          {activePreview.subtopics.map((sub, idx) => {
                            const isSelected = activeSubtopic.id === sub.id;
                            return (
                              <button
                                key={sub.id}
                                type="button"
                                onClick={() => setSelectedSubtopicId(sub.id)}
                                className={`w-full text-left px-3 py-2 rounded-lg flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                                  isSelected
                                    ? 'bg-white dark:bg-zinc-950 border border-blue-200 dark:border-blue-800 text-zinc-950 dark:text-white shadow-xs'
                                    : 'border border-transparent hover:bg-white/70 dark:hover:bg-zinc-950/60 text-zinc-700 dark:text-zinc-300'
                                }`}
                              >
                                <span className="flex items-center gap-2 min-w-0">
                                  {sub.status === 'done' ? (
                                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                                  ) : sub.status === 'current' ? (
                                    <CircleDot className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
                                  ) : (
                                    <Circle className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                                  )}
                                  <span className="truncate font-medium">
                                    {idx + 1}. {sub.name}
                                  </span>
                                </span>
                                <span
                                  className={`shrink-0 text-[11px] font-medium ${
                                    sub.status === 'done'
                                      ? 'text-emerald-600 dark:text-emerald-400'
                                      : sub.status === 'current'
                                      ? 'text-blue-600 dark:text-blue-400'
                                      : 'text-zinc-400'
                                  }`}
                                >
                                  {sub.status === 'done'
                                    ? 'Done'
                                    : sub.status === 'current'
                                    ? 'Active'
                                    : 'Pending'}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Selected Subtopic Inspector */}
                  <div className="pt-4 border-t border-zinc-200 dark:border-zinc-800 space-y-2.5">
                    <div className="flex items-center justify-between gap-3">
                      <p className="text-xs font-semibold text-zinc-950 dark:text-white truncate">
                        Lesson Preview · {activeSubtopic.name}
                      </p>
                      <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400 shrink-0">
                        {activePreview.pct === 100 ? 'Quiz Ready' : 'Quiz unlocks next'}
                      </span>
                    </div>
                    <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
                      <span className="font-medium text-zinc-800 dark:text-zinc-200">Why learn it: </span>
                      {activeSubtopic.why}
                    </p>
                    <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
                      <span className="font-medium text-zinc-800 dark:text-zinc-200">Practice: </span>
                      {activeSubtopic.practicePrompt}
                    </p>
                    <div className="flex items-center justify-between gap-3 pt-1 text-[11px] text-zinc-500 dark:text-zinc-400">
                      <span className="inline-flex items-center gap-1.5 truncate">
                        <PlayCircle className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
                        <span className="truncate">{activeSubtopic.resourceLabel}</span>
                      </span>
                      <span className="inline-flex items-center gap-1.5 shrink-0">
                        {activePreview.pct === 100 ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                        ) : (
                          <Lock className="w-3.5 h-3.5 text-zinc-400" />
                        )}
                        <span className="truncate max-w-[150px]">{activePreview.nextTopic}</span>
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Pre-Stored Roadmaps Library Showcase */}
      <section id="roadmaps" className="max-w-6xl mx-auto px-6 py-12">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-5 mb-8">
          <div className="max-w-xl">
            <p className="text-xs font-medium text-blue-600 dark:text-blue-400 mb-2">
              Pre-Stored Library · Zero Wait Time
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-zinc-950 dark:text-white">
              {totalTemplates} ready-made roadmaps you can start immediately
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <div className="inline-flex p-1 rounded-xl bg-zinc-200/70 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800">
              {(
                [
                  { id: 'all', label: `All (${totalTemplates})` },
                  { id: 'skill', label: `Skill (${skillCount})` },
                  { id: 'academic', label: `Academic (${academicCount})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setCatalogFilter(tab.id)}
                  aria-pressed={catalogFilter === tab.id}
                  className={`px-3.5 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    catalogFilter === tab.id
                      ? 'bg-white dark:bg-zinc-800 text-zinc-950 dark:text-white shadow-xs'
                      : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <Link
              to={trackCtaHref}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-zinc-950 dark:text-white hover:text-blue-600 dark:hover:text-blue-400 transition-colors whitespace-nowrap"
            >
              <span>Browse all {totalTemplates}</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>

        {/* Hairline Architectural Grid (No nested boxy clones) */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-px bg-zinc-200 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-800 rounded-2xl overflow-hidden">
          {visibleTracks.map((tpl) => (
            <div
              key={tpl.id}
              className="bg-white dark:bg-zinc-950 p-6 sm:p-7 flex flex-col justify-between gap-6 hover:bg-zinc-50/80 dark:hover:bg-zinc-900/60 transition-colors"
            >
              <div>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mb-2 tabular-nums">
                  {tpl.mode === 'skill' ? 'Skill Track' : 'Academic Syllabus'}
                  <span aria-hidden="true"> · </span>
                  {tpl.category}
                  <span aria-hidden="true"> · </span>
                  {tpl.stagesOrUnits.length} {tpl.mode === 'skill' ? 'Stages' : 'Units'}
                </p>
                <h3 className="font-display text-lg font-bold text-zinc-950 dark:text-white mb-2">
                  {tpl.title}
                </h3>
                <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed line-clamp-2">
                  {tpl.description}
                </p>
              </div>

              <div className="flex items-center justify-between pt-4 border-t border-zinc-100 dark:border-zinc-900 text-xs">
                <span className="font-mono text-zinc-500 dark:text-zinc-400 tabular-nums">
                  {tpl.topicsCount} topics · ~{tpl.estimatedHours} hrs
                </span>
                <Link
                  to={trackCtaHref}
                  className="inline-flex items-center gap-1 font-semibold text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 transition-colors whitespace-nowrap"
                >
                  <span>Start Track</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Two Learning Modes — Architectural Asymmetric Split */}
      <section
        id="modes"
        className="bg-white dark:bg-zinc-900/40 border-y border-zinc-200 dark:border-zinc-800/80 py-12"
      >
        <div className="max-w-6xl mx-auto px-6">
          <div className="max-w-2xl mb-8">
            <p className="text-xs font-medium text-blue-600 dark:text-blue-400 mb-2">
              Two Learning Modes
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-zinc-950 dark:text-white mb-3">
              Built for career skills and university courses alike
            </h2>
            <p className="text-base text-zinc-600 dark:text-zinc-400 leading-relaxed">
              Whether you are picking up a modern tech stack or preparing for semester exams, PathCraft keeps the hierarchy clear and consistent.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            {/* Skill Mode Column */}
            <div className="lg:col-span-6 p-6 rounded-2xl bg-[#F5F5F7] dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 flex flex-col justify-between gap-6">
              <div>
                <div className="flex items-center justify-between gap-4 mb-5">
                  <span className="inline-flex items-center gap-2.5 text-sm font-semibold text-zinc-950 dark:text-white">
                    <Compass className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                    <span>Skill-Based Roadmaps</span>
                  </span>
                  <span className="text-xs font-mono text-zinc-500 dark:text-zinc-400">
                    Stage → Topic → Subtopic
                  </span>
                </div>
                <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed mb-6">
                  Start from {skillCount} ready-made tracks like Frontend, Python, DSA, Cybersecurity, or Generative AI—or describe any skill and target level to build a fresh path.
                </p>

                <div className="border-t border-zinc-200 dark:border-zinc-800 pt-4 space-y-2.5 text-xs">
                  <div className="flex items-center justify-between text-zinc-800 dark:text-zinc-200 font-medium">
                    <span>01. Foundations Stage</span>
                    <span className="text-zinc-500 dark:text-zinc-400">3 Topics</span>
                  </div>
                  <div className="flex items-center justify-between text-zinc-800 dark:text-zinc-200 font-medium">
                    <span>02. Core Engineering Stage</span>
                    <span className="text-zinc-500 dark:text-zinc-400">4 Topics</span>
                  </div>
                  <div className="flex items-center justify-between text-zinc-800 dark:text-zinc-200 font-medium">
                    <span>03. Projects &amp; Production Stage</span>
                    <span className="text-zinc-500 dark:text-zinc-400">3 Topics</span>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between pt-4 border-t border-zinc-200 dark:border-zinc-800 text-xs text-zinc-600 dark:text-zinc-400">
                <span>Practical code examples &amp; project prompts</span>
                <Link
                  to={user ? '/create-roadmap/skill' : '/signup'}
                  className="font-semibold text-zinc-950 dark:text-white hover:text-blue-600 dark:hover:text-blue-400 transition-colors whitespace-nowrap"
                >
                  Create Skill Path →
                </Link>
              </div>
            </div>

            {/* Academic Mode Column */}
            <div className="lg:col-span-6 p-6 rounded-2xl bg-[#F5F5F7] dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 flex flex-col justify-between gap-6">
              <div>
                <div className="flex items-center justify-between gap-4 mb-5">
                  <span className="inline-flex items-center gap-2.5 text-sm font-semibold text-zinc-950 dark:text-white">
                    <FileText className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                    <span>Academic Syllabus Roadmaps</span>
                  </span>
                  <span className="text-xs font-mono text-zinc-500 dark:text-zinc-400">
                    Unit → Topic → Subtopic
                  </span>
                </div>
                <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed mb-6">
                  Pick from {academicCount} pre-stored university CS subjects or upload your PDF syllabus. Your original Unit numbers, topics, and subtopics stay in exact exam order.
                </p>

                <div className="border-t border-zinc-200 dark:border-zinc-800 pt-4 space-y-2.5 text-xs">
                  <div className="flex items-center justify-between text-zinc-800 dark:text-zinc-200 font-medium">
                    <span>Unit I. Fundamentals &amp; Definitions</span>
                    <span className="text-zinc-500 dark:text-zinc-400">Preserved</span>
                  </div>
                  <div className="flex items-center justify-between text-zinc-800 dark:text-zinc-200 font-medium">
                    <span>Unit II. Core Theory &amp; Algorithms</span>
                    <span className="text-zinc-500 dark:text-zinc-400">Preserved</span>
                  </div>
                  <div className="flex items-center justify-between text-zinc-800 dark:text-zinc-200 font-medium">
                    <span>Unit III. Advanced &amp; Exam Practice</span>
                    <span className="text-zinc-500 dark:text-zinc-400">Preserved</span>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between pt-4 border-t border-zinc-200 dark:border-zinc-800 text-xs text-zinc-600 dark:text-zinc-400">
                <span>Review &amp; edit syllabus before saving</span>
                <Link
                  to={user ? '/create-roadmap/syllabus' : '/signup'}
                  className="font-semibold text-zinc-950 dark:text-white hover:text-blue-600 dark:hover:text-blue-400 transition-colors whitespace-nowrap"
                >
                  Upload Syllabus →
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works — Clean Editorial Hairline Strip */}
      <section id="flow" className="max-w-6xl mx-auto px-6 py-12">
        <div className="max-w-2xl mb-8">
          <p className="text-xs font-medium text-blue-600 dark:text-blue-400 mb-2">
            Simple Daily Routine
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-zinc-950 dark:text-white">
            Four calm steps from first topic to mastery
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border-y border-zinc-200 dark:border-zinc-800 divide-y sm:divide-y-0 sm:divide-x divide-zinc-200 dark:divide-zinc-800">
          {[
            {
              num: '01',
              title: 'Pick or Upload',
              desc: 'Choose from 34 pre-stored roadmaps, set a skill goal, or upload your PDF syllabus.',
            },
            {
              num: '02',
              title: 'Follow the Tree',
              desc: 'Browse stages, topic subgroups, and clickable subtopics in clear learning order.',
            },
            {
              num: '03',
              title: 'Study Subtopics',
              desc: 'Read clear notes, practical code examples, YouTube & official docs links, and practice.',
            },
            {
              num: '04',
              title: 'Pass the Quiz',
              desc: 'Finish every subtopic in a topic and score 70%+ on its short quiz to unlock the next.',
            },
          ].map((step) => (
            <div key={step.num} className="py-8 sm:px-6 first:sm:pl-0 last:sm:pr-0">
              <p className="font-mono text-xs font-semibold text-blue-600 dark:text-blue-400 mb-3 tabular-nums">
                {step.num}
              </p>
              <h3 className="font-display text-base font-bold text-zinc-950 dark:text-white mb-2">
                {step.title}
              </h3>
              <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
                {step.desc}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Core Platform Capabilities — Architectural Matrix */}
      <section
        id="features"
        className="bg-white dark:bg-zinc-900/40 border-t border-zinc-200 dark:border-zinc-800/80 py-12"
      >
        <div className="max-w-6xl mx-auto px-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-5">
              <p className="text-xs font-medium text-blue-600 dark:text-blue-400 mb-2">
                Built for Real Understanding
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-zinc-950 dark:text-white mb-4">
                Focused lessons, not walls of text
              </h2>
              <p className="text-base text-zinc-600 dark:text-zinc-400 leading-relaxed mb-7">
                Instead of dumping an entire chapter onto one long page, PathCraft organizes every subject into clickable subtopics with practical examples, verified external resources, and honest quizzes.
              </p>
              <Link
                to={primaryHref}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-zinc-950 hover:bg-zinc-800 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200 rounded-xl transition-colors whitespace-nowrap"
              >
                <span>{user ? 'Go to Dashboard' : 'Create Free Account'}</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>

            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-px bg-zinc-200 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-800 rounded-2xl overflow-hidden">
              {[
                {
                  icon: BookOpenCheck,
                  title: 'Dedicated Subtopic Pages',
                  desc: 'Every subtopic opens with Overview, Why Learn It, Real-World Uses, Examples, and Quick Practice.',
                },
                {
                  icon: PlayCircle,
                  title: 'YouTube & Docs Links',
                  desc: 'Curated videos and official documentation for each concept—plus one-click refresh if you need simpler links.',
                },
                {
                  icon: MessageSquare,
                  title: 'Topic-Aware AI Tutor',
                  desc: 'Ask questions right inside your active roadmap or subtopic without repeating what you are studying.',
                },
                {
                  icon: GraduationCap,
                  title: 'Revision-Guided Quizzes',
                  desc: 'Failed attempts show clear explanations and weak subtopics to review before you retake the checkpoint.',
                },
              ].map((feat) => {
                const Icon = feat.icon;
                return (
                  <div key={feat.title} className="bg-white dark:bg-zinc-950 p-6">
                    <Icon className="w-5 h-5 text-blue-600 dark:text-blue-400 mb-3.5" />
                    <h3 className="font-display text-base font-bold text-zinc-950 dark:text-white mb-2">
                      {feat.title}
                    </h3>
                    <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
                      {feat.desc}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Quiet Footer */}
      <footer className="border-t border-zinc-200 dark:border-zinc-800/80 bg-[#F5F5F7] dark:bg-black py-10">
        <div className="max-w-6xl mx-auto px-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div>
            <p className="font-display font-bold text-zinc-950 dark:text-white">
              PathCraft Learning
            </p>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
              Structured Skill Tracks &amp; Academic Syllabus Learning
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-6 text-sm text-zinc-600 dark:text-zinc-400">
            <Link to="/login" className="hover:text-zinc-950 dark:hover:text-white transition-colors">
              Sign In
            </Link>
            <Link to="/signup" className="hover:text-zinc-950 dark:hover:text-white transition-colors">
              Create Account
            </Link>
            <ThemeToggle className="sm:hidden" />
          </div>
        </div>
      </footer>
    </div>
  );
}
