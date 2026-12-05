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

  useEffect(() => {
    if (!user || !roadmap || !topic || !activeSubtopic || topic.status === 'locked') return;
    let cancelled = false;

    const loadSubtopicDetails = async () => {
      if (
        !activeSubtopic.contentCached ||
        !activeSubtopic.content ||
        activeSubtopic.content.contentVersion !== TOPIC_CONTENT_VERSION
      ) {
        setGeneratingContent(true);
        setError(null);
        try {
          const result = await apiClient.generateTopicContent({
            roadmapTitle: roadmap.title,
            roadmapMode: roadmap.mode,
            subjectOrSkill: roadmap.subjectOrSkill,
            topicTitle: topic.title,
            subtopicTitle: activeSubtopic.title,
            subtopics: topic.subtopics,
            learningObjectives: topic.learningObjectives,
          });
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
    <div key={res.id} className="py-3 first:pt-1 last:pb-1 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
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
              <span className="text-emerald-700 dark:text-emerald-400">Verified</span>
            </>
          )}
        </div>
        <h4 className="text-sm font-medium text-slate-900 dark:text-slate-100">
          {res.title}
        </h4>
        <p className="text-xs text-slate-600 dark:text-slate-300">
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
          assessmentUnlocked ? (
            <Link
              to={`/roadmaps/${roadmap.id}/topics/${topic.id}/assessment`}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap"
            >
              <ClipboardCheck className="w-4 h-4" />
              <span>Take Topic Quiz</span>
            </Link>
          ) : (
            <span className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 rounded-lg whitespace-nowrap">
              <Lock className="w-3.5 h-3.5 text-slate-500" />
              <span>
                Quiz Locked ({completedSubtopicsCount}/{subtopics.length})
              </span>
            </span>
          )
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
        <div className="max-w-5xl mx-auto space-y-6">
          <div className="border-b border-slate-200 pb-5 dark:border-slate-800">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-2">
              <Link
                to={`/roadmaps/${roadmap.id}`}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to Roadmap</span>
              </Link>

              <div className="flex items-center gap-4">
                {activeSubtopic && (
                  <button
                    type="button"
                    disabled={generatingContent}
                    onClick={() => void handleRegenerateSubtopicLesson()}
                    className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white disabled:opacity-60"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${generatingContent ? 'animate-spin' : ''}`} />
                    <span>Rewrite in Basic English</span>
                  </button>
                )}
                <Link
                  to={`/assistant?roadmapId=${roadmap.id}&topicId=${topic.id}`}
                  className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  <span>Ask Tutor</span>
                </Link>
              </div>
            </div>

            <p className="text-xs text-slate-500 dark:text-slate-400 mb-1">
              {roadmap.subjectOrSkill} → {topic.stageOrUnitTitle} → {topic.title}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wide text-blue-700 dark:text-blue-300">
                {topic.status === 'completed' ? 'Topic completed' : 'Current topic'}
              </span>
              <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Topic {topic.orderIndex + 1} of {roadmap.totalTopics}
              </span>
            </div>
            <h1 className="mt-1 text-2xl font-bold text-slate-900 dark:text-slate-100 sm:text-3xl">
              {topic.title}
            </h1>
            {topic.description && (
              <p className="mt-2 max-w-3xl text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                {topic.description}
              </p>
            )}
            <div className="mt-4 flex items-center gap-3">
              <div
                role="progressbar"
                aria-label="Overall roadmap progress"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={roadmapProgress}
                className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800"
              >
                <div
                  className="h-full rounded-full bg-blue-600 transition-all duration-300"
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

          {/* Previous / current / next subtopic navigation */}
          <section className="p-4 sm:p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
            <div className="flex items-center justify-between gap-2 text-sm">
              <span className="font-semibold text-slate-900 dark:text-slate-100">
                Subtopics ({completedSubtopicsCount}/{subtopics.length} done)
              </span>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                {activeSubtopic ? `Subtopic ${activeSubtopicIndex + 1} of ${subtopics.length}` : 'No subtopics'}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <button
                type="button"
                disabled={!previousSubtopic || generatingContent || markingComplete}
                onClick={() => previousSubtopic && void handleSelectSubtopic(previousSubtopic)}
                aria-label={previousSubtopic ? `Go to previous subtopic: ${previousSubtopic.title}` : 'No previous subtopic'}
                className="min-w-0 flex items-center gap-2 p-3 rounded-lg border border-slate-200 dark:border-slate-800 text-left transition-colors hover:border-blue-400 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <ArrowLeft className="w-4 h-4 shrink-0 text-slate-500" />
                <span className="min-w-0">
                  <span className="block text-[11px] font-medium text-slate-500 dark:text-slate-400">Previous subtopic</span>
                  <span className="block text-sm font-semibold text-slate-800 dark:text-slate-200 truncate">
                    {previousSubtopic?.title || 'No previous subtopic'}
                  </span>
                  {previousSubtopic && (
                    <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                      {previousSubtopic.status === 'completed' ? 'Done' : 'Not completed'}
                    </span>
                  )}
                </span>
              </button>

              <div
                aria-current="step"
                className="min-w-0 p-3 rounded-lg border border-blue-300 dark:border-blue-700 bg-blue-50/70 dark:bg-blue-950/40"
              >
                <span className="block text-[11px] font-semibold text-blue-700 dark:text-blue-300">Current subtopic</span>
                <span className="block text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                  {activeSubtopic?.title || 'Select a subtopic'}
                </span>
                {activeSubtopic && (
                  <span className="block text-[11px] text-blue-700 dark:text-blue-300">
                    {activeSubtopic.status === 'completed' ? 'Completed' : 'In progress'}
                  </span>
                )}
              </div>

              <button
                type="button"
                disabled={!nextSubtopic || generatingContent || markingComplete}
                onClick={() => nextSubtopic && void handleSelectSubtopic(nextSubtopic)}
                aria-label={nextSubtopic ? `Go to next subtopic: ${nextSubtopic.title}` : 'No next subtopic'}
                className="min-w-0 flex items-center justify-end gap-2 p-3 rounded-lg border border-slate-200 dark:border-slate-800 text-right transition-colors hover:border-blue-400 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <span className="min-w-0">
                  <span className="block text-[11px] font-medium text-slate-500 dark:text-slate-400">Next subtopic</span>
                  <span className="block text-sm font-semibold text-slate-800 dark:text-slate-200 truncate">
                    {nextSubtopic?.title || 'No next subtopic'}
                  </span>
                  {nextSubtopic && (
                    <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                      {nextSubtopic.status === 'completed' ? 'Done' : 'Up next'}
                    </span>
                  )}
                </span>
                <ArrowRight className="w-4 h-4 shrink-0 text-slate-500" />
              </button>
            </div>
          </section>

          {/* Active Subtopic Lesson */}
          {activeSubtopic && (
            <div className="space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Subtopic {activeSubtopic.orderIndex + 1} of {subtopics.length}
                  </p>
                  <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
                    {activeSubtopic.title}
                  </h2>
                </div>

                {activeSubtopic.status === 'completed' ? (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 rounded-lg self-start sm:self-auto">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Done</span>
                  </span>
                ) : (
                  <button
                    type="button"
                    disabled={markingComplete || generatingContent}
                    onClick={() => void handleMarkSubtopicDone()}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors disabled:opacity-60 self-start sm:self-auto"
                  >
                    {markingComplete ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <CheckCircle2 className="w-4 h-4" />
                    )}
                    <span>
                      {completedSubtopicsCount + 1 >= subtopics.length
                        ? 'Mark as Done'
                        : 'Done & Next'}
                    </span>
                  </button>
                )}
              </div>

              {generatingContent ? (
                <div className="p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center space-y-2">
                  <Loader2 className="w-6 h-6 text-blue-700 dark:text-blue-400 animate-spin mx-auto" />
                  <p className="text-sm text-slate-700 dark:text-slate-300">
                    Writing simple notes for &ldquo;{activeSubtopic.title}&rdquo;...
                  </p>
                </div>
              ) : subContent ? (
                <div className="lesson-reading p-5 sm:p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-6">
                  {subContent.overview?.curiosityHook && (
                    <div className="rounded-lg border border-blue-200 bg-blue-50 p-4 dark:border-blue-900 dark:bg-blue-950/30">
                      <p className="text-xs font-semibold uppercase tracking-wide text-blue-700 dark:text-blue-300">
                        Start with a question
                      </p>
                      <p className="mt-1 text-sm font-medium text-slate-800 dark:text-slate-100">
                        {subContent.overview.curiosityHook}
                      </p>
                    </div>
                  )}

                  {/* Overview */}
                  <div className="space-y-1.5">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">Overview</h3>
                    <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
                      {subContent.overview?.introduction}
                    </p>
                  </div>

                  {(subContent.whyLearn?.problemItSolves ||
                    subContent.whyLearn?.whyItWasNeeded ||
                    subContent.whyLearn?.whatIfMissing) && (
                    <div className="space-y-3 pt-4 border-t border-slate-100 dark:border-slate-800">
                      <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                        The Why Behind It
                      </h3>
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                        {subContent.whyLearn.problemItSolves && (
                          <div className="rounded-lg bg-slate-50 p-3 dark:bg-slate-950">
                            <h4 className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                              What problem does it solve?
                            </h4>
                            <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                              {subContent.whyLearn.problemItSolves}
                            </p>
                          </div>
                        )}
                        {subContent.whyLearn.whyItWasNeeded && (
                          <div className="rounded-lg bg-slate-50 p-3 dark:bg-slate-950">
                            <h4 className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                              Why was it needed?
                            </h4>
                            <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                              {subContent.whyLearn.whyItWasNeeded}
                            </p>
                          </div>
                        )}
                        {subContent.whyLearn.whatIfMissing && (
                          <div className="rounded-lg bg-slate-50 p-3 dark:bg-slate-950">
                            <h4 className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                              What if it did not exist?
                            </h4>
                            <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                              {subContent.whyLearn.whatIfMissing}
                            </p>
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Explanation */}
                  <div className="space-y-2 pt-4 border-t border-slate-100 dark:border-slate-800">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">Simple Explanation</h3>
                    <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                      {subContent.overview?.detailedExplanation}
                    </p>
                    {(subContent.overview?.importantConcepts || []).length > 0 && (
                      <ul className="list-disc pl-5 text-sm text-slate-700 dark:text-slate-200 space-y-1 pt-1">
                        {subContent.overview.importantConcepts.slice(0, 4).map((c, idx) => (
                          <li key={idx}>{c}</li>
                        ))}
                      </ul>
                    )}
                  </div>

                  {/* Why to learn & Where it's used */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-4 border-t border-slate-100 dark:border-slate-800">
                    <div className="space-y-1.5">
                      <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">Why should I learn it?</h3>
                      <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                        {whyLearnExplanation}
                      </p>
                      {subContent.whyLearn?.goalContribution && (
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          How this helps your goal: {subContent.whyLearn.goalContribution}
                        </p>
                      )}
                    </div>
                    <div className="space-y-1.5">
                      <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">Where It Is Used</h3>
                      <ul className="list-disc pl-5 text-sm text-slate-600 dark:text-slate-300 space-y-1">
                        {(subContent.realLifeApplications?.useCases || []).slice(0, 3).map((uc, idx) => (
                          <li key={idx}>{uc}</li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  {/* Practical / Code Examples */}
                  {subContent.practicalExamples?.examples && subContent.practicalExamples.examples.length > 0 && (
                    <div className="space-y-3 pt-4 border-t border-slate-100 dark:border-slate-800">
                      <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                        {subContent.practicalExamples.isProgramming ? 'Practical & Code Example' : 'Practical Example'}
                      </h3>
                      {subContent.practicalExamples.examples.slice(0, 2).map((ex, idx) => (
                        <div key={idx} className="space-y-2">
                          <p className="text-sm font-medium text-slate-800 dark:text-slate-200">{ex.title}</p>
                          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">{ex.explanation}</p>
                          {ex.scenarioContext && (
                            <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-950 p-3 rounded-lg border border-slate-200 dark:border-slate-800">
                              {ex.scenarioContext}
                            </p>
                          )}
                          {ex.codeSnippet && (
                            <pre className="p-3.5 rounded-lg bg-slate-900 text-slate-100 text-xs font-mono overflow-x-auto leading-relaxed">
                              <code>{ex.codeSnippet}</code>
                            </pre>
                          )}
                          {ex.expectedOutput && (
                            <p className="text-xs font-mono text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-950 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800">
                              Output: {ex.expectedOutput}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Quick Practice */}
                  {subContent.practiceExercises && subContent.practiceExercises.length > 0 && (
                    <div className="space-y-3 pt-4 border-t border-slate-100 dark:border-slate-800">
                      <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">Quick Practice</h3>
                      {subContent.practiceExercises.slice(0, 2).map((ex, idx) => (
                        <div
                          key={idx}
                          className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-2"
                        >
                          <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                            {ex.prompt}
                          </p>
                          <div className="flex flex-wrap gap-4">
                            <button
                              type="button"
                              onClick={() => setOpenHints((prev) => ({ ...prev, [idx]: !prev[idx] }))}
                              className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline"
                            >
                              <HelpCircle className="w-3.5 h-3.5" />
                              <span>{openHints[idx] ? 'Hide Hint' : 'Show Hint'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setOpenSolutions((prev) => ({ ...prev, [idx]: !prev[idx] }))}
                              className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 dark:text-emerald-400 hover:underline"
                            >
                              <BookOpen className="w-3.5 h-3.5" />
                              <span>{openSolutions[idx] ? 'Hide Answer' : 'Show Answer'}</span>
                            </button>
                          </div>
                          {openHints[idx] && (
                            <p className="text-xs text-slate-600 dark:text-slate-300 pt-1">
                              Hint: {ex.hint}
                            </p>
                          )}
                          {openSolutions[idx] && (
                            <p className="text-xs text-slate-700 dark:text-slate-200 pt-1 whitespace-pre-line">
                              Answer: {ex.sampleSolution}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ) : null}

              {/* Study Resources (YouTube & Official Docs) */}
              <section className="lesson-reading p-5 sm:p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      Study Videos &amp; Docs
                    </h3>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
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
                  <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-900 dark:text-amber-200">
                    <span>Quiz tip ({lastScore}%): revise {weakConcepts.join(', ')}.</span>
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
                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {[...youtubeResources, ...docResources].map(renderResourceRow)}
                  </div>
                )}

                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs text-slate-500 dark:text-slate-400">Need something else?</span>
                    {QUICK_FEEDBACK_OPTIONS.map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        disabled={loadingResources}
                        onClick={() => void handleRecommendFromFeedback(opt)}
                        className="px-2.5 py-1 text-xs rounded-md border border-slate-200 dark:border-slate-700 hover:border-blue-600 text-slate-700 dark:text-slate-200 disabled:opacity-60"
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
                    className="flex flex-col sm:flex-row gap-2"
                  >
                    <input
                      type="text"
                      maxLength={250}
                      value={feedbackInput}
                      onChange={(e) => setFeedbackInput(e.target.value)}
                      placeholder="Ask for a video style or topic (e.g., beginner Hindi video)"
                      className="flex-1 px-3 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                    />
                    <button
                      type="submit"
                      disabled={loadingResources || !feedbackInput.trim()}
                      className="inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg disabled:opacity-60 whitespace-nowrap"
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

              {/* Bottom Action Row */}
              {activeSubtopic.status !== 'completed' && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={markingComplete || generatingContent}
                    onClick={() => void handleMarkSubtopicDone()}
                    className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors disabled:opacity-60"
                  >
                    {markingComplete ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <CheckCircle2 className="w-4 h-4" />
                    )}
                    <span>
                      {completedSubtopicsCount + 1 >= subtopics.length
                        ? 'Mark as Done & Unlock Topic Quiz'
                        : 'Mark as Done & Next Subtopic'}
                    </span>
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Final Topic Quiz Box */}
          <section className="p-5 sm:p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Final Topic Quiz
              </h2>
              {assessmentUnlocked ? (
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-0.5">
                  All subtopics done! Score {topic.passingScore}%+ to finish &ldquo;{topic.title}&rdquo; and unlock the next topic.
                </p>
              ) : (
                <p className="text-xs sm:text-sm text-amber-800 dark:text-amber-300 mt-0.5">
                  Finish all {subtopics.length} subtopics first ({completedSubtopicsCount}/{subtopics.length} done) to unlock the quiz.
                </p>
              )}
            </div>

            {assessmentUnlocked ? (
              <Link
                to={`/roadmaps/${roadmap.id}/topics/${topic.id}/assessment`}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <span>Start Quiz</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            ) : (
              <button
                type="button"
                disabled
                className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg cursor-not-allowed whitespace-nowrap shrink-0"
              >
                <Lock className="w-4 h-4" />
                <span>Finish Subtopics First</span>
              </button>
            )}
          </section>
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
