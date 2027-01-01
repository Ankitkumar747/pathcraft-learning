import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  CircleDot,
  Code2,
  Dumbbell,
  ExternalLink,
  FileText,
  Flag,
  Focus,
  HelpCircle,
  Lightbulb,
  Loader2,
  Lock,
  MapPin,
  MessageSquare,
  PanelRight,
  RefreshCw,
  Search,
  Sparkles,
  Youtube,
} from 'lucide-react';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { useAuth } from '../context/AuthContext';
import { selectLessonResources } from '../services/resourcePersistencePolicy';
import { lessonSaveNotice } from '../services/contentCachePolicy';
import { apiClient } from '../services/apiClient';
import { TOPIC_CONTENT_VERSION } from '../constants/studyContent';
import { YOUTUBE_RECOMMENDATION_VERSION } from '../constants/youtubeRecommendations';
import { isQualityTopicContent } from '../utils/topicContentQuality';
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
import { 
  getOrGenerateResources, 
  refreshResources,
  deleteLessonResources 
} from '../services/resourceCache';
import type { LearningResource, Roadmap, Subtopic, Topic } from '../types/models';
import { MOTION_VARIANTS } from '../motion/motion';
import { LoadingSkeleton } from '../components/LoadingSkeleton';
import { LessonCodeBlock } from '../components/LessonCodeBlock';
import { LearningContextPanel } from '../components/LearningContextPanel';
import type { LessonSectionNavigationItem } from '../components/LearningContextPanel';
import { isValidHttpUrl } from '../utils/cn';
import { formatFriendlyError } from '../utils/errorFormat';

const QUICK_FEEDBACK_OPTIONS = [
  'Simpler YouTube video',
  'Coding example video',
  'Official docs',
];

const hasLessonText = (value: string | null | undefined): value is string =>
  typeof value === 'string' && value.trim().length > 0;

function LessonPrimarySection({
  id,
  number,
  label,
  title,
  icon,
  children,
}: {
  id: string;
  number: string;
  label: string;
  title: string;
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  const tone = label.toLowerCase();
  return (
    <section
      id={id}
      data-lesson-nav={`${number} — ${label}`}
      className={`lesson-section lesson-primary-section lesson-section-${tone}`}
      aria-labelledby={`${id}-heading`}
    >
      <header className="lesson-section-heading-row">
        <span className="lesson-section-icon">{icon}</span>
        <div>
          <p className="lesson-section-label">{number} — {label}</p>
          <h2 id={`${id}-heading`} className="lesson-section-heading">
            {title}
          </h2>
        </div>
      </header>
      <div className="lesson-primary-section-content">{children}</div>
    </section>
  );
}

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
  const [resourceError, setResourceError] = useState<string | null>(null);
  const [isLoadingResources, setIsLoadingResources] = useState(false);
  const [isRefreshingResources, setIsRefreshingResources] = useState(false);
  const [showMoreResources, setShowMoreResources] = useState(false);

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

    const load = async () => {
      setLoading(true);
      setError(null);
      setRoadmap(null);
      setTopic(null);
      setSubtopics([]);
      setResources([]);
      setResourceError(null);
      try {
        const [roadmapResult, resourcesResult, attemptsResult] = await Promise.allSettled([
          getRoadmapWithTopics(roadmapId),
          getTopicResources(user.uid, topicId),
          getTopicAttempts(user.uid, topicId),
        ]);
        if (cancelled) return;
        if (roadmapResult.status === 'rejected') throw roadmapResult.reason;
        if (attemptsResult.status === 'rejected') throw attemptsResult.reason;

        const { roadmap: rm, topics } = roadmapResult.value;
        const attempts = attemptsResult.value;
        const savedRes = resourcesResult.status === 'fulfilled' ? resourcesResult.value : [];
        const currentTopic = topics.find((t) => t.id === topicId) || null;
        setRoadmap(rm);
        setTopic(currentTopic);
        setResources(savedRes);
        if (resourcesResult.status === 'rejected') setResourceError('CACHE_READ_FAILED');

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
  const lessonContext = {
    roadmapTitle: roadmap?.title,
    roadmapMode: roadmap?.mode,
    subjectOrSkill: roadmap?.subjectOrSkill || '',
    skillLevel: roadmap?.skillLevel,
    learningGoal: roadmap?.learningGoal,
    preferredLanguage: roadmap?.preferredLanguage,
    topicTitle: topic?.title || '',
    subtopicTitle: activeSubtopic?.title,
    subtopics: topic?.subtopics,
    parentLearningObjectives: topic?.learningObjectives,
  };
  const currentLessonIsValid = useMemo(
    () =>
      Boolean(
        roadmap &&
          topic &&
          activeSubtopic &&
          isQualityTopicContent(subContent, lessonContext),
      ),
    [
      roadmap?.title,
      roadmap?.mode,
      roadmap?.subjectOrSkill,
      roadmap?.skillLevel,
      roadmap?.learningGoal,
      roadmap?.preferredLanguage,
      topic?.title,
      topic?.subtopics,
      topic?.learningObjectives,
      activeSubtopic?.title,
      subContent,
    ],
  );
  const lessonContent = currentLessonIsValid ? subContent : undefined;
  const lesson = lessonContent?.lesson;
  const overview = lessonContent?.overview;
  const whyLearn = lessonContent?.whyLearn;
  const applications = lessonContent?.realLifeApplications;
  const studyMaterials = lessonContent?.studyMaterials;
  const learningObjectives = lesson?.learningObjectives?.filter(hasLessonText) ?? [];
  const prerequisites = lesson?.prerequisites?.filter(hasLessonText) ?? [];
  const importantConcepts = overview?.importantConcepts?.filter(hasLessonText) ?? [];
  const whyContentItems = [
    { heading: 'The problem it solves', content: whyLearn?.problemItSolves },
    { heading: 'Why it was needed', content: whyLearn?.whyItWasNeeded },
    { heading: 'If it were missing', content: whyLearn?.whatIfMissing },
    { heading: 'Why it matters', content: whyLearn?.importance },
    { heading: 'Knowledge you gain', content: whyLearn?.knowledgeProvided },
    { heading: 'How it supports your goal', content: whyLearn?.goalContribution },
  ].filter(
    (item): item is { heading: string; content: string } => hasLessonText(item.content),
  );
  const conceptSections = (lesson?.sections ?? []).filter(
    (section) =>
      section &&
      (hasLessonText(section.title) ||
        hasLessonText(section.explanation) ||
        Boolean(section.steps?.some(hasLessonText)) ||
        hasLessonText(section.formula) ||
        Boolean(section.table?.headers?.length && section.table.rows?.length)),
  );
  const practicalExamples = (lessonContent?.practicalExamples?.examples ?? []).filter(
    (example) =>
      example &&
      (hasLessonText(example.title) ||
        hasLessonText(example.explanation) ||
        hasLessonText(example.scenarioContext) ||
        Boolean(example.workedSteps?.some(hasLessonText)) ||
        hasLessonText(example.codeSnippet) ||
        hasLessonText(example.codeExplanation) ||
        hasLessonText(example.expectedOutput)),
  );
  const commonMistakes = (lesson?.commonMistakes ?? []).filter(
    (item) =>
      item &&
      (hasLessonText(item.mistake) ||
        hasLessonText(item.correction) ||
        hasLessonText(item.explanation)),
  );
  const practiceExercises = (lessonContent?.practiceExercises ?? []).filter(
    (exercise) =>
      exercise &&
      (hasLessonText(exercise.title) ||
        hasLessonText(exercise.prompt) ||
        hasLessonText(exercise.hint) ||
        hasLessonText(exercise.sampleSolution)),
  ).slice(0, 2);
  const useCases = (applications?.useCases?.filter(hasLessonText) ?? []).slice(0, 3);
  const dependentFutureTopics = whyLearn?.dependentFutureTopics?.filter(hasLessonText) ?? [];
  const practicalTasks = topic?.practicalTasks?.filter(hasLessonText) ?? [];
  const suggestedProjects = topic?.suggestedProjects?.filter(hasLessonText) ?? [];
  const revisionPoints = (studyMaterials?.revisionPoints?.filter(hasLessonText) ?? []).slice(0, 4);

  const hasWhatContent = Boolean(
    hasLessonText(overview?.curiosityHook) ||
      hasLessonText(overview?.introduction) ||
      hasLessonText(overview?.detailedExplanation) ||
      importantConcepts.length,
  );
  const hasHowContent = Boolean(conceptSections.length || practicalExamples.length || commonMistakes.length);
  const hasWhereContent = Boolean(
    useCases.length ||
      hasLessonText(applications?.industryApplications) ||
      hasLessonText(applications?.projectExamples) ||
      dependentFutureTopics.length,
  );
  const hasPracticeContent = Boolean(
    practiceExercises.length || practicalTasks.length || suggestedProjects.length,
  );
  const hasTakeaways = Boolean(hasLessonText(studyMaterials?.topicNotes) || revisionPoints.length);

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
    topic &&
    topic.status !== 'locked' &&
    topic.status !== 'skipped' &&
    (topic.status === 'completed' || allSubtopicsCompleted)
  );

  // Extract values for useEffect dependency arrays (avoid optional chaining in arrays)
  const activeSubtopicContentCached = activeSubtopic?.contentCached;
  const activeSubtopicContentVersion = activeSubtopic?.content?.contentVersion;
  const roadmapSkillLevel = roadmap?.skillLevel;
  const roadmapLearningGoal = roadmap?.learningGoal;
  const roadmapPreferredLanguage = roadmap?.preferredLanguage;
  const userId = user?.uid;
  const roadmapSubjectOrSkill = roadmap?.subjectOrSkill;
  const roadmapTitle = roadmap?.title;
  const roadmapMode = roadmap?.mode;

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
      skillLevel: roadmap.skillLevel,
      learningGoal: roadmap.learningGoal || '',
      preferredLanguage: roadmap.preferredLanguage || 'English',
      learningObjectives: topic.learningObjectives,
    };

    const loadSubtopicDetails = async () => {
      if (
        !activeSubtopic.contentCached ||
        !activeSubtopic.content ||
        !isQualityTopicContent(activeSubtopic.content, {
          roadmapTitle: roadmap.title,
          roadmapMode: roadmap.mode,
          subjectOrSkill: roadmap.subjectOrSkill,
          skillLevel: roadmap.skillLevel,
          learningGoal: roadmap.learningGoal,
          preferredLanguage: roadmap.preferredLanguage,
          topicTitle: topic.title,
          subtopicTitle: activeSubtopic.title,
          subtopics: topic.subtopics,
          parentLearningObjectives: topic.learningObjectives,
        })
      ) {
        setGeneratingContent(true);
        setError(null);
        try {
          const result = await apiClient.generateTopicContent(contentRequest);
          const generated = result.value;
          if (!cancelled) {
            setCacheNotice(null);
            setSubtopics((prev) =>
              prev.map((s) =>
                s.id === activeSubtopic.id
                  ? {
                      ...s,
                      contentCached: false,
                      content: { ...generated, contentVersion: TOPIC_CONTENT_VERSION },
                    }
                  : s
              )
            );
            try {
              await saveSubtopicContent(activeSubtopic.id, generated);
              if (!cancelled) {
                setCacheNotice(lessonSaveNotice(result, true));
                setSubtopics((prev) =>
                  prev.map((s) =>
                    s.id === activeSubtopic.id ? { ...s, contentCached: true } : s
                  )
                );
              }
            } catch {
              if (!cancelled) setCacheNotice(lessonSaveNotice(result, false));
            }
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
            if (!cancelled && !result.cacheWarning && !result.cacheHit) {
              setCacheNotice('Saved lesson content for future reuse.');
            }
          })
          .catch(() => {
            // The current lesson was already loaded from the learner's saved subtopic.
            console.warn(JSON.stringify({ event: 'lesson_cache_backfill_failed' }));
          });
      }

    };

    void loadSubtopicDetails();
    return () => {
      cancelled = true;
    };
  }, [
    roadmapId,
    topicId,
    activeSubtopicId,
    userId,
  ]);

  const loadResources = async () => {
    if (!user || !roadmap || !topic || !activeSubtopic) return;
    setIsLoadingResources(true);
    setResourceError(null);
    try {
      const loaded = await getOrGenerateResources({
        userId: user.uid,
        roadmapId: roadmap.id,
        topicId: topic.id,
        subtopicId: activeSubtopic.id,
        subtopicTitle: activeSubtopic.title,
        topicTitle: topic.title,
        subjectOrSkill: roadmap.subjectOrSkill,
        subtopics: topic.subtopics,
        weakConcepts,
        lastScore,
        learningGoal: roadmap.learningGoal || '',
        skillLevel: roadmap.skillLevel,
        preferredLanguage: roadmap.preferredLanguage || 'English',
        learningObjectives: topic.learningObjectives,
        coveredConcepts: [
          ...importantConcepts,
          ...conceptSections.map((section) => section.title).filter(hasLessonText),
          ...practicalExamples.map((example) => example.title).filter(hasLessonText),
        ],
      });
      if (loaded.length > 0) {
        setResources((previous) => {
          const urls = new Set(previous.map((resource) => resource.url));
          return [...loaded.filter((resource) => !urls.has(resource.url)), ...previous];
        });
      }
    } catch (error) {
      setResourceError(error instanceof Error && error.message === 'CACHE_READ_FAILED'
        ? 'CACHE_READ_FAILED'
        : 'GENERATION_FAILED');
    } finally {
      setIsLoadingResources(false);
    }
  };

  const handleGenerateResources = async () => {
    if (!user || !roadmap || !topic || !activeSubtopic) return;
    setIsLoadingResources(true);
    setResourceError(null);
    try {
      const generated = await getOrGenerateResources({
        userId: user.uid,
        roadmapId: roadmap.id,
        topicId: topic.id,
        subtopicId: activeSubtopic.id,
        subtopicTitle: activeSubtopic.title,
        topicTitle: topic.title,
        subjectOrSkill: roadmap.subjectOrSkill,
        subtopics: topic.subtopics,
        weakConcepts,
        lastScore,
        learningGoal: roadmap.learningGoal || '',
        skillLevel: roadmap.skillLevel,
        preferredLanguage: roadmap.preferredLanguage || 'English',
        learningObjectives: topic.learningObjectives,
        coveredConcepts: [
          ...importantConcepts,
          ...conceptSections.map((section) => section.title).filter(hasLessonText),
          ...practicalExamples.map((example) => example.title).filter(hasLessonText),
        ],
        forceRefresh: true,
      });
      if (generated.length > 0) {
        setResources((previous) => {
          const urls = new Set(previous.map((resource) => resource.url));
          return [...generated.filter((resource) => !urls.has(resource.url)), ...previous];
        });
      }
    } catch {
      setResourceError('GENERATION_FAILED');
    } finally {
      setIsLoadingResources(false);
    }
  };

  const handleRefreshResources = async () => {
    if (!user || !roadmap || !topic || !activeSubtopic) return;
    setIsRefreshingResources(true);
    setResourceError(null);
    try {
      const generated = await refreshResources({
        userId: user.uid,
        roadmapId: roadmap.id,
        topicId: topic.id,
        subtopicId: activeSubtopic.id,
        subtopicTitle: activeSubtopic.title,
        topicTitle: topic.title,
        subjectOrSkill: roadmap.subjectOrSkill,
        subtopics: topic.subtopics,
        weakConcepts,
        lastScore,
        learningGoal: roadmap.learningGoal || '',
        skillLevel: roadmap.skillLevel,
        preferredLanguage: roadmap.preferredLanguage || 'English',
        learningObjectives: topic.learningObjectives,
        coveredConcepts: [
          ...importantConcepts,
          ...conceptSections.map((section) => section.title).filter(hasLessonText),
          ...practicalExamples.map((example) => example.title).filter(hasLessonText),
        ],
      });
      setResources(generated);
    } catch {
      setResourceError('REFRESH_FAILED');
    } finally {
      setIsRefreshingResources(false);
    }
  };

  useEffect(() => {
    if (!activeSubtopic || activeSubtopic.id !== activeSubtopicId || topic?.status === 'locked') return;
    setResourceError(null);
    setShowMoreResources(false);
    void loadResources();
  }, [activeSubtopicId, userId, roadmapId, topicId]);

  const activeSubtopicResources = useMemo(() => {
    if (!activeSubtopic || !roadmap || !topic || !user) return [];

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
        (resource.subtopicId === activeSubtopic.id || !resource.subtopicId) &&
        !standardUrls.has(resource.url)
    );

    return selectLessonResources([...standardResources, ...additionalResources]);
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
    : [
        ...youtubeResources.slice(0, 3),
        ...docResources.slice(0, 3),
      ];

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
        skillLevel: roadmap.skillLevel,
        learningGoal: roadmap.learningGoal || '',
        preferredLanguage: roadmap.preferredLanguage || 'English',
        learningObjectives: topic.learningObjectives,
      }, { bypassCache: true });
      const generated = result.value;
      setCacheNotice(null);
      setSubtopics((prev) =>
        prev.map((s) =>
          s.id === activeSubtopic.id
            ? {
                ...s,
                contentCached: false,
                content: { ...generated, contentVersion: TOPIC_CONTENT_VERSION },
              }
            : s
        )
      );
      try {
        await saveSubtopicContent(activeSubtopic.id, generated);
        setSubtopics((prev) =>
          prev.map((s) =>
            s.id === activeSubtopic.id ? { ...s, contentCached: true } : s
          )
        );
      } catch {
        setCacheNotice(lessonSaveNotice(result, false));
      }
    } catch (err) {
      setError(formatFriendlyError(err, 'Unable to refresh lesson.'));
    } finally {
      setGeneratingContent(false);
    }
  };

  const handleRecommendFromFeedback = async (customFeedback?: string) => {
    if (!user || !roadmap || !topic || !activeSubtopic || isLoadingResources) return;
    const noteToSend = (customFeedback ?? feedbackInput).trim();
    setError(null);
    setFeedbackSuccess(null);
    setIsLoadingResources(true);
    try {
      const generated = await getOrGenerateResources({
        userId: user.uid,
        roadmapId: roadmap.id,
        topicId: topic.id,
        subtopicId: activeSubtopic.id,
        subtopicTitle: activeSubtopic.title,
        topicTitle: topic.title,
        subjectOrSkill: roadmap.subjectOrSkill,
        subtopics: topic.subtopics,
        weakConcepts,
        feedbackNote: noteToSend,
        lastScore,
        learningGoal: roadmap.learningGoal || '',
        skillLevel: roadmap.skillLevel,
        preferredLanguage: roadmap.preferredLanguage || 'English',
        learningObjectives: topic.learningObjectives,
        coveredConcepts: [
          ...importantConcepts,
          ...conceptSections.map((section) => section.title).filter(hasLessonText),
          ...practicalExamples.map((example) => example.title).filter(hasLessonText),
        ],
        forceRefresh: true,
      });
      if (generated.length > 0) {
        const existingUrls = new Set(
          resources.filter((p) => p.subtopicId === activeSubtopic.id).map((p) => p.url)
        );
        const uniqueNew = generated.filter((p) => !p.url || !existingUrls.has(p.url));
        setResources((prev) => [...uniqueNew, ...prev]);
        setFeedbackSuccess('Updated study links for you.');
        if (!customFeedback) setFeedbackInput('');
      }
    } catch (err) {
      setError(formatFriendlyError(err, 'Unable to fetch recommendations.'));
    } finally {
      setIsLoadingResources(false);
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
    const verificationDetail =
      'verificationDetail' in res && typeof res.verificationDetail === 'string'
        ? res.verificationDetail
        : '';
    const metadataMatched =
      verificationDetail === 'metadata_matched' ||
      (res.resourceType === 'youtube' &&
        res.verificationStatus === 'verified' &&
        res.recommendationVersion === YOUTUBE_RECOMMENDATION_VERSION);
    const verificationLabel =
      metadataMatched
        ? 'Metadata matched'
        : res.verificationStatus === 'verified'
        ? 'Availability checked'
        : res.verificationStatus === 'ai_suggested'
          ? 'Verification unavailable'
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
          {res.resourceType === 'youtube' && res.thumbnailUrl ? (
            <img
              src={res.thumbnailUrl}
              alt=""
              loading="lazy"
              className="mt-0.5 h-12 w-20 shrink-0 rounded-md object-cover"
            />
          ) : (
            <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
              {res.resourceType === 'youtube' ? (
                <Youtube className="h-4 w-4 text-red-600 dark:text-red-400" aria-hidden="true" />
              ) : (
                <FileText className="h-4 w-4 text-indigo-700 dark:text-indigo-300" aria-hidden="true" />
              )}
            </span>
          )}
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-zinc-500 dark:text-zinc-400">
              <span className="font-medium text-zinc-700 dark:text-zinc-300">
                {res.resourceType === 'youtube'
                  ? res.channelTitle || res.platform || 'YouTube'
                  : res.platform}
              </span>
              <span aria-hidden="true">·</span>
              <span
                title={
                  res.verificationStatus === 'verified'
                    ? metadataMatched
                      ? 'YouTube confirms this video is public and embeddable. Educational accuracy and quality were not assessed.'
                      : 'Only HTTP reachability was checked. Educational accuracy and quality were not assessed.'
                    : undefined
                }
              >
                {verificationLabel}
              </span>
            </div>
            <h4 className="lesson-resource-title break-words">{res.title}</h4>
            {res.resourceType === 'youtube' && (
              <div className="flex flex-wrap gap-x-3 gap-y-1 text-[10px] text-zinc-500 dark:text-zinc-400">
                {res.duration && <span>{res.duration}</span>}
                {typeof res.viewCount === 'number' && <span>{res.viewCount.toLocaleString()} views</span>}
                {typeof res.likeCount === 'number' && <span>{res.likeCount.toLocaleString()} likes</span>}
                {typeof res.commentCount === 'number' && <span>{res.commentCount.toLocaleString()} comments</span>}
                {res.publishedAt && (
                  <span>{new Date(res.publishedAt).toLocaleDateString()}</span>
                )}
              </div>
            )}
            <p className="max-w-2xl break-words text-xs leading-relaxed text-zinc-600 dark:text-zinc-300">
              {res.description}
            </p>
            {res.coveredConcepts && res.coveredConcepts.length > 0 && (
              <p className="text-[11px] text-emerald-700 dark:text-emerald-300">
                Covered concepts: {res.coveredConcepts.join(', ')}
              </p>
            )}
            {res.missingConcepts && res.missingConcepts.length > 0 && (
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                Metadata could not confirm: {res.missingConcepts.join(', ')}
              </p>
            )}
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
              <span>
                {res.resourceType === 'youtube' ? 'Watch Video' : 'Open Documentation'}
              </span>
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
                aria-label={currentLessonIsValid ? 'Regenerate lesson' : 'Retry lesson generation'}
                title={currentLessonIsValid ? 'Regenerate lesson' : 'Retry lesson generation'}
                className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-medium text-slate-600  hover:bg-slate-100 hover:text-slate-900 disabled:opacity-60 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${generatingContent ? 'motion-spinner' : ''}`} />
                <span className="hidden xl:inline">
                  {currentLessonIsValid ? 'Refresh lesson' : 'Retry lesson'}
                </span>
              </button>
            )}
                {topic.status !== 'locked' && (
                  <button
                    type="button"
                    onClick={openTutor}
                    aria-label="Ask the AI Tutor about this lesson"
                    aria-expanded={tutorOpen}
                    className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-medium text-indigo-700  hover:bg-indigo-50 dark:text-indigo-300 dark:hover:bg-indigo-950/40"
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
                  className={`inline-flex h-9 w-9 items-center justify-center rounded-lg  focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-600 ${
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
                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-zinc-600  hover:bg-zinc-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-600 disabled:cursor-not-allowed disabled:opacity-50 dark:text-zinc-300 dark:hover:bg-zinc-800"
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
          <h1 className="text-xl font-bold mb-2">
            {error ? 'Unable to load topic' : 'Topic not found'}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            {error || 'Use the navigation above to return to your roadmap.'}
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
            <div
              role="alert"
              className="p-3.5 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-sm text-red-700 dark:text-red-300"
            >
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
            <div key={activeSubtopic.id} className="lesson-transition min-w-0">
              <header className="lesson-header">
                <div className="lesson-header-meta">
                  <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-indigo-700 dark:text-indigo-300">
                    Lesson {activeSubtopicIndex + 1} of {subtopics.length}
                  </p>
                  <p className="lesson-header-status">
                    {activeSubtopic.status === 'completed' ? (
                      <>
                        <CheckCircle2 className="lesson-completion-check-done h-4 w-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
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
                <div>
                  <h1 className="text-[28px] font-semibold leading-tight tracking-tight text-zinc-950 dark:text-zinc-50 sm:text-[32px]">
                    {lesson
                      ? lesson.title
                      : activeSubtopic.title}
                  </h1>
                  {hasLessonText(lesson?.description) && (
                    <p className="lesson-header-description">{lesson.description}</p>
                  )}
                  {prerequisites.length > 0 && (
                    <p className="lesson-prerequisites">
                      <strong>Before you begin:</strong> {prerequisites.join('; ')}
                    </p>
                  )}
                </div>
                {learningObjectives.length > 0 && (
                  <div className="lesson-header-objectives">
                    <h2>Learning objectives</h2>
                    <ul className="lesson-objectives-list">
                      {learningObjectives.map((objective, index) => (
                        <li key={index}>
                          <CheckCircle2 className="mt-1 h-4 w-4 shrink-0 text-indigo-500" aria-hidden="true" />
                          <span>{objective}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </header>

              <div className="lesson-sections-container">
              {generatingContent ? (
                <div role="status" className="lesson-generation-status py-6 text-sm text-slate-600 dark:text-slate-300">
                  <p>
                    Preparing the lesson for &ldquo;{activeSubtopic.title}&rdquo;...
                  </p>
                  <LoadingSkeleton rows={3} />
                </div>
              ) : currentLessonIsValid && lesson ? (
                <article className="lesson-reading lesson-article">
                  {hasWhatContent && (
                    <LessonPrimarySection
                      id={getLessonSectionId('what')}
                      number="01"
                      label="WHAT"
                      title="Understanding the Concept"
                      icon={<BookOpen className="h-4 w-4" aria-hidden="true" />}
                    >
                      {hasLessonText(overview?.curiosityHook) && (
                        <blockquote className="lesson-question-callout">
                          <p>{overview.curiosityHook}</p>
                        </blockquote>
                      )}
                      {hasLessonText(overview?.introduction) && (
                        <p className="whitespace-pre-line">{overview.introduction}</p>
                      )}
                      {hasLessonText(overview?.detailedExplanation) && (
                        <p className="whitespace-pre-line">{overview.detailedExplanation}</p>
                      )}
                      {importantConcepts.length > 0 && (
                        <ul className="lesson-concept-list">
                          {importantConcepts.map((concept, index) => (
                            <li key={index}>{concept}</li>
                          ))}
                        </ul>
                      )}
                    </LessonPrimarySection>
                  )}

                  {whyContentItems.length > 0 && (
                    <LessonPrimarySection
                      id={getLessonSectionId('why')}
                      number="02"
                      label="WHY"
                      title="Why It Matters"
                      icon={<Lightbulb className="h-4 w-4" aria-hidden="true" />}
                    >
                      <p className="whitespace-pre-line">
                        {whyContentItems.map((item) => item.content).join(' ')}
                      </p>
                    </LessonPrimarySection>
                  )}

                  {hasHowContent && (
                    <LessonPrimarySection
                      id={getLessonSectionId('how')}
                      number="03"
                      label="HOW"
                      title="Working and Implementation"
                      icon={<Code2 className="h-4 w-4" aria-hidden="true" />}
                    >
                      {conceptSections.length > 0 && (
                        <div className="lesson-concept-sections">
                          {conceptSections.map((section, index) => (
                            <div key={`${section.title}-${index}`} className="lesson-concept-section">
                              {hasLessonText(section.title) && <h3>{section.title}</h3>}
                              {hasLessonText(section.explanation) && (
                                <p className="whitespace-pre-line">{section.explanation}</p>
                              )}
                              {section.steps?.some(hasLessonText) && (
                                <ol>
                                  {section.steps.filter(hasLessonText).map((step, stepIndex) => (
                                    <li key={stepIndex}>{step}</li>
                                  ))}
                                </ol>
                              )}
                              {hasLessonText(section.formula) && (
                                <div className="lesson-formula">
                                  <code>{section.formula}</code>
                                </div>
                              )}
                              {section.table?.headers?.length && section.table.rows?.length ? (
                                <div className="lesson-table-scroll" role="region" aria-label={`${section.title || 'Lesson'} table`} tabIndex={0}>
                                  <table>
                                    <thead>
                                      <tr>
                                        {section.table.headers.map((header, headerIndex) => (
                                          <th key={headerIndex} scope="col">{header}</th>
                                        ))}
                                      </tr>
                                    </thead>
                                    <tbody>
                                      {section.table.rows.map((row, rowIndex) => (
                                        <tr key={rowIndex}>
                                          {row.map((cell, cellIndex) => (
                                            <td key={cellIndex}>{cell}</td>
                                          ))}
                                        </tr>
                                      ))}
                                    </tbody>
                                  </table>
                                </div>
                              ) : null}
                            </div>
                          ))}
                        </div>
                      )}

                      {practicalExamples.length > 0 && (
                        <div className="lesson-how-group">
                          <h3 className="lesson-subsection-heading">Practical examples</h3>
                          {practicalExamples.map((example, index) => (
                            <div key={`${example.title}-${index}`} className="lesson-example">
                              {hasLessonText(example.title) && <h4>{example.title}</h4>}
                              {hasLessonText(example.explanation) && (
                                <p className="whitespace-pre-line">{example.explanation}</p>
                              )}
                              {hasLessonText(example.scenarioContext) && (
                                <p className="lesson-scenario whitespace-pre-line">{example.scenarioContext}</p>
                              )}
                              {example.workedSteps?.some(hasLessonText) && (
                                <ol className="lesson-worked-steps">
                                  {example.workedSteps.filter(hasLessonText).map((step, stepIndex) => (
                                    <li key={stepIndex}>{step}</li>
                                  ))}
                                </ol>
                              )}
                              {hasLessonText(example.codeSnippet) && (
                                <LessonCodeBlock
                                  code={example.codeSnippet}
                                  language={example.codeLanguage}
                                  title={example.title}
                                />
                              )}
                              {hasLessonText(example.codeExplanation) && (
                                <p className="whitespace-pre-line">{example.codeExplanation}</p>
                              )}
                              {hasLessonText(example.expectedOutput) && (
                                <div className="lesson-expected-output">
                                  <span>Expected output</span>
                                  <pre>{example.expectedOutput}</pre>
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      )}

                      {commonMistakes.length > 0 && (
                        <div className="lesson-how-group">
                          <h3 className="lesson-subsection-heading">Common mistakes</h3>
                          <ul className="lesson-mistakes">
                            {commonMistakes.map((item, index) => (
                              <li key={index}>
                                {hasLessonText(item.mistake) && <p><strong>Common mistake:</strong> {item.mistake}</p>}
                                {hasLessonText(item.correction) && <p><strong>Correction:</strong> {item.correction}</p>}
                                {hasLessonText(item.explanation) && <p>{item.explanation}</p>}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </LessonPrimarySection>
                  )}

                  {hasWhereContent && (
                    <LessonPrimarySection
                      id={getLessonSectionId('where')}
                      number="04"
                      label="WHERE"
                      title="Real-World Applications"
                      icon={<MapPin className="h-4 w-4" aria-hidden="true" />}
                    >
                      {useCases.length > 0 && (
                        <div className="lesson-content-block">
                          <h3 className="lesson-subsection-heading">Real-world use cases</h3>
                          <ul className="lesson-use-cases">
                            {useCases.map((useCase, index) => <li key={index}>{useCase}</li>)}
                          </ul>
                        </div>
                      )}
                      {hasLessonText(applications?.industryApplications) && (
                        <div className="lesson-content-block">
                          <h3 className="lesson-subsection-heading">Industry applications</h3>
                          <p className="whitespace-pre-line">{applications.industryApplications}</p>
                        </div>
                      )}
                      {hasLessonText(applications?.projectExamples) && (
                        <div className="lesson-content-block">
                          <h3 className="lesson-subsection-heading">Real-world projects</h3>
                          <p className="whitespace-pre-line">{applications.projectExamples}</p>
                        </div>
                      )}
                      {dependentFutureTopics.length > 0 && (
                        <div className="lesson-content-block">
                          <h3 className="lesson-subsection-heading">Topics this prepares you for</h3>
                          <ul className="lesson-use-cases">
                            {dependentFutureTopics.map((futureTopic, index) => (
                              <li key={index}>{futureTopic}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </LessonPrimarySection>
                  )}

                  {hasPracticeContent && (
                    <LessonPrimarySection
                      id={getLessonSectionId('practice')}
                      number="05"
                      label="PRACTICE"
                      title="Apply Your Knowledge"
                      icon={<Dumbbell className="h-4 w-4" aria-hidden="true" />}
                    >
                      {practiceExercises.length > 0 && (
                        <div className="lesson-practice-list">
                          {practiceExercises.map((exercise, index) => (
                            <article key={index} className="lesson-practice-item">
                              {hasLessonText(exercise.title) && <h3>{exercise.title}</h3>}
                              {hasLessonText(exercise.prompt) && (
                                <p className="font-medium text-zinc-800 dark:text-zinc-100 whitespace-pre-line">
                                  {exercise.prompt}
                                </p>
                              )}
                              {(hasLessonText(exercise.hint) || hasLessonText(exercise.sampleSolution)) && (
                                <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2">
                                  {hasLessonText(exercise.hint) && (
                                    <button
                                      type="button"
                                      aria-expanded={Boolean(openHints[index])}
                                      onClick={() => setOpenHints((prev) => ({ ...prev, [index]: !prev[index] }))}
                                      className="inline-flex min-h-8 items-center gap-1 text-xs font-medium text-indigo-700 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-600 dark:text-indigo-300"
                                    >
                                      <HelpCircle aria-hidden="true" className="h-3.5 w-3.5" />
                                      {openHints[index] ? 'Hide hint' : 'Show hint'}
                                    </button>
                                  )}
                                  {hasLessonText(exercise.sampleSolution) && (
                                    <button
                                      type="button"
                                      aria-expanded={Boolean(openSolutions[index])}
                                      onClick={() =>
                                        setOpenSolutions((prev) => ({ ...prev, [index]: !prev[index] }))
                                      }
                                      className="inline-flex min-h-8 items-center gap-1 text-xs font-medium text-zinc-700 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-600 dark:text-zinc-300"
                                    >
                                      <BookOpen aria-hidden="true" className="h-3.5 w-3.5" />
                                      {openSolutions[index] ? 'Hide solution' : 'Show solution'}
                                    </button>
                                  )}
                                </div>
                              )}
                              {hasLessonText(exercise.hint) && (
                                <div
                                  aria-hidden={!openHints[index]}
                                  inert={!openHints[index]}
                                  className={`lesson-disclosure ${
                                    openHints[index] ? '' : 'lesson-disclosure-closed'
                                  }`}
                                >
                                  <p className="mt-3 whitespace-pre-line text-sm">
                                    <strong>Hint:</strong> {exercise.hint}
                                  </p>
                                </div>
                              )}
                              {hasLessonText(exercise.sampleSolution) && (
                                <div
                                  aria-hidden={!openSolutions[index]}
                                  inert={!openSolutions[index]}
                                  className={`lesson-disclosure ${
                                    openSolutions[index] ? '' : 'lesson-disclosure-closed'
                                  }`}
                                >
                                  <p className="mt-3 whitespace-pre-line text-sm">
                                    <strong>Solution:</strong> {exercise.sampleSolution}
                                  </p>
                                </div>
                              )}
                            </article>
                          ))}
                        </div>
                      )}

                      {practicalTasks.length > 0 && (
                        <div className="lesson-content-block">
                          <h3 className="lesson-subsection-heading">Practical tasks</h3>
                          <ul className="lesson-task-list">
                            {practicalTasks.map((task, index) => <li key={index}><span>{task}</span></li>)}
                          </ul>
                        </div>
                      )}
                      {suggestedProjects.length > 0 && (
                        <div className="lesson-content-block">
                          <h3 className="lesson-subsection-heading">Suggested projects</h3>
                          <ul className="lesson-project-list">
                            {suggestedProjects.map((project, index) => (
                              <li key={index}><span>{project}</span></li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </LessonPrimarySection>
                  )}

                  {hasTakeaways && (
                    <section
                      id={getLessonSectionId('takeaways')}
                      data-lesson-nav="Key takeaways"
                      className="lesson-section lesson-takeaways"
                      aria-labelledby={getLessonSectionId('takeaways-heading')}
                    >
                      <header className="lesson-additional-heading-row">
                        <span className="lesson-additional-icon">
                          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                        </span>
                        <h2 id={getLessonSectionId('takeaways-heading')} className="lesson-section-heading">
                          Key Takeaways
                        </h2>
                      </header>
                      <div className="lesson-additional-content">
                        {hasLessonText(studyMaterials?.topicNotes) && (
                          <p className="lesson-revision-note whitespace-pre-line">{studyMaterials.topicNotes}</p>
                        )}
                        {revisionPoints.length > 0 && (
                          <ul className="lesson-revision-list">
                            {revisionPoints.map((point, index) => <li key={index}><span>{point}</span></li>)}
                          </ul>
                        )}
                      </div>
                    </section>
                  )}
                </article>
              ) : null}
              {/* Study Resources (YouTube & Official Docs) */}
              <section
                id={getLessonSectionId('resources')}
                data-lesson-nav="Learning resources"
                className="lesson-section lesson-resources"
                aria-labelledby={getLessonSectionId('resources-heading')}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="lesson-additional-heading-row">
                    <span className="lesson-additional-icon">
                      <FileText className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <div>
                      <h2 id={getLessonSectionId('resources-heading')} className="lesson-section-heading">
                        Study Videos &amp; Docs
                      </h2>
                      <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                        Topic-matched learning sites, official references, and trusted video lessons.
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {resourceError === 'NO_CACHED_RESOURCES' && (
                      <button
                        type="button"
                        disabled={isLoadingResources}
                        onClick={() => void handleGenerateResources()}
                        className="spatial-magnetic inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
                      >
                        <Search className="h-3.5 w-3.5" />
                        <span>Find new resources</span>
                      </button>
                    )}
                    {resourceError !== 'NO_CACHED_RESOURCES' && activeSubtopicResources.length > 0 && (
                      <button
                        type="button"
                        disabled={isRefreshingResources}
                        onClick={() => void handleRefreshResources()}
                        className="inline-flex items-center gap-1 text-xs font-medium text-indigo-700 hover:text-indigo-800 hover:bg-indigo-50 dark:text-indigo-300 dark:hover:bg-indigo-950/40 disabled:opacity-50"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${isRefreshingResources ? 'motion-spinner' : ''}`} />
                        <span>Find new resources</span>
                      </button>
                    )}
                    {weakConcepts.length > 0 && (
                      <button
                        type="button"
                        disabled={isLoadingResources || isRefreshingResources}
                        onClick={() =>
                          void handleRecommendFromFeedback(`Focus on: ${weakConcepts.join(', ')}`)
                        }
                        className="inline-flex items-center gap-1 text-xs font-medium text-amber-700 hover:text-amber-800 hover:bg-amber-50 dark:text-amber-300 dark:hover:bg-amber-950/40 disabled:opacity-50"
                      >
                        <Sparkles className="h-3.5 w-3.5" />
                        <span>Get links for weak concepts</span>
                      </button>
                    )}
                  </div>
                </div>

                {resourceError === 'CACHE_READ_FAILED' && (
                  <p role="status" className="mt-3 text-sm text-amber-700 dark:text-amber-300">
                    Saved resources are temporarily unavailable. You can continue with this lesson.
                  </p>
                )}
                {!isLoadingResources && !isRefreshingResources && youtubeResources.length === 0 && (
                  <p role="status" className="mt-3 text-sm text-slate-500 dark:text-slate-400">
                    No verified lecture is available for this lesson in your preferred language right now.
                  </p>
                )}
                {isLoadingResources && activeSubtopicResources.length === 0 ? (
                  <LoadingSkeleton rows={2} />
                ) : resourceError === 'NO_CACHED_RESOURCES' ? (
                  <div className="mt-3 flex flex-col items-center justify-center gap-3 text-center text-slate-500 dark:text-slate-400 py-4">
                    <FileText className="h-10 w-10 opacity-50" />
                    <p className="font-medium text-slate-700 dark:text-slate-300">
                      No saved resources for this lesson yet
                    </p>
                    <p className="text-sm text-slate-500 dark:text-slate-400 max-w-xs">
                      Click "Find new resources" to generate and save recommendations for this subtopic.
                    </p>
                    <button
                      type="button"
                      disabled={isLoadingResources}
                      onClick={() => void handleGenerateResources()}
                      className="spatial-magnetic inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
                    >
                      <Search className="h-3.5 w-3.5" />
                      <span>Find new resources</span>
                    </button>
                  </div>
                ) : activeSubtopicResources.length === 0 ? (
                  <div className="mt-3 flex flex-col items-center justify-center gap-2 text-center text-slate-500 dark:text-slate-400 py-4">
                    <FileText className="h-10 w-10 opacity-50" />
                    <p className="text-sm text-slate-500 dark:text-slate-400">No links yet</p>
                    <button
                      type="button"
                      disabled={isLoadingResources}
                      onClick={() => void handleGenerateResources()}
                      className="spatial-magnetic inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
                    >
                      <Search className="h-3.5 w-3.5" />
                      <span>Find new resources</span>
                    </button>
                  </div>
                ) : (
                  <div className="mt-3">
                    {visibleResources.map(renderResourceRow)}
                    {orderedResources.length > 6 && (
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
              </section>
              </div>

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
                      {loadingResources ? <Loader2 className="w-3.5 h-3.5 motion-spinner" /> : <Sparkles className="w-3.5 h-3.5" />}
                      <span>Get Links</span>
                    </button>
                  </form>
                  {feedbackSuccess && (
                    <p className="text-xs text-emerald-700 dark:text-emerald-400">{feedbackSuccess}</p>
                  )}
                </div>

              <div className="lesson-completion">
                <div className="flex items-start gap-2.5">
                  <CheckCircle2
                    className={`lesson-completion-check mt-0.5 h-4 w-4 shrink-0 ${
                      activeSubtopic.status === 'completed'
                        ? 'lesson-completion-check-done text-emerald-700 dark:text-emerald-400'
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
                      <Loader2 className="h-4 w-4 motion-spinner" />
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
              {topic.status === 'skipped' ? (
                <p className="mt-1 text-sm text-amber-700 dark:text-amber-300">
                  This topic is skipped, so it cannot receive an assessment score. You can revisit its lessons anytime.
                </p>
              ) : assessmentUnlocked ? (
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
        <div className={`${MOTION_VARIANTS.backdrop} fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4`} role="dialog" aria-modal="true">
          <form
            onSubmit={handleReportSubmit}
            className={`${MOTION_VARIANTS.dialog} max-w-md w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4`}
          >
            <h3 id="resource-report-heading" className="text-lg font-bold text-slate-900 dark:text-slate-100">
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
