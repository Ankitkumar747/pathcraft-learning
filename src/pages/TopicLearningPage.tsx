import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  CircleDot,
  ExternalLink,
  FileText,
  Flag,
  Focus,
  Loader2,
  Lock,
  MessageSquare,
  PanelRight,
  RefreshCw,
  Sparkles,
  Youtube,
} from 'lucide-react';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { useAuth } from '../context/AuthContext';
import { apiClient } from '../services/apiClient';
import { TOPIC_CONTENT_VERSION } from '../constants/studyContent';
import { getPrebuiltSubtopicResources } from '../data/prebuiltRoadmaps';
import {
  ensureTopicSubtopics,
  getRoadmapWithTopics,
  getTopicAttempts,
  getTopicResources,
  markSubtopicCompleted,
  saveSubtopicContent,
  saveTopicResources,
  setActiveSubtopic,
  submitResourceReport,
} from '../services/firestoreService';
import type { LearningResource, Roadmap, Subtopic, Topic } from '../types/models';
import { LoadingSkeleton } from '../components/LoadingSkeleton';
import { LessonFrameworkContent } from '../components/LessonFrameworkContent';
import { LearningContextPanel } from '../components/LearningContextPanel';
import type { LessonSectionNavigationItem } from '../components/LearningContextPanel';
import { isValidHttpUrl } from '../utils/cn';
import { formatFriendlyError } from '../utils/errorFormat';

const QUICK_FEEDBACK_OPTIONS = [
  'Simpler YouTube video',
  'Coding example video',
  'Official docs',
];

export function TopicLearningPage() {
  const { roadmapId, topicId, subtopicId } = useParams<{
    roadmapId: string;
    topicId: string;
    subtopicId?: string;
  }>();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [roadmap, setRoadmap] = useState<Roadmap | null>(null);
  const [topic, setTopic] = useState<Topic | null>(null);
  const [subtopics, setSubtopics] = useState<Subtopic[]>([]);
  const [activeSubtopicId, setActiveSubtopicId] = useState<string | null>(null);

  const [resources, setResources] = useState<LearningResource[]>([]);
  const [weakConcepts, setWeakConcepts] = useState<string[]>([]);
  const [lastScore, setLastScore] = useState<number | undefined>(undefined);

  const [loading, setLoading] = useState(true);
  const [generatingContent, setGeneratingContent] = useState(false);
  const [loadingResources, setLoadingResources] = useState(false);
  const [markingComplete, setMarkingComplete] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cacheNotice, setCacheNotice] = useState<string | null>(null);

  const [openHints, setOpenHints] = useState<Record<number, boolean>>({});
  const [openSolutions, setOpenSolutions] = useState<Record<number, boolean>>({});
  const [showAllResources, setShowAllResources] = useState(false);
  const [learningPanelOpen, setLearningPanelOpen] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(min-width: 1200px)').matches
  );
  const [articleSections, setArticleSections] = useState<LessonSectionNavigationItem[]>([]);
  const [activeArticleSectionId, setActiveArticleSectionId] = useState<string | null>(null);
  const lessonContentRef = useRef<HTMLDivElement | null>(null);

  // Feedback-driven recommendations
  const [feedbackInput, setFeedbackInput] = useState('');
  const [feedbackSuccess, setFeedbackSuccess] = useState<string | null>(null);

  // Resource report modal state
  const [reportTarget, setReportTarget] = useState<LearningResource | null>(null);
  const [reportReason, setReportReason] = useState('Broken or dead link');
  const [reportDetails, setReportDetails] = useState('');
  const [submittingReport, setSubmittingReport] = useState(false);
  const [reportSuccess, setReportSuccess] = useState<string | null>(null);

  const fetchedSubResourcesRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    const breakpoint = window.matchMedia('(min-width: 1200px)');
    const updatePanelForViewport = (event: MediaQueryListEvent | MediaQueryList) => {
      setLearningPanelOpen(event.matches);
    };
    updatePanelForViewport(breakpoint);
    breakpoint.addEventListener('change', updatePanelForViewport);
    return () => breakpoint.removeEventListener('change', updatePanelForViewport);
  }, []);

  useEffect(() => {
    if (!roadmapId || !topicId || !user) return;
    let cancelled = false;
    fetchedSubResourcesRef.current.clear();

    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const [{ roadmap: rm, topics }, savedRes, attempts] = await Promise.all([
          getRoadmapWithTopics(roadmapId),
          getTopicResources(user.uid, topicId),
          getTopicAttempts(user.uid, topicId),
        ]);
        if (cancelled) return;

        const currentTopic = topics.find((t) => t.id === topicId) || null;
        setRoadmap(rm);
        setTopic(currentTopic);
        setResources(savedRes);

        const latestAttempt = attempts[0];
        const latestWeak =
          latestAttempt && !latestAttempt.passed && (latestAttempt.weakConcepts || []).length > 0
            ? latestAttempt.weakConcepts
            : [];
        setWeakConcepts(latestWeak);
        setLastScore(latestAttempt?.score);

        if (rm && currentTopic) {
          const subs = await ensureTopicSubtopics({ userId: user.uid, topic: currentTopic });
          if (!cancelled) {
            setSubtopics(subs);
          }
        }
      } catch (err) {
        if (!cancelled) setError(formatFriendlyError(err, 'Unable to load topic.'));
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, [roadmapId, topicId, user?.uid]);

  useEffect(() => {
    if (subtopics.length === 0) {
      setActiveSubtopicId(null);
      return;
    }

    let chosen: Subtopic | undefined;
    if (subtopicId) {
      chosen = subtopics.find((s) => s.id === subtopicId);
    }
    if (!chosen) {
      chosen =
        subtopics.find((s) => s.status === 'current') ||
        subtopics.find((s) => s.status !== 'completed') ||
        subtopics[0];
    }

    if (chosen) {
      setActiveSubtopicId(chosen.id);
      setCacheNotice(null);
      setOpenHints({});
      setOpenSolutions({});
      setShowAllResources(false);
      setFeedbackSuccess(null);

      if (chosen.status === 'pending' && topic?.status !== 'locked') {
        void setActiveSubtopic(chosen.id, subtopics).then((updated) => {
          setSubtopics(updated);
        });
      }
    }
  }, [subtopicId, subtopics.length, topic?.id]);

  const activeSubtopic = useMemo(() => {
    if (subtopics.length === 0) return null;
    return (
      subtopics.find((s) => s.id === activeSubtopicId) ||
      subtopics.find((s) => s.status === 'current') ||
      subtopics[0]
    );
  }, [subtopics, activeSubtopicId]);
  const subContent = activeSubtopic?.content;

  const activeSubtopicIndex = activeSubtopic
    ? subtopics.findIndex((subtopic) => subtopic.id === activeSubtopic.id)
    : -1;
  const previousSubtopic = activeSubtopicIndex > 0 ? subtopics[activeSubtopicIndex - 1] : null;
  const nextSubtopic =
    activeSubtopicIndex >= 0 && activeSubtopicIndex < subtopics.length - 1
      ? subtopics[activeSubtopicIndex + 1]
      : null;

  const completedSubtopicsCount = useMemo(
    () => subtopics.filter((s) => s.status === 'completed').length,
    [subtopics]
  );

  const allSubtopicsCompleted = useMemo(
    () => subtopics.length > 0 && subtopics.every((s) => s.status === 'completed'),
    [subtopics]
  );

  const assessmentUnlocked = Boolean(
    topic && topic.status !== 'locked' && (topic.status === 'completed' || allSubtopicsCompleted)
  );

  useEffect(() => {
    if (!user || !roadmap || !topic || !activeSubtopic || topic.status === 'locked') return;
    let cancelled = false;

    const contentRequest = {
      roadmapTitle: roadmap.title,
      roadmapMode: roadmap.mode,
      subjectOrSkill: roadmap.subjectOrSkill,
      topicTitle: topic.title,
      subtopicTitle: activeSubtopic.title,
      subtopics: topic.subtopics,
      learningObjectives: topic.learningObjectives,
    };

    const loadSubtopicDetails = async () => {
      if (
        !activeSubtopic.contentCached ||
        !activeSubtopic.content ||
        activeSubtopic.content.contentVersion !== TOPIC_CONTENT_VERSION
      ) {
        setGeneratingContent(true);
        setError(null);
        try {
          const result = await apiClient.generateTopicContent(contentRequest);
          const generated = result.value;
          if (!cancelled) {
            setCacheNotice(
              result.cacheWarning ||
                (result.cacheHit ? 'Loaded saved lesson content; no AI regeneration was needed.' : null)
            );
            await saveSubtopicContent(activeSubtopic.id, generated);
            setSubtopics((prev) =>
              prev.map((s) =>
                s.id === activeSubtopic.id
                  ? {
                      ...s,
                      contentCached: true,
                      content: { ...generated, contentVersion: TOPIC_CONTENT_VERSION },
                    }
                  : s
              )
            );
          }
        } catch (aiErr) {
          if (!cancelled) {
            setError(formatFriendlyError(aiErr, `Unable to load lesson for "${activeSubtopic.title}".`));
          }
        } finally {
          if (!cancelled) setGeneratingContent(false);
        }
      } else {
        void apiClient
          .cacheExistingTopicContent(contentRequest, activeSubtopic.content)
          .then((result) => {
            if (!cancelled) {
              setCacheNotice(
                result.cacheWarning ||
                  (!result.cacheHit ? 'Saved lesson content for future reuse.' : null)
              );
            }
          })
          .catch((cacheError) => {
            console.warn('Existing lesson content could not be cached for future reuse.', cacheError);
            if (!cancelled) {
              setCacheNotice('This result was generated but could not be saved for future reuse.');
            }
          });
      }

      const hasSubSpecificRes = resources.some((r) => r.subtopicId === activeSubtopic.id);
      if (!hasSubSpecificRes && !fetchedSubResourcesRef.current.has(activeSubtopic.id)) {
        fetchedSubResourcesRef.current.add(activeSubtopic.id);
        setLoadingResources(true);
        try {
          const resOut = await apiClient.recommendTopicResources({
            subjectOrSkill: roadmap.subjectOrSkill,
            topicTitle: topic.title,
            subtopicTitle: activeSubtopic.title,
            subtopics: topic.subtopics,
            weakConcepts,
            lastScore,
          });
          if (!cancelled && resOut.resources.length > 0) {
            const persisted = await saveTopicResources({
              userId: user.uid,
              roadmapId: roadmap.id,
              topicId: topic.id,
              subtopicId: activeSubtopic.id,
              resources: resOut.resources,
            });
            setResources((prev) => [...persisted, ...prev]);
          }
        } catch {
          // Non-blocking
        } finally {
          if (!cancelled) setLoadingResources(false);
        }
      }
    };

    void loadSubtopicDetails();
    return () => {
      cancelled = true;
    };
  }, [
    activeSubtopic?.id,
    activeSubtopic?.contentCached,
    activeSubtopic?.content?.contentVersion,
    topic?.id,
    roadmap?.id,
    user?.uid,
  ]);

  const activeSubtopicResources = useMemo(() => {
    if (!activeSubtopic) return resources;
    if (!roadmap || !topic || !user) return resources;

    const standardResources = getPrebuiltSubtopicResources(
      roadmap.subjectOrSkill,
      topic.title,
      activeSubtopic.title
    ).map((resource, index): LearningResource => ({
      ...resource,
      id: `standard-${topic.id}-${activeSubtopic.id}-${index}`,
      userId: user.uid,
      roadmapId: roadmap.id,
      topicId: topic.id,
      subtopicId: activeSubtopic.id,
      isCatalogItem: true,
    }));
    const standardUrls = new Set(standardResources.map((resource) => resource.url));
    const additionalResources = resources.filter(
      (resource) =>
        (resource.subtopicId === activeSubtopic.id || (!resource.subtopicId && resource.isCatalogItem)) &&
        !standardUrls.has(resource.url)
    );

    return [...standardResources, ...additionalResources];
  }, [resources, activeSubtopic?.id, activeSubtopic?.title, roadmap?.id, roadmap?.subjectOrSkill, topic?.id, topic?.title, user?.uid]);

  const { youtubeResources, docResources } = useMemo(() => {
    const yt = activeSubtopicResources.filter((r) => r.resourceType === 'youtube');
    const docs = activeSubtopicResources.filter((r) => r.resourceType !== 'youtube');
    return { youtubeResources: yt, docResources: docs };
  }, [activeSubtopicResources]);
  const orderedResources = useMemo(
    () => [...youtubeResources, ...docResources],
    [youtubeResources, docResources]
  );
  const visibleResources = showAllResources
    ? orderedResources
    : orderedResources.slice(0, 3);

  useEffect(() => {
    const sectionElements = Array.from(
      lessonContentRef.current?.querySelectorAll<HTMLElement>('[data-lesson-nav]') || []
    );
    const sections = sectionElements.map((element) => ({
      id: element.id,
      label: element.dataset.lessonNav || '',
    }));
    setArticleSections(sections);
    setActiveArticleSectionId((currentId) =>
      sections.some((section) => section.id === currentId) ? currentId : sections[0]?.id || null
    );

    const scrollRoot = document.getElementById('learning-article-scroll');
    if (!scrollRoot || sectionElements.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visibleSections = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        const currentSection = visibleSections[0]?.target as HTMLElement | undefined;
        if (currentSection) setActiveArticleSectionId(currentSection.id);
      },
      {
        root: scrollRoot,
        rootMargin: '-8% 0px -72% 0px',
        threshold: [0, 0.1, 0.5],
      }
    );
    sectionElements.forEach((element) => observer.observe(element));
    return () => observer.disconnect();
  }, [
    activeSubtopic?.id,
    subContent,
    generatingContent,
    activeSubtopicResources,
    topic?.learningObjectives,
    topic?.practicalTasks,
    topic?.suggestedProjects,
  ]);

  const navigateToArticleSection = (sectionId: string) => {
    const target = document.getElementById(sectionId);
    if (!target) return;
    setActiveArticleSectionId(sectionId);
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    target.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'start' });
  };

  const handleSelectSubtopic = async (sub: Subtopic) => {
    if (!roadmap || !topic) return;
    setActiveSubtopicId(sub.id);
    navigate(`/roadmaps/${roadmap.id}/topics/${topic.id}/subtopics/${sub.id}`, { replace: false });
    if (sub.status === 'pending') {
      try {
        const updated = await setActiveSubtopic(sub.id, subtopics);
        setSubtopics(updated);
      } catch (err) {
        setError(formatFriendlyError(err, 'Unable to switch subtopic.'));
      }
    }
  };

  const handleMarkSubtopicDone = async () => {
    if (!roadmap || !topic || !activeSubtopic || markingComplete) return;
    setMarkingComplete(true);
    setError(null);
    try {
      const { updated, nextSubtopic } = await markSubtopicCompleted(activeSubtopic.id, subtopics);
      setSubtopics(updated);
      if (nextSubtopic) {
        setActiveSubtopicId(nextSubtopic.id);
        navigate(`/roadmaps/${roadmap.id}/topics/${topic.id}/subtopics/${nextSubtopic.id}`);
      }
    } catch (err) {
      setError(formatFriendlyError(err, 'Unable to save progress.'));
    } finally {
      setMarkingComplete(false);
    }
  };

  const handleRegenerateSubtopicLesson = async () => {
    if (!roadmap || !topic || !activeSubtopic || generatingContent) return;
    setError(null);
    setGeneratingContent(true);
    try {
      const result = await apiClient.generateTopicContent({
        roadmapTitle: roadmap.title,
        roadmapMode: roadmap.mode,
        subjectOrSkill: roadmap.subjectOrSkill,
        topicTitle: topic.title,
        subtopicTitle: activeSubtopic.title,
        subtopics: topic.subtopics,
        learningObjectives: topic.learningObjectives,
      }, { bypassCache: true });
      const generated = result.value;
      setCacheNotice(null);
      await saveSubtopicContent(activeSubtopic.id, generated);
      setSubtopics((prev) =>
        prev.map((s) =>
          s.id === activeSubtopic.id
            ? {
                ...s,
                contentCached: true,
                content: { ...generated, contentVersion: TOPIC_CONTENT_VERSION },
              }
            : s
        )
      );
    } catch (err) {
      setError(formatFriendlyError(err, 'Unable to refresh lesson.'));
    } finally {
      setGeneratingContent(false);
    }
  };

  const handleRecommendFromFeedback = async (customFeedback?: string) => {
    if (!user || !roadmap || !topic || !activeSubtopic || loadingResources) return;
    const noteToSend = (customFeedback ?? feedbackInput).trim();
    setError(null);
    setFeedbackSuccess(null);
    setLoadingResources(true);
    try {
      const resOut = await apiClient.recommendTopicResources({
        subjectOrSkill: roadmap.subjectOrSkill,
        topicTitle: topic.title,
        subtopicTitle: activeSubtopic.title,
        subtopics: topic.subtopics,
        weakConcepts,
        feedbackNote: noteToSend,
        lastScore,
      });
      if (resOut.resources.length > 0) {
        const persisted = await saveTopicResources({
          userId: user.uid,
          roadmapId: roadmap.id,
          topicId: topic.id,
          subtopicId: activeSubtopic.id,
          resources: resOut.resources,
        });
        setResources((prev) => {
          const existingUrls = new Set(
            prev.filter((p) => p.subtopicId === activeSubtopic.id).map((p) => p.url)
          );
          const uniqueNew = persisted.filter((p) => !p.url || !existingUrls.has(p.url));
          return [...uniqueNew, ...prev];
        });
        setFeedbackSuccess('Updated study links for you.');
        if (!customFeedback) setFeedbackInput('');
      }
    } catch (err) {
      setError(formatFriendlyError(err, 'Unable to fetch recommendations.'));
    } finally {
      setLoadingResources(false);
    }
  };

  const handleReportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !reportTarget) return;
    setSubmittingReport(true);
    try {
      await submitResourceReport({
        userId: user.uid,
        reporterEmail: user.email || 'student@pathcraft.app',
        resourceId: reportTarget.id,
        resourceTitle: reportTarget.title,
        resourceUrl: reportTarget.url,
        topicId: topic?.id,
        roadmapId: roadmap?.id,
        reason: reportReason,
        details: reportDetails,
      });
      setReportTarget(null);
      setReportDetails('');
      setReportSuccess('Thanks! We sent your report to the admin.');
    } catch (err) {
      setError(formatFriendlyError(err, 'Unable to submit report.'));
    } finally {
      setSubmittingReport(false);
    }
  };

  const renderResourceRow = (res: LearningResource) => {
    const resourceUrl = isValidHttpUrl(res.url) ? new URL(res.url) : null;
    const resourceHost = resourceUrl?.hostname.toLowerCase() || '';
    const youtubeSearchUrl =
      res.resourceType === 'youtube' &&
      (resourceHost === 'youtube.com' || resourceHost.endsWith('.youtube.com')) &&
      resourceUrl?.pathname === '/results';
    const verificationDetail =
      'verificationDetail' in res && typeof res.verificationDetail === 'string'
        ? res.verificationDetail
        : '';
    const verificationLabel =
      res.verificationStatus === 'verified'
        ? youtubeSearchUrl
          ? 'Reachable search link'
          : 'Reachable link · quality not assessed'
        : res.verificationStatus === 'ai_suggested'
          ? 'AI suggested'
          : {
              invalid_url: 'Invalid URL',
              unsafe_destination: 'Unsafe destination blocked',
              timeout: 'Verification timed out',
              temporarily_unavailable: 'Temporarily unavailable',
              unreachable: 'Link unreachable',
              inconclusive: 'Could not confirm reachability',
            }[verificationDetail] || 'Unable to verify';

    return (
      <article key={res.id} className="lesson-resource-row">
        <div className="flex min-w-0 items-start gap-3">
          <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
            {res.resourceType === 'youtube' ? (
              <Youtube className="h-4 w-4 text-red-600 dark:text-red-400" aria-hidden="true" />
            ) : (
              <FileText className="h-4 w-4 text-indigo-700 dark:text-indigo-300" aria-hidden="true" />
            )}
          </span>
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-zinc-500 dark:text-zinc-400">
              <span className="font-medium text-zinc-700 dark:text-zinc-300">
                {res.resourceType === 'youtube' ? 'YouTube' : res.platform}
              </span>
              <span aria-hidden="true">·</span>
              <span
                title={
                  res.verificationStatus === 'verified'
                    ? 'Only HTTP reachability was checked. Educational accuracy and quality were not assessed.'
                    : undefined
                }
              >
                {verificationLabel}
              </span>
            </div>
            <h4 className="lesson-resource-title break-words">{res.title}</h4>
            <p className="max-w-2xl break-words text-xs leading-relaxed text-zinc-600 dark:text-zinc-300">
              {res.description}
            </p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {res.url && isValidHttpUrl(res.url) && (
            <a
              href={res.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-zinc-200 px-2.5 text-[11px] font-medium text-zinc-700 hover:bg-zinc-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-600 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              <span>{youtubeSearchUrl ? 'Search YouTube' : 'Open'}</span>
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          )}
          <button
            type="button"
            onClick={() => setReportTarget(res)}
            title="Report broken link"
            aria-label={`Report broken link: ${res.title}`}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-zinc-500 hover:bg-red-50 hover:text-red-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-red-600 dark:text-zinc-400 dark:hover:bg-red-950/40 dark:hover:text-red-400"
          >
            <Flag className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </article>
    );
  };

  const getLessonSectionId = (section: string) =>
    `lesson-${activeSubtopic?.id || topic?.id || 'current'}-${section}`;

  return (
    <DashboardLayout
      breadcrumb={
        roadmap && topic
          ? activeSubtopic
            ? `${roadmap.title} / ${topic.title} / ${activeSubtopic.title}`
            : `${roadmap.title} / ${topic.title}`
          : 'Study'
      }
      learningContext={
        roadmap && topic
          ? {
              roadmap,
              topic,
              subtopics,
              activeSubtopicId: activeSubtopic?.id || null,
            }
          : undefined
      }
      learningPanel={
        roadmap && topic ? (
          <LearningContextPanel
            topic={topic}
            subtopics={subtopics}
            activeSubtopicId={activeSubtopic?.id || null}
            completedSubtopicsCount={completedSubtopicsCount}
            assessmentUnlocked={assessmentUnlocked}
            navigationDisabled={generatingContent || markingComplete}
            sections={articleSections}
            activeSectionId={activeArticleSectionId}
            onSelectSubtopic={(subtopic) => void handleSelectSubtopic(subtopic)}
            onNavigateToSection={navigateToArticleSection}
          />
        ) : undefined
      }
      learningPanelOpen={learningPanelOpen}
      onLearningPanelOpenChange={setLearningPanelOpen}
      primaryAction={
        roadmap && topic
          ? ({
              openTutor,
              tutorOpen,
              focusMode,
              toggleFocusMode,
              learningPanelOpen: isPanelOpen,
              toggleLearningPanel,
            }) => (
              <div className="flex items-center gap-0.5 sm:gap-1">
                {activeSubtopic && topic.status !== 'locked' && (
              <button
                type="button"
                disabled={generatingContent}
                onClick={() => void handleRegenerateSubtopicLesson()}
                aria-label="Rewrite lesson in Basic English"
                title="Rewrite in Basic English"
                className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 disabled:opacity-60 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${generatingContent ? 'animate-spin' : ''}`} />
                <span className="hidden xl:inline">Rewrite Content</span>
              </button>
            )}
                {topic.status !== 'locked' && (
                  <button
                    type="button"
                    onClick={openTutor}
                    aria-label="Ask the AI Tutor about this lesson"
                    aria-expanded={tutorOpen}
                    className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-medium text-indigo-700 transition-colors hover:bg-indigo-50 dark:text-indigo-300 dark:hover:bg-indigo-950/40"
                  >
                    <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
                    <span className="hidden sm:inline">Ask AI Tutor</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={toggleFocusMode}
                  aria-label={focusMode ? 'Exit Focus Mode' : 'Enter Focus Mode'}
                  aria-pressed={focusMode}
                  title={focusMode ? 'Exit Focus Mode' : 'Enter Focus Mode'}
                  className={`inline-flex h-9 w-9 items-center justify-center rounded-lg transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-600 ${
                    focusMode
                      ? 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-200'
                      : 'text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800'
                  }`}
                >
                  <Focus className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={toggleLearningPanel}
                  disabled={focusMode || tutorOpen}
                  aria-label={isPanelOpen && !focusMode && !tutorOpen ? 'Hide learning panel' : 'Show learning panel'}
                  aria-expanded={isPanelOpen && !focusMode && !tutorOpen}
                  aria-controls="learning-context-panel"
                  title={isPanelOpen && !focusMode && !tutorOpen ? 'Hide learning panel' : 'Show learning panel'}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-zinc-600 transition-colors hover:bg-zinc-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-600 disabled:cursor-not-allowed disabled:opacity-50 dark:text-zinc-300 dark:hover:bg-zinc-800"
                >
                  <PanelRight className="h-4 w-4" aria-hidden="true" />
                </button>
          </div>
            )
          : undefined
      }
    >
      {loading ? (
        <LoadingSkeleton rows={6} />
      ) : !roadmap || !topic ? (
        <div className="p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center">
          <h1 className="text-xl font-bold mb-2">Topic not found</h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Use the navigation above to return to your roadmap.
          </p>
        </div>
      ) : topic.status === 'locked' ? (
        <div className="max-w-xl mx-auto p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center space-y-4">
          <Lock className="w-9 h-9 text-slate-400 mx-auto" />
          <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100">
            This topic is locked
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Pass the previous topic quiz first to unlock &ldquo;{topic.title}&rdquo;.
          </p>
        </div>
      ) : (
        <div className="learning-article-container">
          {error && (
            <div className="p-3.5 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-sm text-red-700 dark:text-red-300">
              {error}
            </div>
          )}
          {cacheNotice && (
            <div className={`p-3.5 rounded-xl border text-sm ${
              cacheNotice.startsWith('Loaded')
                ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
                : 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300'
            }`}>
              {cacheNotice}
            </div>
          )}

          {reportSuccess && (
            <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-sm text-emerald-800 dark:text-emerald-200">
              {reportSuccess}
            </div>
          )}

          <div className="lesson-layout">
            <div ref={lessonContentRef} className="lesson-main-column">
          {/* Active subtopic lesson */}
          {activeSubtopic && (
            <div className="min-w-0">
              <header className="lesson-header">
                <div className="lesson-header-meta">
                  <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-indigo-700 dark:text-indigo-300">
                    Lesson {activeSubtopicIndex + 1} of {subtopics.length}
                  </p>
                  <p className="lesson-header-status">
                    {activeSubtopic.status === 'completed' ? (
                      <>
                        <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                        Lesson completed
                      </>
                    ) : (
                      <>
                        <CircleDot className="h-4 w-4 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
                        In progress
                      </>
                    )}
                  </p>
                </div>
                <h1 className="text-[28px] font-semibold leading-tight tracking-tight text-zinc-950 dark:text-zinc-50 sm:text-[32px]">
                  {activeSubtopic.title}
                </h1>
                {topic.description && (
                  <p className="lesson-header-description whitespace-pre-line">
                    {topic.description}
                  </p>
                )}
                {topic.learningObjectives?.length > 0 && (
                  <div className="lesson-header-objectives">
                    <h2>Learning objectives</h2>
                    <ul className="lesson-objectives-list">
                      {topic.learningObjectives.map((objective, index) => (
                        <li key={index}>
                          <CheckCircle2 className="mt-1 h-4 w-4 shrink-0 text-indigo-500" aria-hidden="true" />
                          <span>{objective}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </header>

              {generatingContent ? (
                <div role="status" className="flex items-center gap-3 py-8 text-sm text-slate-600 dark:text-slate-300">
                  <Loader2 className="w-6 h-6 text-blue-700 dark:text-blue-400 animate-spin mx-auto" />
                  <p>
                    Writing simple notes for &ldquo;{activeSubtopic.title}&rdquo;...
                  </p>
                </div>
              ) : subContent ? (
                <LessonFrameworkContent
                  content={subContent}
                  topic={topic}
                  lessonId={activeSubtopic.id}
                  openHints={openHints}
                  openSolutions={openSolutions}
                  onToggleHint={(index) => setOpenHints((prev) => ({ ...prev, [index]: !prev[index] }))}
                  onToggleSolution={(index) => setOpenSolutions((prev) => ({ ...prev, [index]: !prev[index] }))}
                />
              ) : null}

              {/* Study Resources (YouTube & Official Docs) */}
              <section
                id={getLessonSectionId('resources')}
                data-lesson-nav="Learning resources"
                className="lesson-section lesson-resources"
                aria-labelledby={getLessonSectionId('resources-heading')}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 id={getLessonSectionId('resources-heading')} className="lesson-section-heading">
                      Study Videos &amp; Docs
                    </h2>
                    <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                      Topic-matched learning sites, official references, and trusted video lessons.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={loadingResources}
                    onClick={() => void handleRecommendFromFeedback()}
                    className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${loadingResources ? 'animate-spin' : ''}`} />
                    <span>Refresh</span>
                  </button>
                </div>

                {weakConcepts.length > 0 && (
                  <div className="my-4 flex flex-wrap items-center justify-between gap-2 border-l-2 border-amber-500 pl-3 text-xs text-slate-700 dark:text-slate-300">
                    <span>
                      Review suggestion ({lastScore}%): revisit {weakConcepts.join(', ')}.
                    </span>
                    <button
                      type="button"
                      disabled={loadingResources}
                      onClick={() =>
                        void handleRecommendFromFeedback(`Focus on: ${weakConcepts.join(', ')}`)
                      }
                      className="font-semibold underline"
                    >
                      Get links for this
                    </button>
                  </div>
                )}

                {loadingResources && activeSubtopicResources.length === 0 ? (
                  <LoadingSkeleton rows={2} />
                ) : activeSubtopicResources.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    No links yet. Use the options below to get videos or docs.
                  </p>
                ) : (
                  <div className="mt-3">
                    {visibleResources.map(renderResourceRow)}
                    {orderedResources.length > 3 && (
                      <button
                        type="button"
                        aria-expanded={showAllResources}
                        onClick={() => setShowAllResources((showingAll) => !showingAll)}
                        className="mt-3 inline-flex min-h-9 items-center gap-1 rounded-lg px-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-600 dark:text-indigo-300 dark:hover:bg-indigo-950/40"
                      >
                        {showAllResources ? 'Show fewer resources' : `Show all ${orderedResources.length} resources`}
                      </button>
                    )}
                  </div>
                )}

                <div className="mt-5 space-y-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs text-slate-500 dark:text-slate-400">Need something else?</span>
                    {QUICK_FEEDBACK_OPTIONS.map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        disabled={loadingResources}
                        onClick={() => void handleRecommendFromFeedback(opt)}
                        className="rounded px-1 py-1 text-xs text-slate-700 underline decoration-slate-300 underline-offset-2 hover:text-blue-700 dark:text-slate-300 dark:decoration-slate-600 dark:hover:text-blue-300 disabled:opacity-60"
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      void handleRecommendFromFeedback();
                    }}
                    className="flex flex-col gap-2 sm:flex-row"
                  >
                    <input
                      type="text"
                      maxLength={250}
                      value={feedbackInput}
                      onChange={(e) => setFeedbackInput(e.target.value)}
                      placeholder="Ask for a video style or topic (e.g., beginner Hindi video)"
                      className="min-w-0 flex-1 border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                    />
                    <button
                      type="submit"
                      disabled={loadingResources || !feedbackInput.trim()}
                      className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-60 whitespace-nowrap"
                    >
                      {loadingResources ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                      <span>Get Links</span>
                    </button>
                  </form>
                  {feedbackSuccess && (
                    <p className="text-xs text-emerald-700 dark:text-emerald-400">{feedbackSuccess}</p>
                  )}
                </div>
              </section>

              <div className="lesson-completion">
                <div className="flex items-start gap-2.5">
                  <CheckCircle2
                    className={`mt-0.5 h-4 w-4 shrink-0 ${
                      activeSubtopic.status === 'completed'
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-slate-400 dark:text-slate-500'
                    }`}
                  />
                  <div>
                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {activeSubtopic.status === 'completed'
                        ? 'Lesson completed'
                        : 'Ready to move on?'}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      {activeSubtopic.status === 'completed'
                        ? `${completedSubtopicsCount} of ${subtopics.length} subtopics completed`
                        : 'Mark this subtopic complete to save your progress.'}
                    </p>
                  </div>
                </div>
                {activeSubtopic.status !== 'completed' ? (
                  <button
                    type="button"
                    disabled={markingComplete || generatingContent}
                    onClick={() => void handleMarkSubtopicDone()}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
                  >
                    {markingComplete ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <CheckCircle2 className="h-4 w-4" />
                    )}
                    {completedSubtopicsCount + 1 >= subtopics.length
                      ? 'Complete subtopic'
                      : 'Complete & continue'}
                  </button>
                ) : nextSubtopic ? (
                  <button
                    type="button"
                    disabled={generatingContent || markingComplete}
                    onClick={() => void handleSelectSubtopic(nextSubtopic)}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-100 dark:hover:bg-slate-800"
                  >
                    Continue to next
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                ) : (
                  <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                    All subtopics complete
                  </span>
                )}
              </div>

              <nav
                className="mt-7 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-5 dark:border-slate-800"
                aria-label="Lesson navigation"
              >
                <button
                  type="button"
                  disabled={!previousSubtopic || generatingContent || markingComplete}
                  onClick={() => previousSubtopic && void handleSelectSubtopic(previousSubtopic)}
                  aria-label={previousSubtopic ? `Previous lesson: ${previousSubtopic.title}` : 'No previous lesson'}
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <ArrowLeft className="h-4 w-4" />
                  Previous lesson
                </button>
                {nextSubtopic ? (
                  <button
                    type="button"
                    disabled={generatingContent || markingComplete}
                    onClick={() => void handleSelectSubtopic(nextSubtopic)}
                    aria-label={`Next lesson: ${nextSubtopic.title}`}
                    className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    Next lesson
                    <ArrowRight className="h-4 w-4" />
                  </button>
                ) : assessmentUnlocked ? (
                  <Link
                    to={`/roadmaps/${roadmap.id}/topics/${topic.id}/assessment`}
                    state={{ from: `/roadmaps/${roadmap.id}/topics/${topic.id}` }}
                    className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800"
                  >
                    Take Topic Quiz
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                ) : (
                  <button
                    type="button"
                    disabled
                    className="inline-flex cursor-not-allowed items-center gap-2 rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-500 disabled:opacity-70 dark:border-slate-700 dark:text-slate-400"
                  >
                    <Lock className="h-4 w-4" />
                    Complete lesson to continue
                  </button>
                )}
              </nav>
            </div>
          )}

          {/* Final Topic Quiz Box */}
          <section className="lesson-assessment">
            <div className="min-w-0">
              <p className="mb-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-500 dark:text-slate-400">
                Next milestone
              </p>
              <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                Topic assessment
              </h2>
              {assessmentUnlocked ? (
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                  All subtopics are complete. Score {topic.passingScore}% or higher to finish this topic and unlock the next one.
                </p>
              ) : (
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                  Complete all {subtopics.length} subtopics to unlock the assessment ({completedSubtopicsCount}/{subtopics.length} complete).
                </p>
              )}
            </div>

            {assessmentUnlocked ? (
              <Link
                to={`/roadmaps/${roadmap.id}/topics/${topic.id}/assessment`}
                state={{ from: `/roadmaps/${roadmap.id}/topics/${topic.id}` }}
                className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800"
              >
                <span>Start assessment</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            ) : (
              <button
                type="button"
                disabled
                className="inline-flex shrink-0 cursor-not-allowed items-center justify-center gap-2 rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-500 dark:border-slate-700 dark:text-slate-400"
              >
                <Lock className="w-4 h-4" />
                <span>Locked</span>
              </button>
            )}
          </section>
            </div>
          </div>
        </div>
      )}

      {/* Resource Issue Report Modal */}
      {reportTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4" role="dialog" aria-modal="true">
          <form
            onSubmit={handleReportSubmit}
            className="max-w-md w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4"
          >
            <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">
              Report Link
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Link: <span className="font-medium text-slate-800 dark:text-slate-200">{reportTarget.title}</span>
            </p>
            <div>
              <label className="block text-sm font-medium mb-1.5">What is wrong?</label>
              <select
                value={reportReason}
                onChange={(e) => setReportReason(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              >
                <option value="Broken or dead link">Broken or dead link</option>
                <option value="Off-topic or irrelevant">Off-topic</option>
                <option value="Outdated or inaccurate content">Outdated or wrong info</option>
                <option value="Paywall or restricted access">Needs paid login</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium mb-1.5">Notes (Optional)</label>
              <textarea
                rows={3}
                maxLength={1000}
                value={reportDetails}
                onChange={(e) => setReportDetails(e.target.value)}
                placeholder="Tell us what went wrong..."
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>
            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setReportTarget(null)}
                className="px-4 py-2 text-sm font-medium rounded-lg border border-slate-200 dark:border-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submittingReport}
                className="px-4 py-2 text-sm font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg disabled:opacity-60"
              >
                {submittingReport ? 'Sending...' : 'Send Report'}
              </button>
            </div>
          </form>
        </div>
      )}
    </DashboardLayout>
  );
}
