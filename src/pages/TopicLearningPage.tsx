import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  ExternalLink,
  FileText,
  Flag,
  HelpCircle,
  Loader2,
  Lock,
  MessageSquare,
  RefreshCw,
  Sparkles,
  Youtube,
} from 'lucide-react';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { QUICK_PROMPTS } from '../components/AIAssistantWidget';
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
import { LessonCodeBlock } from '../components/LessonCodeBlock';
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

  const getTutorHref = (prompt?: string) => {
    if (!roadmap || !topic) return '/assistant';
    const params = new URLSearchParams({ roadmapId: roadmap.id, topicId: topic.id });
    if (prompt) params.set('prompt', prompt);
    return `/assistant?${params.toString()}`;
  };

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

  const renderResourceRow = (res: LearningResource) => (
    <div key={res.id} className="lesson-resource-row">
      <div className="space-y-0.5 min-w-0">
        <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
          {res.resourceType === 'youtube' ? (
            <Youtube className="w-3.5 h-3.5 text-red-600 dark:text-red-400 shrink-0" />
          ) : (
            <FileText className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400 shrink-0" />
          )}
          <span className="font-medium text-slate-700 dark:text-slate-300">
            {res.resourceType === 'youtube' ? 'YouTube' : res.platform}
          </span>
          {res.verificationStatus === 'verified' && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-emerald-700 dark:text-emerald-400">Verified source</span>
            </>
          )}
        </div>
        <h4 className="lesson-resource-title">
          {res.title}
        </h4>
        <p className="max-w-2xl text-xs leading-relaxed text-slate-600 dark:text-slate-300">
          {res.description}
        </p>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        {res.url && isValidHttpUrl(res.url) && (
          <a
            href={res.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <span>Open</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        )}
        <button
          type="button"
          onClick={() => setReportTarget(res)}
          title="Report broken link"
          aria-label={`Report broken link: ${res.title}`}
          className="inline-flex items-center gap-1 px-2 py-1.5 text-xs text-slate-500 hover:text-red-600 dark:text-slate-400 dark:hover:text-red-400 rounded-lg"
        >
          <Flag className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );

  const subContent = activeSubtopic?.content;
  const whyLearnImportance = subContent?.whyLearn?.importance?.trim() || '';
  const importanceIsSkipWarning = /\b(skip|skipping|without|harder to follow|difficult to follow)\b/i.test(
    whyLearnImportance
  );
  const practicePrompt = subContent?.practiceExercises?.[0]?.prompt?.trim() || '';
  const practicalUse = practicePrompt.replace(/^Use .+? to do this:\s*/i, '').trim();
  const whyLearnPurpose =
    !importanceIsSkipWarning && whyLearnImportance
      ? whyLearnImportance
      : practicalUse
        ? `Learning this lets you put it to use: ${practicalUse}`
        : subContent?.whyLearn?.problemItSolves?.trim() || '';
  const whyLearnExplanation = [
    whyLearnPurpose,
    subContent?.whyLearn?.knowledgeProvided?.trim(),
  ]
    .filter(Boolean)
    .join(' ');
  const roadmapProgress = Math.max(0, Math.min(100, roadmap?.progressPercent || 0));
  const subtopicProgress =
    subtopics.length > 0 ? Math.round((completedSubtopicsCount / subtopics.length) * 100) : 0;
  const activeStepProgress =
    subtopics.length > 0 && activeSubtopicIndex >= 0
      ? Math.round(((activeSubtopicIndex + 1) / subtopics.length) * 100)
      : 0;
  const lessonSections = [
    {
      id: 'overview',
      title: 'Overview',
      visible: Boolean(subContent?.overview?.introduction || subContent?.overview?.curiosityHook),
    },
    {
      id: 'why-it-matters',
      title: 'Why it matters',
      visible: Boolean(
        subContent?.whyLearn?.problemItSolves ||
          subContent?.whyLearn?.whyItWasNeeded ||
          subContent?.whyLearn?.whatIfMissing
      ),
    },
    {
      id: 'explanation',
      title: 'Simple explanation',
      visible: Boolean(
        subContent?.overview?.detailedExplanation ||
          subContent?.overview?.importantConcepts?.length
      ),
    },
    {
      id: 'purpose',
      title: 'Uses',
      visible: Boolean(
        whyLearnExplanation ||
          subContent?.whyLearn?.goalContribution ||
          subContent?.realLifeApplications?.useCases?.length
      ),
    },
    {
      id: 'examples',
      title: 'Examples',
      visible: Boolean(subContent?.practicalExamples?.examples?.length),
    },
    {
      id: 'practice',
      title: 'Practice',
      visible: Boolean(subContent?.practiceExercises?.length),
    },
    { id: 'tutor', title: 'Ask the tutor', visible: Boolean(activeSubtopic && subContent) },
    { id: 'resources', title: 'Study resources', visible: Boolean(activeSubtopic) },
  ].filter((section) => section.visible);

  const renderSubtopicNavigation = (label: string) => (
    <nav aria-label={label} className="lesson-subtopic-list">
      {subtopics.map((subtopic) => {
        const isCurrent = subtopic.id === activeSubtopic?.id;
        const isCompleted = subtopic.status === 'completed';
        return (
          <button
            key={subtopic.id}
            type="button"
            disabled={generatingContent || markingComplete}
            onClick={() => void handleSelectSubtopic(subtopic)}
            aria-label={`Go to subtopic: ${subtopic.title}`}
            aria-current={isCurrent ? 'step' : undefined}
            className="lesson-subtopic-link disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isCompleted ? (
              <CheckCircle2
                aria-hidden="true"
                className="text-emerald-700 dark:text-emerald-400"
              />
            ) : (
              <span
                aria-hidden="true"
                className={`mt-1 h-2 w-2 shrink-0 rounded-full ${
                  isCurrent ? 'bg-blue-600 dark:bg-blue-400' : 'bg-slate-300 dark:bg-slate-600'
                }`}
              />
            )}
            <span className="line-clamp-2 min-w-0">{subtopic.title}</span>
          </button>
        );
      })}
    </nav>
  );

  const renderLessonSectionNavigation = (label: string) => (
    <nav aria-label={label} className="lesson-section-list">
      {lessonSections.map((section) => (
        <a key={section.id} href={`#${section.id}`} className="lesson-section-link">
          {section.title}
        </a>
      ))}
    </nav>
  );

  return (
    <DashboardLayout
      breadcrumb={
        roadmap && topic
          ? activeSubtopic
            ? `${roadmap.title} / ${topic.title} / ${activeSubtopic.title}`
            : `${roadmap.title} / ${topic.title}`
          : 'Study'
      }
      primaryAction={
        roadmap && topic && topic.status !== 'locked' ? (
          <div className="flex items-center gap-1.5 sm:gap-2">
            {activeSubtopic && (
              <button
                type="button"
                disabled={generatingContent}
                onClick={() => void handleRegenerateSubtopicLesson()}
                aria-label="Rewrite lesson in Basic English"
                title="Rewrite in Basic English"
                className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 disabled:opacity-60 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${generatingContent ? 'animate-spin' : ''}`} />
                <span className="hidden lg:inline">Rewrite</span>
              </button>
            )}
            <Link
              to={getTutorHref()}
              aria-label="Ask the AI Tutor about this topic"
              title="Ask Tutor"
              className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-medium text-blue-700 transition-colors hover:bg-blue-50 dark:text-blue-300 dark:hover:bg-blue-950/40"
            >
              <MessageSquare className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Ask Tutor</span>
            </Link>
            {assessmentUnlocked ? (
              <Link
                to={`/roadmaps/${roadmap.id}/topics/${topic.id}/assessment`}
                aria-label="Topic quiz available. Take the topic assessment."
                title="Topic quiz available"
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-800 whitespace-nowrap"
              >
                <ClipboardCheck className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Take Topic Quiz</span>
              </Link>
            ) : (
              <span
                role="status"
                aria-label={`Quiz locked. ${completedSubtopicsCount} of ${subtopics.length} subtopics complete.`}
                title="Complete all subtopics to unlock the quiz"
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-2.5 py-2 text-xs font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300 whitespace-nowrap"
              >
                <Lock className="h-3.5 w-3.5 text-slate-500" />
                <span className="hidden md:inline">Quiz Locked</span>
                <span>({completedSubtopicsCount}/{subtopics.length})</span>
              </span>
            )}
          </div>
        ) : undefined
      }
    >
      {loading ? (
        <LoadingSkeleton rows={6} />
      ) : !roadmap || !topic ? (
        <div className="p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center">
          <h1 className="text-xl font-bold mb-2">Topic not found</h1>
          <Link to="/dashboard" className="text-sm font-medium text-blue-700 dark:text-blue-400 hover:underline">
            Back to Dashboard
          </Link>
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
          <Link
            to={`/roadmaps/${roadmap.id}`}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Roadmap</span>
          </Link>
        </div>
      ) : (
        <div className="mx-auto max-w-[1320px] space-y-4">
          <div className="border-b border-slate-200 pb-4 dark:border-slate-800">
            <div className="mb-2">
              <Link
                to={`/roadmaps/${roadmap.id}`}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to Roadmap</span>
              </Link>
            </div>

            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-950 dark:text-slate-50 sm:text-3xl">
              {topic.title}
            </h1>
            {topic.description && (
              <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-600 dark:text-slate-300 sm:text-base">
                {topic.description}
              </p>
            )}
            <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
              <p className="min-w-0 truncate text-xs text-slate-500 dark:text-slate-400">
                {roadmap.subjectOrSkill} · {topic.stageOrUnitTitle}
              </p>
              <div className="flex shrink-0 items-center gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-wide text-blue-700 dark:text-blue-300">
                  {topic.status === 'completed' ? 'Topic completed' : 'Current topic'}
                </span>
                <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  Topic {topic.orderIndex + 1} of {roadmap.totalTopics}
                </span>
              </div>
            </div>
            <div className="mt-3 flex max-w-3xl items-center gap-3">
              <div
                role="progressbar"
                aria-label="Overall roadmap progress"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={roadmapProgress}
                className="lesson-progress-track flex-1"
              >
                <div
                  className="lesson-progress-fill"
                  style={{ width: `${roadmapProgress}%` }}
                />
              </div>
              <span className="shrink-0 text-xs font-semibold tabular-nums text-slate-600 dark:text-slate-300">
                {roadmapProgress}% roadmap
              </span>
            </div>
          </div>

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

          <details className="lesson-mobile-navigation">
            <summary>
              <span>Lesson contents</span>
              <span>
                {activeSubtopic
                  ? `Subtopic ${activeSubtopicIndex + 1} of ${subtopics.length}`
                  : 'No subtopics'}
              </span>
            </summary>
            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <p className="lesson-side-heading">Subtopics</p>
                {renderSubtopicNavigation('Subtopic navigation')}
              </div>
              <div>
                <p className="lesson-side-heading">On this lesson</p>
                {renderLessonSectionNavigation('Lesson contents')}
              </div>
            </div>
          </details>

          <div className="lesson-layout">
            <aside className="lesson-sidebar" aria-label="Lesson navigation">
              <div className="lesson-sidebar-inner">
                <section className="mb-7">
                  <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                    Current topic
                  </p>
                  <h2 className="line-clamp-2 text-sm font-semibold leading-5 text-slate-900 dark:text-slate-100">
                    {topic.title}
                  </h2>
                  <div className="lesson-side-heading mt-4">
                    <span>Subtopics</span>
                    <span className="tabular-nums text-slate-500 dark:text-slate-400">
                      {completedSubtopicsCount}/{subtopics.length}
                    </span>
                  </div>
                  <div
                    role="progressbar"
                    aria-label="Subtopic completion"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={subtopicProgress}
                    className="lesson-progress-track mb-3"
                  >
                    <div className="lesson-progress-fill" style={{ width: `${subtopicProgress}%` }} />
                  </div>
                  {renderSubtopicNavigation('Subtopic navigation')}
                </section>
                <section>
                  <p className="lesson-side-heading">On this lesson</p>
                  {renderLessonSectionNavigation('Lesson contents')}
                </section>
              </div>
            </aside>

            <div className="lesson-main-column">
              <nav className="lesson-stepper" aria-label="Previous and next subtopic">
                <button
                  type="button"
                  disabled={!previousSubtopic || generatingContent || markingComplete}
                  onClick={() => previousSubtopic && void handleSelectSubtopic(previousSubtopic)}
                  aria-label={previousSubtopic ? `Previous: ${previousSubtopic.title}` : 'No previous subtopic'}
                  title={previousSubtopic?.title || 'No previous subtopic'}
                  className="lesson-stepper-button"
                >
                  <ArrowLeft aria-hidden="true" className="h-4 w-4" />
                </button>
                <div className="min-w-0">
                  <div className="lesson-stepper-meta">
                    <span>
                      SUBTOPIC {activeSubtopic ? activeSubtopicIndex + 1 : 0} / {subtopics.length}
                    </span>
                    <span>{completedSubtopicsCount} completed</span>
                  </div>
                  <div
                    role="progressbar"
                    aria-label="Subtopic progress"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={activeStepProgress}
                    className="lesson-progress-track"
                  >
                    <div className="lesson-progress-fill" style={{ width: `${activeStepProgress}%` }} />
                  </div>
                  <p className="mt-1 truncate text-xs font-medium text-slate-700 dark:text-slate-200">
                    {activeSubtopic?.title || 'Select a subtopic'}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={!nextSubtopic || generatingContent || markingComplete}
                  onClick={() => nextSubtopic && void handleSelectSubtopic(nextSubtopic)}
                  aria-label={nextSubtopic ? `Next: ${nextSubtopic.title}` : 'No next subtopic'}
                  title={nextSubtopic?.title || 'No next subtopic'}
                  className="lesson-stepper-button"
                >
                  <ArrowRight aria-hidden="true" className="h-4 w-4" />
                </button>
              </nav>

          {/* Active Subtopic Lesson */}
          {activeSubtopic && (
            <div className="min-w-0">
              <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
                <div>
                  <p className="mb-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-500 dark:text-slate-400">
                    Lesson {activeSubtopic.orderIndex + 1}
                  </p>
                  <h2 className="text-2xl font-semibold tracking-tight text-slate-950 dark:text-slate-50 sm:text-3xl">
                    {activeSubtopic.title}
                  </h2>
                </div>
                {activeSubtopic.status === 'completed' && (
                  <span className="inline-flex items-center gap-1.5 pb-1 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                    <CheckCircle2 className="h-4 w-4" />
                    Completed
                  </span>
                )}
              </div>

              {generatingContent ? (
                <div role="status" className="flex items-center gap-3 py-8 text-sm text-slate-600 dark:text-slate-300">
                  <Loader2 className="w-6 h-6 text-blue-700 dark:text-blue-400 animate-spin mx-auto" />
                  <p>
                    Writing simple notes for &ldquo;{activeSubtopic.title}&rdquo;...
                  </p>
                </div>
              ) : subContent ? (
                <article className="lesson-reading lesson-article">
                  {(subContent.overview?.curiosityHook || subContent.overview?.introduction) && (
                    <section
                      id="overview"
                      className="lesson-section"
                      aria-labelledby="lesson-overview-heading"
                    >
                      {subContent.overview?.curiosityHook && (
                        <blockquote className="lesson-curiosity mb-7">
                          <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-blue-700 dark:text-blue-300">
                            Start with a question
                          </span>
                          <p className="mt-1 font-medium text-slate-800 dark:text-slate-100">
                            {subContent.overview.curiosityHook}
                          </p>
                        </blockquote>
                      )}
                      <h3 id="lesson-overview-heading" className="lesson-section-heading">
                        Overview
                      </h3>
                      <p>{subContent.overview?.introduction}</p>
                    </section>
                  )}

                  {(subContent.whyLearn?.problemItSolves ||
                    subContent.whyLearn?.whyItWasNeeded ||
                    subContent.whyLearn?.whatIfMissing) && (
                    <section
                      id="why-it-matters"
                      className="lesson-section"
                      aria-labelledby="lesson-why-heading"
                    >
                      <h3 id="lesson-why-heading" className="lesson-section-heading">
                        The why behind it
                      </h3>
                      <div className="lesson-why-list">
                        {subContent.whyLearn.problemItSolves && (
                          <div className="lesson-why-item">
                            <h4>What problem does it solve?</h4>
                            <p>{subContent.whyLearn.problemItSolves}</p>
                          </div>
                        )}
                        {subContent.whyLearn.whyItWasNeeded && (
                          <div className="lesson-why-item">
                            <h4>Why was it needed?</h4>
                            <p>{subContent.whyLearn.whyItWasNeeded}</p>
                          </div>
                        )}
                        {subContent.whyLearn.whatIfMissing && (
                          <div className="lesson-why-item">
                            <h4>What if it did not exist?</h4>
                            <p>{subContent.whyLearn.whatIfMissing}</p>
                          </div>
                        )}
                      </div>
                    </section>
                  )}

                  {(subContent.overview?.detailedExplanation ||
                    (subContent.overview?.importantConcepts || []).length > 0) && (
                    <section
                      id="explanation"
                      className="lesson-section"
                      aria-labelledby="lesson-explanation-heading"
                    >
                      <h3 id="lesson-explanation-heading" className="lesson-section-heading">
                        Simple explanation
                      </h3>
                      {subContent.overview?.detailedExplanation && (
                        <p>{subContent.overview.detailedExplanation}</p>
                      )}
                      {(subContent.overview?.importantConcepts || []).length > 0 && (
                        <ul className="lesson-concept-list">
                          {subContent.overview.importantConcepts.slice(0, 4).map((concept, index) => (
                            <li key={index}>{concept}</li>
                          ))}
                        </ul>
                      )}
                    </section>
                  )}

                  {(whyLearnExplanation ||
                    subContent.whyLearn?.goalContribution ||
                    subContent.realLifeApplications?.useCases?.length > 0) && (
                    <section
                      id="purpose"
                      className="lesson-section"
                      aria-labelledby="lesson-purpose-heading"
                    >
                      <h3 id="lesson-purpose-heading" className="lesson-section-heading">
                        Why learn this?
                      </h3>
                      <div className="grid gap-7 md:grid-cols-2">
                        {(whyLearnExplanation || subContent.whyLearn?.goalContribution) && (
                          <div>
                            <h4 className="mb-1 text-sm font-semibold text-slate-900 dark:text-slate-100">
                              What it helps you do
                            </h4>
                            {whyLearnExplanation && <p>{whyLearnExplanation}</p>}
                            {subContent.whyLearn?.goalContribution && (
                              <p className="mt-2 text-sm">
                                <span className="font-medium text-slate-700 dark:text-slate-200">
                                  For your goal:
                                </span>{' '}
                                {subContent.whyLearn.goalContribution}
                              </p>
                            )}
                          </div>
                        )}
                        {(subContent.realLifeApplications?.useCases || []).length > 0 && (
                          <div>
                            <h4 className="mb-1 text-sm font-semibold text-slate-900 dark:text-slate-100">
                              Where you will see it
                            </h4>
                            <ul className="list-disc space-y-1 pl-5">
                              {subContent.realLifeApplications.useCases.slice(0, 3).map((useCase, index) => (
                                <li key={index}>{useCase}</li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </div>
                    </section>
                  )}

                  {subContent.practicalExamples?.examples?.length > 0 && (
                    <section
                      id="examples"
                      className="lesson-section"
                      aria-labelledby="lesson-examples-heading"
                    >
                      <h3 id="lesson-examples-heading" className="lesson-section-heading">
                        {subContent.practicalExamples.isProgramming
                          ? 'Practical and code examples'
                          : 'Practical examples'}
                      </h3>
                      <div className="space-y-7">
                        {subContent.practicalExamples.examples.slice(0, 2).map((example, index) => (
                          <div key={index} className="space-y-3">
                            <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                              {example.title}
                            </h4>
                            <p>{example.explanation}</p>
                            {example.scenarioContext && (
                              <blockquote className="lesson-scenario">
                                <span className="mb-1 block text-[10px] font-semibold uppercase tracking-[0.1em] text-slate-500 dark:text-slate-400">
                                  Real-world example
                                </span>
                                <p>{example.scenarioContext}</p>
                              </blockquote>
                            )}
                            {example.codeSnippet && (
                              <LessonCodeBlock
                                key={`${activeSubtopic.id}-${index}`}
                                code={example.codeSnippet}
                                title={example.title}
                              />
                            )}
                            {example.expectedOutput && (
                              <p className="text-sm">
                                <span className="font-semibold text-slate-800 dark:text-slate-200">
                                  Expected output:
                                </span>{' '}
                                {example.expectedOutput}
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    </section>
                  )}

                  {activeSubtopic && (
                    <section id="tutor" className="lesson-tutor-prompt">
                      <MessageSquare
                        aria-hidden="true"
                        className="h-5 w-5 shrink-0 text-blue-700 dark:text-blue-300"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                          Want another explanation?
                        </p>
                        <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
                          Ask the tutor about {activeSubtopic.title}.
                        </p>
                      </div>
                      <Link
                        to={getTutorHref()}
                        className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-blue-700 hover:underline dark:text-blue-300"
                      >
                        Ask tutor
                        <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
                      </Link>
                    </section>
                  )}

                  {subContent.practiceExercises?.length > 0 && (
                    <section
                      id="practice"
                      className="lesson-section"
                      aria-labelledby="lesson-practice-heading"
                    >
                      <h3 id="lesson-practice-heading" className="lesson-section-heading">
                        Quick practice
                      </h3>
                      <div>
                        {subContent.practiceExercises.slice(0, 2).map((exercise, index) => (
                          <div key={index} className="lesson-practice-item">
                            <p className="font-medium text-slate-800 dark:text-slate-100">
                              {exercise.prompt}
                            </p>
                            <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2">
                              <button
                                type="button"
                                aria-expanded={Boolean(openHints[index])}
                                onClick={() => setOpenHints((prev) => ({ ...prev, [index]: !prev[index] }))}
                                className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:underline dark:text-blue-300"
                              >
                                <HelpCircle aria-hidden="true" className="h-3.5 w-3.5" />
                                {openHints[index] ? 'Hide hint' : 'Show hint'}
                              </button>
                              <button
                                type="button"
                                aria-expanded={Boolean(openSolutions[index])}
                                onClick={() =>
                                  setOpenSolutions((prev) => ({ ...prev, [index]: !prev[index] }))
                                }
                                className="inline-flex items-center gap-1 text-xs font-medium text-slate-700 hover:underline dark:text-slate-300"
                              >
                                <BookOpen aria-hidden="true" className="h-3.5 w-3.5" />
                                {openSolutions[index] ? 'Hide answer' : 'Show answer'}
                              </button>
                            </div>
                            {openHints[index] && (
                              <p className="mt-3 text-sm">
                                <span className="font-semibold text-slate-800 dark:text-slate-200">
                                  Hint:
                                </span>{' '}
                                {exercise.hint}
                              </p>
                            )}
                            {openSolutions[index] && (
                              <p className="mt-3 whitespace-pre-line text-sm">
                                <span className="font-semibold text-slate-800 dark:text-slate-200">
                                  Answer:
                                </span>{' '}
                                {exercise.sampleSolution}
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    </section>
                  )}
                </article>
              ) : null}

              {/* Study Resources (YouTube & Official Docs) */}
              <section
                id="resources"
                className="lesson-section lesson-resources"
                aria-labelledby="lesson-resources-heading"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 id="lesson-resources-heading" className="lesson-section-heading">
                      Study Videos &amp; Docs
                    </h3>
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
                    {[...youtubeResources, ...docResources].map(renderResourceRow)}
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

            <aside className="lesson-tutor-sidebar" aria-label="Contextual AI Tutor">
              <div className="lesson-tutor-sidebar-inner">
                <p className="lesson-tutor-eyebrow">
                  <Sparkles aria-hidden="true" className="h-3.5 w-3.5" />
                  PathCraft AI Tutor
                </p>
                <h2 className="mt-3 text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Questions about this lesson?
                </h2>
                <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  Get explanations and examples for <span className="font-medium">{activeSubtopic?.title || topic.title}</span>.
                </p>
                <Link to={getTutorHref()} className="lesson-tutor-open">
                  <MessageSquare aria-hidden="true" className="h-3.5 w-3.5" />
                  Open AI Tutor
                  <ArrowRight aria-hidden="true" className="ml-auto h-3.5 w-3.5" />
                </Link>
                <div className="mt-5">
                  <p className="lesson-tutor-suggestions-label">Try asking</p>
                  <nav aria-label="Suggested tutor questions">
                    {QUICK_PROMPTS.slice(0, 3).map((prompt) => {
                      const contextualPrompt = activeSubtopic
                        ? `${prompt} Focus on the subtopic "${activeSubtopic.title}".`
                        : prompt;
                      return (
                        <Link
                          key={prompt}
                          to={getTutorHref(contextualPrompt)}
                          className="lesson-tutor-suggestion"
                        >
                          <span>{prompt}</span>
                          <ArrowRight aria-hidden="true" className="mt-0.5 h-3 w-3 shrink-0" />
                        </Link>
                      );
                    })}
                  </nav>
                </div>
              </div>
            </aside>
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
