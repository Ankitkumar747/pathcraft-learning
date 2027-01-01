import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  BookOpenCheck,
  CheckCircle2,
  ChevronRight,
  CircleDot,
  Compass,
  FileText,
  Flag,
  GraduationCap,
  Layers3,
  LockKeyhole,
  Menu,
  MessageCircle,
  Route,
  Sparkles,
  Target,
  X,
} from 'lucide-react';
import { AppearanceControl } from '../components/AppearanceControl';
import { BrandHomeLink } from '../components/BrandHomeLink';
import { SpatialMotionLayer } from '../components/spatial/SpatialMotionLayer';
import { MOTION_VARIANTS, REDUCED_MOTION_QUERY } from '../motion/motion';
import { useAuth } from '../context/AuthContext';
import {
  LANDING_FEATURED_TEMPLATES,
  LANDING_PRODUCT_PREVIEW,
  type LandingProductPreview,
} from '../data/landingRoadmapPreviews';
import { usePageMetadata } from '../utils/pageMetadata';

const learningModes = [
  {
    id: 'skill',
    title: 'Learn a New Skill',
    description:
      'Generate a personalized learning roadmap based on your skill, current knowledge, learning goal, and preferred language.',
    route: '/create-roadmap/skill',
    action: 'Create Skill Roadmap',
    Icon: Compass,
    points: [
      'Personalized skill roadmap',
      'Structured learning stages',
      'Practical examples and exercises',
      'Topic assessments',
    ],
  },
  {
    id: 'academic',
    title: 'Study Your Academic Syllabus',
    description:
      'Transform your academic syllabus into structured units, topics, subtopics, and personalized learning content.',
    route: '/create-roadmap/syllabus',
    action: 'Create Academic Roadmap',
    Icon: GraduationCap,
    points: [
      'PDF or text syllabus input',
      'Structured syllabus extraction',
      'Topic-wise learning',
      'Assessments and revision',
    ],
  },
] as const;

const journeySteps = [
  {
    title: 'Set Your Goal',
    description: 'Choose a skill to learn or provide your academic syllabus.',
    Icon: Target,
  },
  {
    title: 'Generate Your Roadmap',
    description: 'Create a structured learning path with the existing AI-powered tools.',
    Icon: Route,
  },
  {
    title: 'Learn and Practice',
    description: 'Study explanations, examples, exercises, resources, and get contextual help.',
    Icon: BookOpenCheck,
  },
  {
    title: 'Assess and Progress',
    description: 'Review assessment results and unlock the next eligible learning milestone.',
    Icon: Flag,
  },
] as const;

const platformFeatures = [
  {
    title: 'Personalized Roadmaps',
    description: 'Learning paths shaped around your goal, current knowledge, and preferences.',
    Icon: Compass,
  },
  {
    title: 'Structured Learning Content',
    description: 'Topic-wise and subtopic-wise explanations, examples, exercises, and projects.',
    Icon: Layers3,
  },
  {
    title: 'Topic Assessments',
    description: 'Check understanding with existing AI-generated assessments and server-side grading.',
    Icon: BookOpenCheck,
  },
  {
    title: 'Weak Concept Analysis',
    description: 'Use assessment results to identify concepts that may need another look.',
    Icon: Target,
  },
  {
    title: 'Context-Aware AI Tutor',
    description: 'Get assistance grounded in the learning context you are currently studying.',
    Icon: MessageCircle,
  },
  {
    title: 'Progress Tracking',
    description: 'Follow completed lessons, assessment performance, and eligible milestones.',
    Icon: CheckCircle2,
  },
] as const;

const publicLinks = [
  { label: 'Features', href: '#features' },
  { label: 'How it works', href: '#how-it-works' },
  { label: 'Explore Roadmaps', href: '#templates' },
] as const;

function ProductPreview({ template }: { template: LandingProductPreview | undefined }) {
  const stages = template?.stages ?? [];
  const sampleProgress = stages.length > 0 ? Math.round((1 / stages.length) * 100) : 0;

  return (
    <article
      aria-label="Illustrative roadmap product preview"
      className="landing-product-preview overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900"
    >
      <div className="flex items-center justify-between gap-3 border-b border-zinc-200 px-4 py-3 dark:border-zinc-800 sm:px-5">
        <div className="flex min-w-0 items-center gap-2">
          <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
            <Route className="h-4 w-4" aria-hidden="true" />
          </span>
          <span className="truncate text-xs font-semibold text-zinc-800 dark:text-zinc-100">Roadmap preview</span>
        </div>
        <span className="shrink-0 rounded-full bg-indigo-50 px-2.5 py-1 text-[10px] font-semibold text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
          Illustrative sample
        </span>
      </div>

      <div className="p-4 sm:p-5">
        {template ? (
          <>
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  {template.category} <span aria-hidden="true">·</span> {template.skillLevel}
                </p>
                <h2 className="mt-1 text-base font-semibold leading-6 text-zinc-950 dark:text-white sm:text-lg">
                  {template.title}
                </h2>
              </div>
              <span className="shrink-0 rounded-md border border-zinc-200 px-2 py-1 text-[10px] font-medium text-zinc-600 dark:border-zinc-700 dark:text-zinc-300">
                {template.mode === 'skill' ? 'Skill' : 'Academic'}
              </span>
            </div>

            <div className="mt-5">
              <div className="flex items-center justify-between gap-3 text-[11px]">
                <span className="font-medium text-zinc-700 dark:text-zinc-200">Sample learning progress</span>
                <span className="tabular-nums text-zinc-500 dark:text-zinc-400">
                  {stages.length ? `1 of ${stages.length} shown complete` : 'Progress preview'}
                </span>
              </div>
              <div
                role="img"
                aria-label={`Illustrative sample progress, ${sampleProgress} percent; not real learner account data`}
                className="mt-2 h-2 overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800"
              >
                <div
                  className="landing-preview-progress h-full rounded-full bg-indigo-600 dark:bg-indigo-400"
                  style={{ width: `${sampleProgress}%` }}
                />
              </div>
              <p className="mt-1.5 text-[10px] text-zinc-500 dark:text-zinc-400">
                Example states only — not activity from a learner account.
              </p>
            </div>

            <ol className="mt-4 space-y-2" aria-label="Example ordered roadmap stages">
              {stages.map((stage, index) => {
                const status = index === 0 ? 'Completed' : index === 1 ? 'Current' : 'Locked';
                const Icon = index === 0 ? CheckCircle2 : index === 1 ? CircleDot : LockKeyhole;
                const statusClass =
                  index === 0
                    ? 'text-emerald-700 dark:text-emerald-300'
                    : index === 1
                      ? 'text-indigo-700 dark:text-indigo-300'
                      : 'text-zinc-500 dark:text-zinc-400';

                return (
                  <li
                    key={stage.id}
                    className="landing-preview-stage flex min-w-0 items-center gap-3 rounded-lg border border-zinc-100 px-3 py-2.5 dark:border-zinc-800"
                    data-motion-index={index}
                  >
                    <Icon
                      className={`h-4 w-4 shrink-0 ${statusClass} ${index === 0 ? 'landing-preview-completion' : ''}`}
                      aria-hidden="true"
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-xs font-medium text-zinc-800 dark:text-zinc-100">
                        {stage.title}
                      </span>
                      {stage.topicTitle && (
                        <span className="mt-0.5 block truncate text-[10px] text-zinc-500 dark:text-zinc-400">
                          {stage.topicTitle}
                        </span>
                      )}
                    </span>
                    <span className={`shrink-0 text-[10px] font-medium ${statusClass}`}>{status}</span>
                  </li>
                );
              })}
            </ol>
          </>
        ) : (
          <div className="py-8 text-center">
            <BookOpen className="mx-auto h-7 w-7 text-zinc-400" aria-hidden="true" />
            <p className="mt-2 text-sm font-medium text-zinc-800 dark:text-zinc-100">
              Roadmap previews are not available right now.
            </p>
          </div>
        )}
      </div>
    </article>
  );
}

export function LandingPage() {
  const { user } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const landingPageRef = useRef<HTMLDivElement>(null);
  const previewTemplate = LANDING_PRODUCT_PREVIEW;

  usePageMetadata(
    'PathCraft Learning — Personalized Learning Roadmaps',
    'Turn a skill goal or academic syllabus into a structured learning journey with lessons, assessments, and a context-aware AI Tutor.'
  );

  const closeMobileMenu = () => setMobileMenuOpen(false);

  useEffect(() => {
    const root = landingPageRef.current;
    if (!root || window.matchMedia(REDUCED_MOTION_QUERY).matches || !('IntersectionObserver' in window)) {
      return;
    }

    const targets = root.querySelectorAll<HTMLElement>('[data-landing-reveal]');
    if (targets.length === 0) return;

    root.dataset.landingRevealReady = 'true';
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting || !(entry.target instanceof HTMLElement)) return;
          entry.target.dataset.landingRevealed = 'true';
          observer.unobserve(entry.target);
        });
      },
      { threshold: 0.12, rootMargin: '0px 0px -36px 0px' }
    );

    targets.forEach((target) => observer.observe(target));
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={landingPageRef}
      className={`landing-route ${MOTION_VARIANTS.page} motion-page-scope spatial-motion-enabled relative isolate min-h-screen bg-white text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100`}
    >
      <SpatialMotionLayer />
      <a
        href="#main-content"
        className="sr-only z-[100] rounded-lg bg-white px-3 py-2 text-sm font-semibold text-indigo-700 focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:outline focus:outline-2 focus:outline-indigo-600"
      >
        Skip to main content
      </a>
      <header className="sticky top-0 z-40 border-b border-zinc-200 bg-white/95 backdrop-blur dark:border-zinc-800 dark:bg-zinc-950/95">
        <div className="landing-header-inner mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
          <BrandHomeLink
            to="/"
            className="inline-flex min-w-0 shrink-0 items-center gap-2.5 text-sm font-bold tracking-tight text-zinc-950 dark:text-white sm:text-base"
          >
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white">
              <Compass className="h-4 w-4" aria-hidden="true" />
            </span>
            <span>PathCraft</span>
          </BrandHomeLink>

          <nav className="hidden items-center gap-6 text-sm font-medium text-zinc-600 dark:text-zinc-300 lg:flex" aria-label="Public navigation">
            {publicLinks.map(({ label, href }) => (
              <a key={href} href={href} className="landing-nav-link rounded-md py-2 hover:text-indigo-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 dark:hover:text-indigo-300">
                {label}
              </a>
            ))}
          </nav>

          <div className="landing-header-actions flex shrink-0 items-center gap-2">
            <div className="landing-header-appearance">
              <AppearanceControl collapsed={false} compact />
            </div>
            {user ? (
              <Link
                to="/dashboard"
                data-spatial-magnetic=""
                className={`landing-cta spatial-magnetic ${MOTION_VARIANTS.button.primary} hidden min-h-10 items-center justify-center rounded-lg bg-indigo-600 px-4 text-sm font-semibold text-white  hover:bg-indigo-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 lg:inline-flex`}
              >
                Go to Dashboard
              </Link>
            ) : (
              <div className="hidden items-center gap-2 lg:flex">
                <Link
                  to="/login"
                  className="inline-flex min-h-10 items-center justify-center rounded-lg px-3 text-sm font-medium text-zinc-700 hover:bg-zinc-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 dark:text-zinc-200 dark:hover:bg-zinc-900"
                >
                  Log in
                </Link>
                <Link
                  to="/create-roadmap"
                  data-spatial-magnetic=""
                  className={`landing-cta spatial-magnetic ${MOTION_VARIANTS.button.primary} inline-flex min-h-10 items-center justify-center rounded-lg bg-indigo-600 px-4 text-sm font-semibold text-white  hover:bg-indigo-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600`}
                >
                  Get Started
                </Link>
              </div>
            )}
            <button
              type="button"
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-public-navigation"
              onClick={() => setMobileMenuOpen((open) => !open)}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-zinc-600 hover:bg-zinc-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 dark:text-zinc-200 dark:hover:bg-zinc-900 lg:hidden"
            >
              {mobileMenuOpen ? <X className="h-4 w-4" aria-hidden="true" /> : <Menu className="h-4 w-4" aria-hidden="true" />}
            </button>
          </div>
        </div>

        <nav
          id="mobile-public-navigation"
          aria-label="Mobile public navigation"
          hidden={!mobileMenuOpen}
          className="landing-mobile-navigation border-t border-zinc-200 bg-white px-4 py-3 dark:border-zinc-800 dark:bg-zinc-950 lg:hidden"
        >
            <div className="mx-auto flex max-w-7xl flex-col gap-1">
              {publicLinks.map(({ label, href }) => (
                <a
                  key={href}
                  href={href}
                  onClick={closeMobileMenu}
                  className="min-h-10 rounded-lg px-3 py-2.5 text-sm font-medium text-zinc-700 hover:bg-zinc-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-600 dark:text-zinc-200 dark:hover:bg-zinc-900"
                >
                  {label}
                </a>
              ))}
              <div className="landing-mobile-appearance">
                <AppearanceControl collapsed={false} compact />
              </div>
              <div className="mt-2 grid grid-cols-2 gap-2 border-t border-zinc-200 pt-3 dark:border-zinc-800">
                {user ? (
                  <Link
                    to="/dashboard"
                    onClick={closeMobileMenu}
                    className={`landing-cta ${MOTION_VARIANTS.button.primary} col-span-2 inline-flex min-h-10 items-center justify-center rounded-lg bg-indigo-600 px-3 text-sm font-semibold text-white`}
                  >
                    Go to Dashboard
                  </Link>
                ) : (
                  <>
                    <Link
                      to="/login"
                      onClick={closeMobileMenu}
                      className="inline-flex min-h-10 items-center justify-center rounded-lg border border-zinc-300 px-3 text-sm font-medium dark:border-zinc-700"
                    >
                      Log in
                    </Link>
                    <Link
                      to="/create-roadmap"
                      onClick={closeMobileMenu}
                      className={`landing-cta ${MOTION_VARIANTS.button.primary} inline-flex min-h-10 items-center justify-center rounded-lg bg-indigo-600 px-3 text-sm font-semibold text-white`}
                    >
                      Get Started
                    </Link>
                  </>
                )}
              </div>
            </div>
        </nav>
      </header>

      <main id="main-content" tabIndex={-1} className="relative z-10">
        <section className="landing-hero-gradient border-b border-zinc-200 dark:border-zinc-800">
          <span aria-hidden="true" className="landing-hero-orbit" />
          <span aria-hidden="true" className="landing-hero-orbit landing-hero-orbit-secondary" />
          <span aria-hidden="true" className="landing-hero-particle landing-hero-particle-one" />
          <span aria-hidden="true" className="landing-hero-particle landing-hero-particle-two" />
          <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-12 sm:px-6 sm:py-16 lg:grid-cols-2 lg:gap-14 lg:py-20">
            <div className="max-w-2xl">
              <p className="landing-hero-enter inline-flex items-center gap-2 rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-800 dark:border-indigo-900 dark:bg-indigo-950/50 dark:text-indigo-200" data-motion-index="0">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                AI-Powered Personalized Learning
              </p>
              <h1 className="landing-hero-enter mt-5 text-[clamp(2.25rem,5vw,3.75rem)] font-bold leading-[1.06] tracking-tight text-zinc-950 dark:text-white" data-motion-index="2">
                Your goals.
                <br />
                Your roadmap.
                <br />
                <span className="text-indigo-700 dark:text-indigo-300">Your pace.</span>
              </h1>
              <p className="landing-hero-enter mt-5 max-w-xl text-base leading-7 text-zinc-600 dark:text-zinc-300 sm:text-lg" data-motion-index="4">
                Turn any skill or academic syllabus into a personalized learning journey with structured lessons, assessments, and a context-aware AI Tutor.
              </p>
              <div className="landing-hero-enter mt-7 flex flex-wrap items-center gap-3" data-motion-index="6">
                <Link
                  to="/create-roadmap"
                  data-spatial-magnetic=""
                  className={`landing-cta spatial-magnetic ${MOTION_VARIANTS.button.primary} inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-indigo-600 px-5 text-sm font-semibold text-white  hover:bg-indigo-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600`}
                >
                  Create Your Roadmap
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <a
                  href="#templates"
                  className={`landing-cta ${MOTION_VARIANTS.button.secondary} inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-zinc-300 bg-white px-5 text-sm font-semibold text-zinc-800  hover:bg-zinc-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800`}
                >
                  Explore Templates
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </a>
              </div>
            </div>
            <div className="landing-preview-reveal min-w-0" data-landing-reveal="">
              <ProductPreview template={previewTemplate} />
            </div>
          </div>
        </section>

        <section id="modes" aria-labelledby="modes-title" className="scroll-mt-24 py-12 sm:py-16">
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <div className="landing-scroll-reveal mx-auto mb-8 max-w-2xl text-center" data-landing-reveal="">
              <p className="text-sm font-semibold text-indigo-700 dark:text-indigo-300">Choose a learning mode</p>
              <h2 id="modes-title" className="mt-2 text-2xl font-bold tracking-tight text-zinc-950 dark:text-white sm:text-3xl">
                A path for what you want to learn
              </h2>
              <p className="mt-3 text-sm leading-6 text-zinc-600 dark:text-zinc-400 sm:text-base">
                Start from your own goal. Ready-made templates are another option, not a requirement.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {learningModes.map(({ id, title, description, route, action, Icon, points }, index) => (
                <article
                  key={id}
                  data-landing-reveal=""
                  data-motion-index={index * 2}
                  data-spatial-card="tilt"
                  className="landing-scroll-reveal flex h-full flex-col rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900 sm:p-6"
                >
                  <div className="flex items-start gap-4">
                    <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <h3 className="text-lg font-semibold text-zinc-950 dark:text-white">{title}</h3>
                      <p className="mt-2 text-sm leading-6 text-zinc-600 dark:text-zinc-400">{description}</p>
                    </div>
                  </div>
                  <ul className="mt-5 grid gap-2 sm:grid-cols-2">
                    {points.map((point) => (
                      <li key={point} className="flex items-center gap-2 text-sm text-zinc-700 dark:text-zinc-300">
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-indigo-600 dark:text-indigo-300" aria-hidden="true" />
                        {point}
                      </li>
                    ))}
                  </ul>
                  <Link
                    to={route}
                    className={`landing-cta ${MOTION_VARIANTS.button.primary} mt-6 inline-flex min-h-10 w-fit items-center gap-2 rounded-lg bg-indigo-600 px-4 text-sm font-semibold text-white  hover:bg-indigo-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600`}
                  >
                    {action}
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section id="how-it-works" aria-labelledby="how-it-works-title" className="scroll-mt-24 border-y border-zinc-200 bg-zinc-50 py-12 dark:border-zinc-800 dark:bg-zinc-900/40 sm:py-16">
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <div className="landing-scroll-reveal mx-auto mb-9 max-w-2xl text-center" data-landing-reveal="">
              <p className="text-sm font-semibold text-indigo-700 dark:text-indigo-300">How it works</p>
              <h2 id="how-it-works-title" className="mt-2 text-2xl font-bold tracking-tight text-zinc-950 dark:text-white sm:text-3xl">
                Make steady progress, one step at a time
              </h2>
            </div>
            <ol className="relative grid gap-6 sm:grid-cols-2 lg:grid-cols-4 lg:gap-4">
              <span aria-hidden="true" className="absolute left-[12%] right-[12%] top-5 hidden h-px bg-indigo-200 dark:bg-indigo-900 lg:block" />
              {journeySteps.map(({ title, description, Icon }, index) => (
                <li
                  key={title}
                  data-landing-reveal=""
                  data-motion-index={index * 2}
                  className="landing-scroll-reveal relative flex gap-4 lg:flex-col lg:items-center lg:text-center"
                >
                  <span className="z-10 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-indigo-200 bg-white text-indigo-700 dark:border-indigo-900 dark:bg-zinc-950 dark:text-indigo-300">
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0 lg:pt-1">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-indigo-700 dark:text-indigo-300">
                      Step {index + 1}
                    </p>
                    <h3 className="mt-1 text-sm font-semibold text-zinc-950 dark:text-white">{title}</h3>
                    <p className="mt-1.5 text-sm leading-5 text-zinc-600 dark:text-zinc-400">{description}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section id="features" aria-labelledby="features-title" className="scroll-mt-24 py-12 sm:py-16">
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <div className="landing-scroll-reveal mx-auto mb-8 max-w-2xl text-center" data-landing-reveal="">
              <p className="text-sm font-semibold text-indigo-700 dark:text-indigo-300">Built for meaningful learning</p>
              <h2 id="features-title" className="mt-2 text-2xl font-bold tracking-tight text-zinc-950 dark:text-white sm:text-3xl">
                The tools to learn, practice, and reflect
              </h2>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {platformFeatures.map(({ title, description, Icon }, index) => (
                <article
                  key={title}
                  data-landing-reveal=""
                  data-motion-index={index * 2}
                  data-spatial-card="tilt"
                  className="landing-scroll-reveal rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900"
                >
                  <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <h3 className="mt-4 text-sm font-semibold text-zinc-950 dark:text-white">{title}</h3>
                  <p className="mt-2 text-sm leading-5 text-zinc-600 dark:text-zinc-400">{description}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section id="templates" aria-labelledby="templates-title" className="scroll-mt-24 border-y border-zinc-200 bg-zinc-50 py-12 dark:border-zinc-800 dark:bg-zinc-900/40 sm:py-16">
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <div className="mb-7 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div className="landing-scroll-reveal max-w-2xl" data-landing-reveal="">
                <p className="text-sm font-semibold text-indigo-700 dark:text-indigo-300">Roadmap templates</p>
                <h2 id="templates-title" className="mt-2 text-2xl font-bold tracking-tight text-zinc-950 dark:text-white sm:text-3xl">
                  A few places to start
                </h2>
                <p className="mt-2 text-sm leading-6 text-zinc-600 dark:text-zinc-400">
                  Explore a small selection of bundled skill and academic roadmaps.
                </p>
              </div>
              <Link
                to="/create-roadmap/templates"
                className="inline-flex min-h-10 w-fit shrink-0 items-center gap-2 rounded-lg border border-zinc-300 bg-white px-4 text-sm font-semibold text-zinc-800  hover:bg-zinc-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800"
              >
                Explore All Templates
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>

            {LANDING_FEATURED_TEMPLATES.length > 0 ? (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {LANDING_FEATURED_TEMPLATES.map((template, index) => (
                  <article
                    key={template.id}
                    data-landing-reveal=""
                    data-motion-index={index * 2}
                    data-spatial-card="tilt"
                    className={`landing-template-card ${MOTION_VARIANTS.card.content} landing-scroll-reveal flex min-w-0 flex-col rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900 sm:p-5`}
                  >
                    <div className="flex items-center gap-2 text-xs font-medium text-indigo-700 dark:text-indigo-300">
                      {template.mode === 'skill' ? (
                        <Compass className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      <span>{template.mode === 'skill' ? 'Skill roadmap' : 'Academic syllabus'}</span>
                      <span aria-hidden="true">·</span>
                      <span className="truncate">{template.category}</span>
                    </div>
                    <h3 className="mt-3 text-sm font-semibold leading-5 text-zinc-950 dark:text-white">{template.title}</h3>
                    <p className="mt-2 line-clamp-2 flex-1 text-sm leading-5 text-zinc-600 dark:text-zinc-400">{template.description}</p>
                    <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-zinc-100 pt-3 text-xs text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
                      <span>{template.skillLevel}</span>
                      <span className="inline-flex items-center gap-1">
                        <Layers3 className="h-3.5 w-3.5" aria-hidden="true" />
                        {template.stageCount} {template.mode === 'skill' ? 'stages' : 'units'}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                        {template.topicCount} topics
                      </span>
                    </div>
                    <Link
                      to={`/create-roadmap/templates?mode=${template.mode}&template=${encodeURIComponent(template.id)}`}
                      className="mt-4 inline-flex min-h-9 items-center gap-1.5 text-sm font-semibold text-indigo-700 hover:text-indigo-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 dark:text-indigo-300 dark:hover:text-indigo-200"
                    >
                      Preview roadmap
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                  </article>
                ))}
              </div>
            ) : (
              <div className="rounded-xl border border-zinc-200 bg-white p-6 text-center dark:border-zinc-800 dark:bg-zinc-900">
                <p className="text-sm text-zinc-600 dark:text-zinc-400">
                  Public roadmap previews are not available right now. You can still create a personalized roadmap.
                </p>
                <Link to="/create-roadmap" className="spatial-magnetic mt-4 inline-flex min-h-10 items-center gap-2 rounded-lg bg-indigo-600 px-4 text-sm font-semibold text-white hover:bg-indigo-700">
                  Create Your Roadmap
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
            )}
          </div>
        </section>

        <section className="py-12 sm:py-16">
          <div
            data-landing-reveal=""
            className="landing-scroll-reveal mx-auto flex max-w-7xl flex-col gap-5 rounded-2xl bg-indigo-50 px-5 py-8 dark:bg-indigo-950/40 sm:flex-row sm:items-center sm:justify-between sm:px-8 sm:py-10"
          >
            <div className="max-w-2xl">
              <h2 className="text-xl font-bold tracking-tight text-zinc-950 dark:text-white sm:text-2xl">
                Start learning with a roadmap built for you.
              </h2>
              <p className="mt-2 text-sm leading-6 text-zinc-600 dark:text-zinc-300">
                Choose your goal, generate your personalized learning path, and build knowledge one step at a time.
              </p>
            </div>
            <div className="flex shrink-0 flex-wrap gap-2">
              <Link
                to="/create-roadmap"
                data-spatial-magnetic=""
                className={`landing-cta spatial-magnetic ${MOTION_VARIANTS.button.primary} inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 text-sm font-semibold text-white  hover:bg-indigo-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600`}
              >
                Create Your Roadmap
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <a
                href="#templates"
                className={`landing-cta ${MOTION_VARIANTS.button.secondary} inline-flex min-h-10 items-center justify-center rounded-lg border border-indigo-200 bg-white px-4 text-sm font-semibold text-indigo-800 hover:bg-indigo-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 dark:border-indigo-900 dark:bg-zinc-950 dark:text-indigo-200 dark:hover:bg-indigo-950`}
              >
                Explore Templates
              </a>
            </div>
          </div>
        </section>
      </main>

      <footer className="relative z-10 border-t border-zinc-200 bg-white py-9 dark:border-zinc-800 dark:bg-zinc-950">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 sm:grid-cols-2 sm:px-6 lg:grid-cols-[1.5fr_1fr_1fr]">
          <div
            data-landing-reveal=""
            className="landing-scroll-reveal"
            data-motion-index="0"
          >
            <BrandHomeLink
              to="/"
              className="inline-flex items-center gap-2.5 text-sm font-bold text-zinc-950 dark:text-white"
            >
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-white">
                <Compass className="h-4 w-4" aria-hidden="true" />
              </span>
              PathCraft
            </BrandHomeLink>
            <p className="mt-3 max-w-sm text-sm leading-5 text-zinc-600 dark:text-zinc-400">
              Personalized learning journeys for the skills you want to build and the subjects you want to understand.
            </p>
          </div>
          <div
            data-landing-reveal=""
            className="landing-scroll-reveal"
            data-motion-index="2"
          >
            <h2 className="text-sm font-semibold text-zinc-950 dark:text-white">Platform</h2>
            <ul className="mt-3 space-y-2 text-sm text-zinc-600 dark:text-zinc-400">
              <li><a href="#features" className="hover:text-indigo-700 dark:hover:text-indigo-300">Features</a></li>
              <li><a href="#how-it-works" className="hover:text-indigo-700 dark:hover:text-indigo-300">How it works</a></li>
              <li><a href="#templates" className="hover:text-indigo-700 dark:hover:text-indigo-300">Explore Roadmaps</a></li>
            </ul>
          </div>
          <div
            data-landing-reveal=""
            className="landing-scroll-reveal"
            data-motion-index="4"
          >
            <h2 className="text-sm font-semibold text-zinc-950 dark:text-white">Account</h2>
            <ul className="mt-3 space-y-2 text-sm text-zinc-600 dark:text-zinc-400">
              {user ? (
                <li><Link to="/dashboard" className="hover:text-indigo-700 dark:hover:text-indigo-300">Go to Dashboard</Link></li>
              ) : (
                <>
                  <li><Link to="/login" className="hover:text-indigo-700 dark:hover:text-indigo-300">Log in</Link></li>
                  <li><Link to="/signup" className="hover:text-indigo-700 dark:hover:text-indigo-300">Create account</Link></li>
                </>
              )}
            </ul>
          </div>
        </div>
        <div
          data-landing-reveal=""
          className="landing-scroll-reveal mx-auto mt-8 flex max-w-7xl flex-col gap-2 border-t border-zinc-200 px-4 pt-5 text-xs text-zinc-500 dark:border-zinc-800 dark:text-zinc-400 sm:flex-row sm:items-center sm:justify-between sm:px-6"
        >
          <p>© {new Date().getFullYear()} PathCraft Learning</p>
          <p>Learn at your own pace.</p>
        </div>
      </footer>
    </div>
  );
}
