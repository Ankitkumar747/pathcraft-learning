import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ClipboardCheck,
  ExternalLink,
  Flag,
  Loader2,
  Lock,
  PanelRight,
  RotateCcw,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { useAuth } from '../context/AuthContext';
import { apiClient } from '../services/apiClient';
import {
  ensureTopicSubtopics,
  getRoadmapWithTopics,
  getTopicAttempts,
  saveTopicResources,
} from '../services/firestoreService';
import type {
  AssessmentAttempt,
  AssessmentQuestion,
  GradedQuestionResult,
  LearningResource,
  Roadmap,
  Subtopic,
  Topic,
} from '../types/models';
import { LoadingSkeleton } from '../components/LoadingSkeleton';
import { formatDate, isValidHttpUrl } from '../utils/cn';
import { formatFriendlyError } from '../utils/errorFormat';

type GradedResult = {
  score: number;
  passingScore: number;
  passed: boolean;
  correctCount: number;
  totalQuestions: number;
  weakConcepts: string[];
  resultsSummary: GradedQuestionResult[];
  unlockedTopicTitles: string[];
};

type ExamViolationSource = 'visibility' | 'fullscreen' | 'copy' | 'cut' | 'paste' | 'contextmenu';

function AnimatedScore({ score }: { score: number }) {
  const [displayScore, setDisplayScore] = useState(0);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setDisplayScore(score);
      return;
    }

    const startTime = performance.now();
    const duration = 700;
    let frame = 0;
    const update = (now: number) => {
      const progress = Math.min(1, (now - startTime) / duration);
      const easedProgress = 1 - (1 - progress) ** 3;
      setDisplayScore(Math.round(score * easedProgress));
      if (progress < 1) frame = requestAnimationFrame(update);
    };

    frame = requestAnimationFrame(update);
    return () => cancelAnimationFrame(frame);
  }, [score]);

  return <>{displayScore}</>;
}

function AssessmentConfetti() {
  return (
    <div aria-hidden="true" className="assessment-confetti">
      {Array.from({ length: 14 }, (_, index) => (
        <span
          key={index}
          className={`assessment-confetti-piece assessment-confetti-direction-${index % 6}`}
          style={{
            left: `${8 + ((index * 31) % 84)}%`,
            animationDelay: `${(index % 4) * 35}ms`,
          }}
        />
      ))}
    </div>
  );
}

function createViolationId() {
  return window.crypto?.randomUUID
    ? window.crypto.randomUUID()
    : `${Date.now()}_${Math.random().toString(36).slice(2)}`;
}

export function TopicAssessmentPage() {
  const { roadmapId, topicId } = useParams<{ roadmapId: string; topicId: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [roadmap, setRoadmap] = useState<Roadmap | null>(null);
  const [topic, setTopic] = useState<Topic | null>(null);
  const [allTopics, setAllTopics] = useState<Topic[]>([]);
  const [subtopics, setSubtopics] = useState<Subtopic[]>([]);
  const [attempts, setAttempts] = useState<AssessmentAttempt[]>([]);

  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [passingScore, setPassingScore] = useState(70);
  const [assessmentId, setAssessmentId] = useState<string | null>(null);
  const [questions, setQuestions] = useState<AssessmentQuestion[]>([]);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const answersRef = useRef<Record<string, number>>({});
  const progressSaveQueue = useRef<Promise<void>>(Promise.resolve());
  const assessmentStartInProgress = useRef(false);
  const submittingRef = useRef(false);
  const endingRef = useRef(false);
  const examActiveRef = useRef(false);
  const fullscreenEnteredRef = useRef(false);
  const submissionSucceededRef = useRef(false);
  const recentViolationAtRef = useRef({ visibility: 0, fullscreen: 0, cut: 0 });
  const autoSubmitAttemptedRef = useRef<string | null>(null);
  const recordViolationRef = useRef<(source: ExamViolationSource) => void>(() => undefined);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [reviewLaterIds, setReviewLaterIds] = useState<Set<string>>(new Set());
  const [submitDialogOpen, setSubmitDialogOpen] = useState(false);
  const [endDialogOpen, setEndDialogOpen] = useState(false);
  const [ending, setEnding] = useState(false);
  const [leaveDialogOpen, setLeaveDialogOpen] = useState(false);
  const [pendingNavigation, setPendingNavigation] = useState<string | null>(null);
  const [attemptHistoryExpanded, setAttemptHistoryExpanded] = useState(false);
  const [navigatorOpen, setNavigatorOpen] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(min-width: 1200px)').matches
  );

  const [gradedResult, setGradedResult] = useState<GradedResult | null>(null);
  const [resultTab, setResultTab] = useState<'overview' | 'answers' | 'weak'>('overview');
  const [answerFilter, setAnswerFilter] = useState<'all' | 'correct' | 'incorrect'>('all');
  const [feedbackResources, setFeedbackResources] = useState<LearningResource[]>([]);
  const [loadingFeedbackRes, setLoadingFeedbackRes] = useState(false);
  const [violationCount, setViolationCount] = useState(0);
  const [examNotice, setExamNotice] = useState('');
  const [fullscreenActive, setFullscreenActive] = useState(false);

  const loadContext = async () => {
    if (!roadmapId || !topicId || !user) return;
    setLoading(true);
    setError(null);
    try {
      const [{ roadmap: rm, topics }, topicAttempts] = await Promise.all([
        getRoadmapWithTopics(roadmapId),
        getTopicAttempts(user.uid, topicId),
      ]);
      setRoadmap(rm);
      setAllTopics(topics);
      const current = topics.find((item) => item.id === topicId) || null;
      setTopic(current);
      if (current) {
        setPassingScore(current.passingScore || 70);
        const subs = await ensureTopicSubtopics({ userId: user.uid, topic: current });
        setSubtopics(subs);
        const eligible =
          current.status === 'completed' ||
          (current.status === 'unlocked' && subs.every((item) => item.status === 'completed'));
        if (eligible) {
          const { session } = await apiClient.restoreAssessment({ topicId: current.id });
          if (session) {
            setAssessmentId(session.assessmentId);
            setQuestions(session.questions);
            answersRef.current = session.answers;
            setAnswers(session.answers);
            setPassingScore(session.passingScore);
            setViolationCount(session.violationCount || 0);
            setCurrentQuestionIndex(0);
            setGradedResult(null);
            submissionSucceededRef.current = false;
            recentViolationAtRef.current = { visibility: 0, fullscreen: 0, cut: 0 };
            autoSubmitAttemptedRef.current = null;
            setFullscreenActive(Boolean(document.fullscreenElement));
            fullscreenEnteredRef.current = Boolean(document.fullscreenElement);
            setExamNotice(
              document.fullscreenElement
                ? ''
                : 'Assessment resumed. Fullscreen is unavailable until you enable it with a user action.'
            );
          }
        }
      }
      setAttempts(topicAttempts);
    } catch (err) {
      setError(formatFriendlyError(err, 'Unable to load assessment.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadContext();
  }, [roadmapId, topicId, user?.uid]);

  useEffect(() => {
    const breakpoint = window.matchMedia('(min-width: 1200px)');
    const update = (event: MediaQueryListEvent | MediaQueryList) => setNavigatorOpen(event.matches);
    update(breakpoint);
    breakpoint.addEventListener('change', update);
    return () => breakpoint.removeEventListener('change', update);
  }, []);

  const hasUnsavedAssessment =
    questions.length > 0 && !gradedResult && Object.keys(answers).length > 0 && !submitting;

  useEffect(() => {
    if (!hasUnsavedAssessment) return;
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [hasUnsavedAssessment]);

  const completedSubtopicsCount = useMemo(
    () => subtopics.filter((item) => item.status === 'completed').length,
    [subtopics]
  );

  const answeredCount = Object.keys(answers).length;
  const unansweredCount = Math.max(0, questions.length - answeredCount);
  const currentQuestion = questions[currentQuestionIndex] || null;
  const examActive = questions.length > 0 && !gradedResult;
  examActiveRef.current = examActive;

  const requestFullscreenFromGesture = () => {
    if (!document.fullscreenEnabled || typeof document.documentElement.requestFullscreen !== 'function') {
      setExamNotice('Fullscreen is not supported here. You can continue the assessment without it.');
      return;
    }

    try {
      void document.documentElement.requestFullscreen().then(() => {
        fullscreenEnteredRef.current = Boolean(document.fullscreenElement);
        setFullscreenActive(Boolean(document.fullscreenElement));
        setExamNotice(
          document.fullscreenElement
            ? ''
            : 'Fullscreen was not enabled. You can continue the assessment without it.'
        );
      }).catch(() => {
        setExamNotice('Fullscreen permission was denied. You can continue the assessment without it.');
      });
    } catch {
      setExamNotice('Fullscreen permission was denied. You can continue the assessment without it.');
    }
  };

  const exitFullscreenWithNotice = async (notice: string) => {
    if (!document.fullscreenElement) return;
    try {
      await document.exitFullscreen();
      fullscreenEnteredRef.current = false;
      setFullscreenActive(false);
    } catch {
      setExamNotice(notice);
    }
  };

  const handleStartAssessment = async () => {
    if (!user || !topic || assessmentStartInProgress.current) return;
    setExamNotice('');
    fullscreenEnteredRef.current = false;
    requestFullscreenFromGesture();
    assessmentStartInProgress.current = true;
    setError(null);
    setViolationCount(0);
    recentViolationAtRef.current = { visibility: 0, fullscreen: 0, cut: 0 };
    submissionSucceededRef.current = false;
    autoSubmitAttemptedRef.current = null;
    setGradedResult(null);
    answersRef.current = {};
    setAnswers({});
    setAssessmentId(null);
    setQuestions([]);
    setReviewLaterIds(new Set());
    setCurrentQuestionIndex(0);
    progressSaveQueue.current = Promise.resolve();
    setGenerating(true);
    try {
      const generated = await apiClient.generateAssessment({
        topicId: topic.id,
        questionCount: 5,
      });

      setAssessmentId(generated.assessmentId);
      setQuestions(generated.questions);
      answersRef.current = generated.answers;
      setAnswers(generated.answers);
      setPassingScore(generated.passingScore);
      setViolationCount(generated.violationCount || 0);
      setFullscreenActive(Boolean(document.fullscreenElement));
      fullscreenEnteredRef.current = Boolean(document.fullscreenElement);
    } catch (err) {
      setError(formatFriendlyError(err, 'Failed to generate assessment.'));
      await exitFullscreenWithNotice('Assessment could not start. Press Esc to leave fullscreen.');
    } finally {
      assessmentStartInProgress.current = false;
      setGenerating(false);
    }
  };

  const fetchFeedbackResources = async (weak: string[], score: number, note: string) => {
    if (!user || !roadmap || !topic) return;
    setLoadingFeedbackRes(true);
    try {
      const resOut = await apiClient.recommendTopicResources({
        subjectOrSkill: roadmap.subjectOrSkill,
        topicTitle: topic.title,
        subtopics: topic.subtopics,
        weakConcepts: weak,
        lastScore: score,
        feedbackNote:
          note.trim() || (weak.length > 0
            ? `Missed quiz concepts: ${weak.join(', ')}`
            : 'Need clearer explanation'),
      });
      if (resOut.resources.length > 0) {
        const persisted = await saveTopicResources({
          userId: user.uid,
          roadmapId: roadmap.id,
          topicId: topic.id,
          resources: resOut.resources,
        });
        setFeedbackResources(persisted);
      }
    } catch {
      // Resource recommendations are non-blocking.
    } finally {
      setLoadingFeedbackRes(false);
    }
  };

  const handleSubmitAssessment = async (automatic = false) => {
    if (!user || !roadmap || !topic || !assessmentId || submittingRef.current) return;

    setSubmitDialogOpen(false);
    setEndDialogOpen(false);
    setError(null);
    submittingRef.current = true;
    setSubmitting(true);
    try {
      await progressSaveQueue.current;
      const savedAnswers = { ...answersRef.current };
      await apiClient.saveAssessmentProgress({ assessmentId, answers: savedAnswers });
      const graded = await apiClient.gradeAssessment({
        assessmentId,
        answers: savedAnswers,
        autoSubmit: automatic,
      });

      submissionSucceededRef.current = true;
      setExamNotice('');
      await exitFullscreenWithNotice('Assessment submitted. Press Esc to leave fullscreen.');
      setGradedResult(graded);
      setResultTab('overview');
      setAnswerFilter('all');
      if (graded.weakConcepts.length > 0 || !graded.passed) {
        void fetchFeedbackResources(graded.weakConcepts, graded.score, '');
      } else {
        setFeedbackResources([]);
      }
      await loadContext();
    } catch (err) {
      setError(formatFriendlyError(
        err,
        automatic
          ? 'Automatic submission failed. The session and violation count remain saved; restore your connection and refresh to retry.'
          : 'Unable to submit assessment.',
      ));
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  const handleEndAssessment = async () => {
    if (!assessmentId || endingRef.current || submittingRef.current) return;
    endingRef.current = true;
    setEnding(true);
    setError(null);
    try {
      await progressSaveQueue.current;
      await apiClient.endAssessment({ assessmentId });
      setEndDialogOpen(false);
      setSubmitDialogOpen(false);
      submissionSucceededRef.current = true;
      setExamNotice('');
      await exitFullscreenWithNotice('Test ended. Press Esc to leave fullscreen.');
      setAssessmentId(null);
      setQuestions([]);
      answersRef.current = {};
      setAnswers({});
      setViolationCount(0);
      setCurrentQuestionIndex(0);
      setReviewLaterIds(new Set());
      progressSaveQueue.current = Promise.resolve();
      autoSubmitAttemptedRef.current = null;
    } catch (err) {
      setEndDialogOpen(false);
      setError(formatFriendlyError(err, 'Unable to end this assessment. Your session is still active.'));
    } finally {
      endingRef.current = false;
      setEnding(false);
    }
  };

  const handleExamViolation = async (source: ExamViolationSource) => {
    if (
      !examActiveRef.current ||
      submittingRef.current ||
      endingRef.current ||
      submissionSucceededRef.current ||
      !assessmentId
    ) return;
    const now = Date.now();
    if (
      (source === 'visibility' && now - recentViolationAtRef.current.fullscreen < 750) ||
      (source === 'fullscreen' && now - recentViolationAtRef.current.visibility < 750) ||
      (source === 'copy' && now - recentViolationAtRef.current.cut < 500)
    ) {
      return;
    }
    if (source === 'visibility' || source === 'fullscreen' || source === 'cut') {
      recentViolationAtRef.current[source] = now;
    }

    try {
      const result = await apiClient.recordAssessmentViolation({
        assessmentId,
        violationId: createViolationId(),
      });
      setViolationCount((count) => Math.max(count, result.violationCount));
      if (result.shouldAutoSubmit && autoSubmitAttemptedRef.current !== assessmentId) {
        autoSubmitAttemptedRef.current = assessmentId;
        await handleSubmitAssessment(true);
      }
    } catch (err) {
      setError(formatFriendlyError(err, 'Unable to save the exam warning. Your assessment remains active.'));
    }
  };
  recordViolationRef.current = (source) => {
    void handleExamViolation(source);
  };

  useEffect(() => {
    if (!examActive) return;
    if (document.fullscreenElement) {
      fullscreenEnteredRef.current = true;
      setFullscreenActive(true);
    }

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') recordViolationRef.current('visibility');
    };
    const handleFullscreenChange = () => {
      const isFullscreen = Boolean(document.fullscreenElement);
      setFullscreenActive(isFullscreen);
      if (isFullscreen) {
        fullscreenEnteredRef.current = true;
        return;
      }
      if (!fullscreenEnteredRef.current) return;
      fullscreenEnteredRef.current = false;
      if (!submissionSucceededRef.current) recordViolationRef.current('fullscreen');
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
    };
  }, [examActive]);

  useEffect(() => {
    if (!examActive || violationCount < 3 || !assessmentId || autoSubmitAttemptedRef.current === assessmentId) return;
    autoSubmitAttemptedRef.current = assessmentId;
    void handleSubmitAssessment(true);
  }, [assessmentId, examActive, violationCount]);

  const requestNavigation = (target: string) => {
    if (!hasUnsavedAssessment) return true;
    setPendingNavigation(target);
    setLeaveDialogOpen(true);
    return false;
  };

  const confirmLeave = () => {
    setLeaveDialogOpen(false);
    const target = pendingNavigation;
    setPendingNavigation(null);
    if (target) navigate(target);
  };

  const toggleReviewLater = (questionId: string) => {
    setReviewLaterIds((current) => {
      const next = new Set(current);
      if (next.has(questionId)) next.delete(questionId);
      else next.add(questionId);
      return next;
    });
  };

  const saveAnswer = (questionId: string, selectedIndex: number) => {
    if (!assessmentId || submittingRef.current) return;
    const updatedAnswers = { ...answersRef.current, [questionId]: selectedIndex };
    answersRef.current = updatedAnswers;
    setAnswers(updatedAnswers);
    progressSaveQueue.current = progressSaveQueue.current
      .then(() => apiClient.saveAssessmentProgress({ assessmentId, answers: updatedAnswers }))
      .then(() => undefined)
      .catch((err: unknown) => {
        setError(formatFriendlyError(err, 'Unable to save your assessment progress.'));
      });
  };

  const nextTopic =
    topic && allTopics.length > 0
      ? [...allTopics]
          .sort((a, b) => a.orderIndex - b.orderIndex)
          .find((item) => item.orderIndex > topic.orderIndex && item.status === 'unlocked')
      : null;

  const sortedAttempts = [...attempts].sort((a, b) => b.attemptNumber - a.attemptNumber);

  const filteredResults = gradedResult
    ? gradedResult.resultsSummary.filter((item) =>
        answerFilter === 'all'
          ? true
          : answerFilter === 'correct'
            ? item.isCorrect
            : !item.isCorrect
      )
    : [];

  const assessmentLocked = Boolean(topic && (topic.status === 'locked' || topic.status === 'skipped'));
  const lessonsIncomplete =
    Boolean(topic && topic.status !== 'completed') &&
    subtopics.some((item) => item.status !== 'completed');

  const navigatorPanel = questions.length > 0 && !gradedResult ? (
    <div className="learning-context-content">
      <header className="learning-context-summary">
        <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-indigo-700 dark:text-indigo-300">
          Assessment
        </p>
        <h2 className="mt-1 text-sm font-semibold text-zinc-950 dark:text-white">
          Question navigator
        </h2>
        <div className="mt-3 flex items-center justify-between text-[11px] text-zinc-600 dark:text-zinc-400">
          <span>Answered</span>
          <span className="tabular-nums">{answeredCount}/{questions.length}</span>
        </div>
        <div className="mt-1 flex items-center justify-between text-[11px] text-zinc-600 dark:text-zinc-400">
          <span>Unanswered</span>
          <span className="tabular-nums">{unansweredCount}</span>
        </div>
        <div
          role="progressbar"
          aria-label="Assessment completion"
          aria-valuemin={0}
          aria-valuemax={questions.length}
          aria-valuenow={answeredCount}
          className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800"
        >
          <div
            className="progress-fill h-full rounded-full bg-indigo-600"
            style={{ width: `${questions.length ? (answeredCount / questions.length) * 100 : 0}%` }}
          />
        </div>
      </header>

      <div className="learning-context-scroll">
        <section className="learning-context-section">
          <nav aria-label="Question navigator" className="grid grid-cols-5 gap-2">
            {questions.map((question, index) => {
              const answered = answers[question.id] !== undefined;
              const marked = reviewLaterIds.has(question.id);
              const current = index === currentQuestionIndex;
              return (
                <button
                  key={question.id}
                  type="button"
                  disabled={submitting}
                  onClick={() => setCurrentQuestionIndex(index)}
                  aria-current={current ? 'step' : undefined}
                  aria-label={`Question ${index + 1}${answered ? ', answered' : ', unanswered'}${marked ? ', marked for review' : ''}`}
                  className={`relative h-10 rounded-lg border text-sm font-semibold tabular-nums ${
                    current
                      ? 'border-indigo-600 bg-indigo-600 text-white'
                      : marked
                        ? 'border-amber-400 bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300'
                        : answered
                          ? 'border-indigo-200 bg-indigo-50 text-indigo-700 dark:border-indigo-800 dark:bg-indigo-950/40 dark:text-indigo-300'
                          : 'border-zinc-200 bg-white text-zinc-600 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-400'
                  }`}
                >
                  {index + 1}
                  {marked && (
                    <Flag className="absolute right-1 top-1 h-3 w-3" aria-label="Marked for review" />
                  )}
                </button>
              );
            })}
          </nav>
        </section>
        <section className="learning-context-section text-xs text-zinc-600 dark:text-zinc-400">
          <div className="flex justify-between"><span>Passing threshold</span><strong className="text-zinc-900 dark:text-white">{passingScore}%</strong></div>
          <div className="mt-2 flex justify-between"><span>Marked for review</span><strong className="text-zinc-900 dark:text-white">{reviewLaterIds.size}</strong></div>
        </section>
      </div>

      <footer className="learning-context-footer">
        <p className="mb-2 text-center text-xs text-zinc-600 dark:text-zinc-400">
          {unansweredCount} unanswered before submission
        </p>
        <button
          type="button"
          disabled={submitting || ending}
          onClick={() => setSubmitDialogOpen(true)}
          className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
        >
          {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <ClipboardCheck className="h-4 w-4" />}
          {submitting ? 'Grading Answers...' : 'Submit Test'}
        </button>
      </footer>
    </div>
  ) : null;

  return (
    <DashboardLayout
      breadcrumb={
        roadmap && topic
          ? `${roadmap.title} / ${topic.title} / Assessment`
          : topic
            ? `${topic.title} / Assessment`
            : 'Topic Assessment'
      }
      hideTutorAction
      examMode={examActive}
      learningContext={
        roadmap && topic
          ? { roadmap, topic, subtopics, activeSubtopicId: null }
          : undefined
      }
      learningPanel={navigatorPanel}
      learningPanelOpen={navigatorOpen}
      onLearningPanelOpenChange={setNavigatorOpen}
      navigationGuard={requestNavigation}
      primaryAction={({ toggleLearningPanel }) =>
        questions.length > 0 && !gradedResult ? (
          <button
            type="button"
            onClick={toggleLearningPanel}
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 px-2.5 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-900 xl:hidden"
          >
            <PanelRight className="h-4 w-4" />
            Navigator
          </button>
        ) : null
      }
    >
      {loading ? (
        <div className="learning-article-container py-7">
          <LoadingSkeleton rows={5} />
        </div>
      ) : !roadmap || !topic ? (
        <div className="learning-article-container py-7">
          <div className="rounded-xl border border-zinc-200 bg-white p-6 text-center dark:border-zinc-800 dark:bg-zinc-900">
            <h1 className="text-xl font-bold">Topic not found</h1>
            <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-300">Use the navigation above to return to the topic.</p>
          </div>
        </div>
      ) : assessmentLocked ? (
        <div className="learning-article-container py-7">
          <div className="mx-auto max-w-xl space-y-4 rounded-xl border border-zinc-200 bg-white p-6 text-center dark:border-zinc-800 dark:bg-zinc-900">
            <Lock className="mx-auto h-10 w-10 text-zinc-400" />
            <h1 className="text-xl font-bold">
              {topic.status === 'skipped' ? 'Assessment Unavailable' : 'Assessment Locked'}
            </h1>
            <p className="text-sm leading-relaxed text-zinc-600 dark:text-zinc-300">
              {topic.status === 'skipped'
                ? 'Skipped topics do not receive assessment scores. You can still revisit this topic’s lessons anytime.'
                : `Complete the prerequisite topic assessments before taking the assessment for “${topic.title}”.`}
            </p>
            <Link to={`/roadmaps/${roadmap.id}/topics/${topic.id}`} className="inline-flex items-center gap-2 rounded-lg border border-zinc-300 px-4 py-2 text-sm font-medium dark:border-zinc-700">
              <ArrowLeft className="h-4 w-4" /> Back to Topic
            </Link>
          </div>
        </div>
      ) : lessonsIncomplete ? (
        <div className="learning-article-container py-7">
          <div className="mx-auto max-w-xl space-y-4 rounded-xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="flex items-center gap-2.5 text-amber-700 dark:text-amber-400">
              <Lock className="h-5 w-5 shrink-0" />
              <h1 className="text-lg font-bold text-zinc-950 dark:text-white">Complete All Subtopics First</h1>
            </div>
            <p className="text-sm leading-relaxed text-zinc-600 dark:text-zinc-300">
              The final assessment for &ldquo;{topic.title}&rdquo; unlocks after completing all {subtopics.length} subtopics ({completedSubtopicsCount}/{subtopics.length} completed).
            </p>
            <div className="space-y-1.5">
              {subtopics.filter((item) => item.status !== 'completed').map((item) => (
                <Link
                  key={item.id}
                  to={`/roadmaps/${roadmap.id}/topics/${topic.id}/subtopics/${item.id}`}
                  className="flex items-center justify-between rounded-lg border border-zinc-200 px-3 py-2 text-xs font-medium text-zinc-800 hover:border-indigo-500 dark:border-zinc-800 dark:text-zinc-200"
                >
                  <span>{item.orderIndex + 1}. {item.title}</span>
                  <span className="text-indigo-700 dark:text-indigo-400">Study Subtopic →</span>
                </Link>
              ))}
            </div>
          </div>
        </div>
      ) : gradedResult ? (
        <div className="learning-article-container py-7">
          <section className="assessment-results-enter space-y-5">
            {examNotice && (
              <p role="status" className="rounded-lg border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-800 dark:border-blue-900 dark:bg-blue-950/40 dark:text-blue-200">
                {examNotice}
              </p>
            )}
            <div className={`assessment-result-summary rounded-xl border p-5 sm:p-6 ${gradedResult.passed ? 'border-emerald-200 bg-emerald-50/70 dark:border-emerald-800 dark:bg-emerald-950/30' : 'border-amber-200 bg-amber-50/70 dark:border-amber-800 dark:bg-amber-950/30'}`}>
              {gradedResult.passed && <AssessmentConfetti />}
              <div className="assessment-result-content flex flex-col items-start justify-between gap-5 sm:flex-row sm:items-center">
                <div className="flex items-center gap-5">
                  <div
                    role="img"
                    aria-label={`Score ${gradedResult.score} percent`}
                    className="assessment-score-indicator relative flex h-24 w-24 shrink-0 items-center justify-center rounded-full"
                  >
                    <svg aria-hidden="true" viewBox="0 0 100 100" className="absolute inset-0 h-full w-full -rotate-90">
                      <circle className="assessment-score-track" cx="50" cy="50" r="42" fill="none" strokeWidth="8" />
                      <circle
                        className={`assessment-score-progress ${gradedResult.passed ? 'assessment-score-passed' : 'assessment-score-failed'}`}
                        cx="50"
                        cy="50"
                        r="42"
                        fill="none"
                        strokeWidth="8"
                        strokeLinecap="round"
                        strokeDasharray={`${(2 * Math.PI * 42 * gradedResult.score) / 100} ${2 * Math.PI * 42}`}
                      />
                    </svg>
                    <div className="flex h-[72px] w-[72px] items-center justify-center rounded-full bg-white text-xl font-bold tabular-nums dark:bg-zinc-900">
                      <AnimatedScore score={gradedResult.score} />%
                    </div>
                  </div>
                  <div>
                    <div className="mb-2 flex items-center gap-2">
                      {gradedResult.passed ? <CheckCircle2 className="h-6 w-6 text-emerald-600" /> : <AlertTriangle className="h-6 w-6 text-amber-600" />}
                      <h1 className="text-xl font-bold text-zinc-950 dark:text-white">
                        {gradedResult.passed ? 'Assessment passed' : 'Revision recommended'}
                      </h1>
                    </div>
                    <p className="text-sm text-zinc-700 dark:text-zinc-200">
                      Passing threshold: <strong>{gradedResult.passingScore}%</strong>
                    </p>
                    <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-300">
                      {gradedResult.passed
                        ? 'Your topic progress is updated.'
                        : 'Review the missed concepts, revisit the material, and try again.'}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Link to={`/roadmaps/${roadmap.id}/topics/${topic.id}`} className="inline-flex min-h-10 items-center rounded-lg border border-zinc-300 px-4 text-sm font-medium dark:border-zinc-700">
                    Back to Topic
                  </Link>
                  {gradedResult.passed ? (
                    nextTopic ? (
                      <Link to={`/roadmaps/${roadmap.id}/topics/${nextTopic.id}`} className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-emerald-700 px-4 text-sm font-semibold text-white hover:bg-emerald-800">
                        Continue Learning <ArrowRight className="h-4 w-4" />
                      </Link>
                    ) : (
                      <Link to={`/roadmaps/${roadmap.id}`} className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-emerald-700 px-4 text-sm font-semibold text-white hover:bg-emerald-800">
                        View Roadmap <ArrowRight className="h-4 w-4" />
                      </Link>
                    )
                  ) : (
                    <button type="button" onClick={() => void handleStartAssessment()} className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-indigo-600 px-4 text-sm font-semibold text-white hover:bg-indigo-700">
                      <RotateCcw className="h-4 w-4" /> Retake Assessment
                    </button>
                  )}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {[
                ['Total questions', gradedResult.totalQuestions],
                ['Correct answers', gradedResult.correctCount],
                ['Incorrect answers', Math.max(0, gradedResult.totalQuestions - gradedResult.correctCount)],
              ].map(([label, value]) => (
                <div key={String(label)} className="rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">{label}</p>
                  <p className="mt-1 text-2xl font-bold tabular-nums text-zinc-950 dark:text-white">{value}</p>
                </div>
              ))}
            </div>

            <div className="rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
              <div role="tablist" aria-label="Assessment result sections" className="flex border-b border-zinc-200 px-3 dark:border-zinc-800">
                {([
                  ['overview', 'Overview'],
                  ['answers', 'Answer Review'],
                  ['weak', 'Weak Concepts'],
                ] as const).map(([tab, label]) => (
                  <button
                    key={tab}
                    type="button"
                    role="tab"
                    aria-selected={resultTab === tab}
                    onClick={() => setResultTab(tab)}
                    className={`min-h-12 px-3 text-sm font-medium ${resultTab === tab ? 'border-b-2 border-indigo-600 text-indigo-700 dark:text-indigo-300' : 'text-zinc-600 dark:text-zinc-400'}`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div key={resultTab} className="assessment-result-panel p-5">
                {resultTab === 'overview' && (
                  <div className="space-y-5">
                    <div>
                      <h2 className="text-sm font-bold">Performance breakdown</h2>
                      <div className="mt-3 grid grid-cols-2 gap-3">
                        <div className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300">
                          Correct: {gradedResult.correctCount}
                        </div>
                        <div className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800 dark:bg-amber-950/40 dark:text-amber-300">
                          Incorrect: {Math.max(0, gradedResult.totalQuestions - gradedResult.correctCount)}
                        </div>
                      </div>
                    </div>
                    <div className="border-t border-zinc-100 pt-4 text-sm dark:border-zinc-800">
                      <p><strong>Topic status:</strong> {topic.status === 'completed' ? 'Completed' : 'Not completed'}</p>
                      <p className="mt-1"><strong>Next topic:</strong> {nextTopic ? nextTopic.title : 'No eligible next topic is available'}</p>
                    </div>
                  </div>
                )}

                {resultTab === 'answers' && (
                  <div>
                    {gradedResult.resultsSummary.length > 0 ? (
                      <>
                        <div className="mb-4 flex gap-2">
                          {(['all', 'correct', 'incorrect'] as const).map((filter) => (
                            <button
                              key={filter}
                              type="button"
                              onClick={() => setAnswerFilter(filter)}
                              className={`rounded-lg border px-3 py-1.5 text-xs font-medium ${answerFilter === filter ? 'border-indigo-600 bg-indigo-50 text-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-300' : 'border-zinc-200 text-zinc-600 dark:border-zinc-800 dark:text-zinc-400'}`}
                            >
                              {filter[0].toUpperCase() + filter.slice(1)}
                            </button>
                          ))}
                        </div>
                        <div className="space-y-3">
                          {filteredResults.map((item, index) => (
                            <article
                              key={item.questionId}
                              className="assessment-review-item rounded-xl border border-zinc-200 p-4 dark:border-zinc-800"
                              style={{ animationDelay: `${Math.min(index, 7) * 45}ms` }}
                            >
                              <div className="flex items-start justify-between gap-3">
                                <p className="text-sm font-semibold text-zinc-950 dark:text-white">{index + 1}. {item.prompt}</p>
                                {item.isCorrect ? (
                                  <span className="assessment-review-indicator assessment-review-correct inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400"><CheckCircle2 className="h-4 w-4" /> Correct</span>
                                ) : (
                                  <span className="assessment-review-indicator assessment-review-incorrect inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-red-600 dark:text-red-400"><XCircle className="h-4 w-4" /> Incorrect</span>
                                )}
                              </div>
                              <p className="mt-2 text-xs text-zinc-600 dark:text-zinc-400">
                                Your answer: <strong className="text-zinc-900 dark:text-zinc-200">{item.selectedText}</strong>
                                {!item.isCorrect && <> · Correct answer: <strong className="text-emerald-700 dark:text-emerald-400">{item.correctText}</strong></>}
                              </p>
                              {item.explanation && (
                                <p className="mt-3 rounded-lg border border-zinc-100 bg-zinc-50 p-3 text-xs leading-relaxed text-zinc-700 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300">
                                  {item.explanation}
                                </p>
                              )}
                            </article>
                          ))}
                        </div>
                      </>
                    ) : (
                      <p className="text-sm text-zinc-600 dark:text-zinc-400">Detailed answer review is not available for this result.</p>
                    )}
                  </div>
                )}

                {resultTab === 'weak' && (
                  <div className="space-y-4">
                    {gradedResult.weakConcepts.length > 0 ? (
                      <div>
                        <h2 className="mb-3 text-sm font-bold">Concepts to revise</h2>
                        <ul className="space-y-2">
                          {gradedResult.weakConcepts.map((concept, index) => (
                            <li
                              key={concept}
                              className="assessment-suggestion-enter rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-200"
                              style={{ animationDelay: `${Math.min(index, 7) * 45}ms` }}
                            >
                              {concept}
                            </li>
                          ))}
                        </ul>
                        <button type="button" onClick={() => navigate(`/roadmaps/${roadmap.id}/topics/${topic.id}`)} className="mt-4 inline-flex min-h-10 items-center gap-2 rounded-lg border border-zinc-300 px-4 text-sm font-medium dark:border-zinc-700">
                          <RotateCcw className="h-4 w-4" /> Review Weak Concepts
                        </button>
                      </div>
                    ) : (
                      <p className="text-sm text-zinc-600 dark:text-zinc-400">No weak concepts were identified.</p>
                    )}
                    {(feedbackResources.length > 0 || loadingFeedbackRes) && (
                      <div className="border-t border-zinc-100 pt-4 dark:border-zinc-800">
                        <h3 className="mb-2 flex items-center gap-1.5 text-sm font-bold"><Sparkles className="h-4 w-4 text-indigo-600" /> Recommended revision resources</h3>
                        {loadingFeedbackRes ? (
                          <p className="flex items-center gap-2 text-xs text-zinc-500"><Loader2 className="h-4 w-4 animate-spin" /> Loading recommendations...</p>
                        ) : (
                          feedbackResources.map((resource, index) => (
                            <div
                              key={resource.id}
                              className="assessment-suggestion-enter flex items-center justify-between gap-3 border-b border-zinc-100 py-3 last:border-0 dark:border-zinc-800"
                              style={{ animationDelay: `${Math.min(index, 7) * 45}ms` }}
                            >
                              <div>
                                <p className="text-sm font-semibold">{resource.title}</p>
                                <p className="text-xs text-zinc-500">{resource.description}</p>
                              </div>
                              {resource.url && isValidHttpUrl(resource.url) && (
                                <a href={resource.url} target="_blank" rel="noopener noreferrer" className="shrink-0 text-zinc-500 hover:text-indigo-700" aria-label={`Open ${resource.title}`}>
                                  <ExternalLink className="h-4 w-4" />
                                </a>
                              )}
                            </div>
                          ))
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>

            {attempts.length > 0 && (
              <section className="rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
                <div className="mb-3 flex items-center justify-between gap-3">
                  <h2 className="text-sm font-bold">Assessment History</h2>
                  {sortedAttempts.length > 5 && (
                    <button
                      type="button"
                      onClick={() => setAttemptHistoryExpanded((expanded) => !expanded)}
                      className="text-xs font-medium text-indigo-700 hover:text-indigo-800 dark:text-indigo-300"
                    >
                      {attemptHistoryExpanded ? 'Show Less' : `Show All ${sortedAttempts.length}`}
                    </button>
                  )}
                </div>
                <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
                  {(attemptHistoryExpanded ? sortedAttempts : sortedAttempts.slice(0, 5)).map((attempt) => (
                    <div key={attempt.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="shrink-0 text-xs text-zinc-500">Attempt #{attempt.attemptNumber}</span>
                        <strong className="tabular-nums">{attempt.score}%</strong>
                        <span className={attempt.passed ? 'text-xs font-medium text-emerald-700 dark:text-emerald-400' : 'text-xs font-medium text-amber-700 dark:text-amber-400'}>
                          {attempt.passed ? 'Passed' : 'Revision required'}
                        </span>
                      </div>
                      <span className="shrink-0 text-xs text-zinc-500">{formatDate(attempt.createdAt)}</span>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </section>
        </div>
      ) : questions.length > 0 && currentQuestion ? (
        <div className="learning-article-container py-5 sm:py-7">
          {error && (
            <div className="mb-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-800 dark:bg-red-950/40 dark:text-red-300">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /> {error}
            </div>
          )}
          {examNotice && (
            <p role="status" className="mb-4 rounded-lg border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-800 dark:border-blue-900 dark:bg-blue-950/40 dark:text-blue-200">
              {examNotice}
            </p>
          )}
          <div className="assessment-exam-banner mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-indigo-200 bg-indigo-50/80 px-4 py-3 dark:border-indigo-900 dark:bg-indigo-950/30">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <span className="text-xs font-bold uppercase tracking-wide text-indigo-800 dark:text-indigo-200">Exam Mode</span>
              <span className="text-xs text-zinc-700 dark:text-zinc-300">
                {answeredCount} answered · {unansweredCount} unanswered
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {!fullscreenActive && (
                <button
                  type="button"
                  onClick={requestFullscreenFromGesture}
                  className="min-h-9 rounded-lg border border-indigo-300 px-3 text-xs font-semibold text-indigo-800 hover:bg-indigo-100 dark:border-indigo-700 dark:text-indigo-200 dark:hover:bg-indigo-900/50"
                >
                  Enable fullscreen
                </button>
              )}
              <button
                type="button"
                disabled={submitting || ending}
                onClick={() => setSubmitDialogOpen(true)}
                className="min-h-9 rounded-lg bg-indigo-600 px-3 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
              >
                Submit Test
              </button>
              <button
                type="button"
                disabled={submitting || ending}
                onClick={() => setEndDialogOpen(true)}
                className="min-h-9 rounded-lg border border-zinc-300 px-3 text-xs font-semibold text-zinc-700 hover:bg-zinc-100 disabled:opacity-60 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
              >
                End Test
              </button>
              <button
                type="button"
                onClick={() => setNavigatorOpen((open) => !open)}
                aria-expanded={navigatorOpen}
                aria-controls="learning-context-panel"
                className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-indigo-300 px-3 text-xs font-semibold text-indigo-800 hover:bg-indigo-100 dark:border-indigo-700 dark:text-indigo-200 dark:hover:bg-indigo-900/50"
              >
                <PanelRight className="h-4 w-4" /> Questions
              </button>
            </div>
          </div>
          {violationCount > 0 && (
            <div role="alert" aria-live="assertive" className="mb-4 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
              {violationCount >= 3
                ? submitting
                  ? 'Third confirmed exam violation. Your saved answers are being submitted automatically.'
                  : error
                    ? 'Third confirmed exam violation. Automatic submission needs to be retried; your session is preserved.'
                    : 'Third confirmed exam violation. Automatic submission is starting.'
                : `Warning ${violationCount} of 2: leaving the assessment or using copy, paste, or right-click is not allowed. The third confirmed violation submits the assessment automatically.`}
            </div>
          )}
          <div
            className="assessment-quiz-content"
            aria-busy={submitting}
            onCopy={(event) => {
              event.preventDefault();
              recordViolationRef.current('copy');
            }}
            onCut={(event) => {
              event.preventDefault();
              recordViolationRef.current('cut');
            }}
            onPaste={(event) => {
              event.preventDefault();
              recordViolationRef.current('paste');
            }}
            onContextMenu={(event) => {
              event.preventDefault();
              recordViolationRef.current('contextmenu');
            }}
          >
          <section className="overflow-hidden rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
            <div key={currentQuestion.id} className="assessment-question-content">
              <header className="border-b border-zinc-200 px-5 py-4 sm:px-6 dark:border-zinc-800">
                <div className="flex items-center justify-between gap-3">
                  <p className="text-xs font-semibold uppercase tracking-[0.12em] text-indigo-700 dark:text-indigo-300">
                    Question {currentQuestionIndex + 1} of {questions.length}
                  </p>
                  {currentQuestion.questionType && (
                    <span className="text-xs text-zinc-500 dark:text-zinc-400">{currentQuestion.questionType}</span>
                  )}
                </div>
              </header>
              <div className="p-5 sm:p-6">
                <h1 className="max-w-[900px] text-[20px] font-semibold leading-8 text-zinc-950 dark:text-white sm:text-[22px]">
                  {currentQuestion.prompt}
                </h1>
                {currentQuestion.conceptTag && (
                  <p className="mt-2 text-xs text-zinc-500 dark:text-zinc-400">{currentQuestion.conceptTag}</p>
                )}
                <fieldset className="mt-5 space-y-2.5" aria-label={`Answers for question ${currentQuestionIndex + 1}`}>
                  {currentQuestion.options.map((option, optionIndex) => {
                    const selected = answers[currentQuestion.id] === optionIndex;
                    return (
                      <label
                        key={optionIndex}
                        className={`assessment-answer-option flex min-h-14 cursor-pointer items-start gap-3 rounded-xl border p-3.5 transition-colors ${
                          selected
                            ? 'assessment-answer-selected border-indigo-600 bg-indigo-50/70 dark:border-indigo-500 dark:bg-indigo-950/40'
                            : 'border-zinc-200 hover:bg-zinc-50 dark:border-zinc-800 dark:hover:bg-zinc-800/50'
                        }`}
                      >
                        <input
                          type="radio"
                          name={currentQuestion.id}
                          checked={selected}
                          disabled={submitting}
                          onChange={() => saveAnswer(currentQuestion.id, optionIndex)}
                          className="mt-1 h-4 w-4 accent-indigo-600"
                        />
                        <span className="min-w-0 break-words text-[15px] leading-6 text-zinc-800 dark:text-zinc-200 sm:text-[16px]">{option}</span>
                      </label>
                    );
                  })}
                </fieldset>
              </div>
            </div>
            <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-zinc-200 px-5 py-4 sm:px-6 dark:border-zinc-800">
              <button
                type="button"
                disabled={submitting || currentQuestionIndex === 0}
                onClick={() => setCurrentQuestionIndex((index) => Math.max(0, index - 1))}
                className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-zinc-300 px-4 text-sm font-medium disabled:cursor-not-allowed disabled:opacity-40 dark:border-zinc-700"
              >
                <ArrowLeft className="h-4 w-4" /> Previous
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => toggleReviewLater(currentQuestion.id)}
                className={`inline-flex min-h-10 items-center gap-2 rounded-lg px-3 text-sm font-medium ${
                  reviewLaterIds.has(currentQuestion.id)
                    ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300'
                    : 'text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800'
                }`}
              >
                <Flag className="h-4 w-4" />
                {reviewLaterIds.has(currentQuestion.id) ? 'Marked for Review' : 'Review Later'}
              </button>
              <button
                type="button"
                disabled={submitting || currentQuestionIndex === questions.length - 1}
                onClick={() => setCurrentQuestionIndex((index) => Math.min(questions.length - 1, index + 1))}
                className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-indigo-600 px-4 text-sm font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Next <ArrowRight className="h-4 w-4" />
              </button>
            </footer>
          </section>
          </div>
          {attempts.length > 0 && (
            <section className="mt-5 rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
              <h2 className="mb-3 text-sm font-bold">Attempt History</h2>
              <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
                {(attemptHistoryExpanded ? sortedAttempts : sortedAttempts.slice(0, 5)).map((attempt) => (
                  <div key={attempt.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                    <div className="flex items-center gap-3">
                      <span className="font-mono text-xs text-zinc-500">Attempt #{attempt.attemptNumber}</span>
                      <strong className="tabular-nums">{attempt.score}%</strong>
                      <span className={attempt.passed ? 'text-xs font-medium text-emerald-700 dark:text-emerald-400' : 'text-xs font-medium text-amber-700 dark:text-amber-400'}>
                        {attempt.passed ? 'Passed' : 'Not Passed'}
                      </span>
                    </div>
                    <span className="text-xs text-zinc-500">{formatDate(attempt.createdAt)}</span>
                  </div>
                ))}
              </div>
              {sortedAttempts.length > 5 && (
                <button
                  type="button"
                  onClick={() => setAttemptHistoryExpanded((expanded) => !expanded)}
                  className="mt-3 inline-flex min-h-9 items-center gap-1.5 rounded-lg text-xs font-medium text-indigo-700 hover:text-indigo-800 dark:text-indigo-300"
                >
                  {attemptHistoryExpanded ? 'Show Less' : `Show All ${sortedAttempts.length} Attempts`}
                  <ChevronDown className={`h-4 w-4 transition-transform ${attemptHistoryExpanded ? 'rotate-180' : ''}`} />
                </button>
              )}
            </section>
          )}
        </div>
      ) : (
        <div className="learning-article-container py-7">
          {error && (
            <div className="mb-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-800 dark:bg-red-950/40 dark:text-red-300">
              {error}
            </div>
          )}
          <section className="mx-auto max-w-[620px] rounded-xl border border-zinc-200 bg-white p-6 text-center dark:border-zinc-800 dark:bg-zinc-900 sm:p-8">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-50 text-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-300">
              <ClipboardCheck className="h-6 w-6" />
            </div>
            <h1 className="mt-4 text-[28px] font-bold tracking-tight text-zinc-950 dark:text-white">{topic.title}</h1>
            <p className="mx-auto mt-3 max-w-xl text-sm leading-6 text-zinc-600 dark:text-zinc-300">
              {topic.description?.trim() || 'This assessment verifies the knowledge from this topic and is graded securely on the server.'}
            </p>
            <div className="mx-auto mt-5 grid max-w-md grid-cols-2 gap-3 text-left">
              <div className="rounded-lg border border-zinc-200 p-3 dark:border-zinc-800">
                <p className="text-xs text-zinc-500">Passing threshold</p>
                <p className="mt-1 text-lg font-bold tabular-nums">{passingScore}%</p>
              </div>
              <div className="rounded-lg border border-zinc-200 p-3 dark:border-zinc-800">
                <p className="text-xs text-zinc-500">Lessons</p>
                <p className="mt-1 text-lg font-bold tabular-nums">{completedSubtopicsCount}/{subtopics.length}</p>
              </div>
            </div>
            <div className="mx-auto mt-5 max-w-md text-left">
              <p className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">Instructions</p>
              <p className="mt-1 text-sm leading-6 text-zinc-600 dark:text-zinc-300">
                Choose one answer for each question. You can move between questions and mark items for later review. Submit only when you are ready.
              </p>
              <ul className="mt-3 list-disc space-y-1 pl-5 text-sm leading-6 text-zinc-600 dark:text-zinc-300">
                <li>Fullscreen is requested when you start. If your browser denies it or does not support it, you can continue without fullscreen.</li>
                <li>Switching tabs, leaving fullscreen, copying, cutting, pasting, or right-clicking during the quiz counts as a violation.</li>
                <li>The first two confirmed violations show warnings. A third automatically submits your saved answers.</li>
              </ul>
            </div>
            {examNotice && (
              <p role="status" className="mx-auto mt-4 max-w-md rounded-lg border border-blue-200 bg-blue-50 px-4 py-3 text-left text-sm text-blue-800 dark:border-blue-900 dark:bg-blue-950/40 dark:text-blue-200">
                {examNotice}
              </p>
            )}
            <div className="mt-6 flex flex-col-reverse justify-center gap-3 sm:flex-row">
              <Link
                to={`/roadmaps/${roadmap.id}/topics/${topic.id}`}
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-zinc-300 px-5 text-sm font-medium dark:border-zinc-700"
              >
                <ArrowLeft className="h-4 w-4" /> Back to Topic
              </Link>
              <button
                type="button"
                disabled={generating}
                onClick={() => void handleStartAssessment()}
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-indigo-600 px-5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
              >
                {generating ? <Loader2 className="h-4 w-4 animate-spin" /> : <ClipboardCheck className="h-4 w-4" />}
                {generating ? 'Generating Questions...' : 'Start Assessment'}
              </button>
            </div>
            {generating && (
              <div role="status" className="assessment-generation-state mx-auto mt-5 max-w-md text-left">
                <p className="mb-3 text-xs text-zinc-500 dark:text-zinc-400">
                  Preparing your questions...
                </p>
                <LoadingSkeleton rows={2} />
              </div>
            )}
          </section>
        </div>
      )}

      <ConfirmDialog
        open={submitDialogOpen}
        title="Submit Test?"
        description={`Total questions: ${questions.length}. Answered: ${answeredCount}. Unanswered: ${unansweredCount}. Unanswered questions receive zero marks. Confirm submission for server-side grading.`}
        cancelLabel="Continue Test"
        confirmLabel="Submit Test"
        loading={submitting}
        onCancel={() => setSubmitDialogOpen(false)}
        onConfirm={() => void handleSubmitAssessment(violationCount >= 3)}
      />

      <ConfirmDialog
        open={endDialogOpen}
        title="End Test?"
        description={`End this test without grading? Your ${answeredCount} answered and ${unansweredCount} unanswered responses will be discarded. No score, attempt, or topic unlock will be recorded.`}
        confirmLabel="End Test"
        cancelLabel="Continue Test"
        destructive
        loading={ending}
        onCancel={() => setEndDialogOpen(false)}
        onConfirm={() => void handleEndAssessment()}
      />

      <ConfirmDialog
        open={leaveDialogOpen}
        title="Leave active assessment?"
        description="Your active assessment and selected answers are saved securely and will be available when you return."
        confirmLabel="Leave Assessment"
        cancelLabel="Keep Working"
        destructive
        onCancel={() => {
          setLeaveDialogOpen(false);
          setPendingNavigation(null);
        }}
        onConfirm={confirmLeave}
      />
    </DashboardLayout>
  );
}
