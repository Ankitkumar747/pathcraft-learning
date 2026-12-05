import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  ExternalLink,
  FileText,
  Loader2,
  Lock,
  RotateCcw,
  Sparkles,
  XCircle,
  Youtube,
} from 'lucide-react';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { useAuth } from '../context/AuthContext';
import { apiClient } from '../services/apiClient';
import {
  ensureTopicSubtopics,
  getRoadmapWithTopics,
  getTopicAttempts,
  recordAssessmentOutcome,
  saveGeneratedAssessment,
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

export function TopicAssessmentPage() {
  const { roadmapId, topicId } = useParams<{ roadmapId: string; topicId: string }>();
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
  const [answerToken, setAnswerToken] = useState<string | null>(null);
  const [answers, setAnswers] = useState<Record<string, number>>({});

  const [gradedResult, setGradedResult] = useState<{
    score: number;
    passingScore: number;
    passed: boolean;
    correctCount: number;
    totalQuestions: number;
    weakConcepts: string[];
    resultsSummary: GradedQuestionResult[];
    unlockedTopicTitles: string[];
  } | null>(null);

  const [feedbackResources, setFeedbackResources] = useState<LearningResource[]>([]);
  const [loadingFeedbackRes, setLoadingFeedbackRes] = useState(false);
  const [customFeedback, setCustomFeedback] = useState('');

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
      const current = topics.find((t) => t.id === topicId) || null;
      setTopic(current);
      if (current) {
        setPassingScore(current.passingScore || 70);
        const subs = await ensureTopicSubtopics({ userId: user.uid, topic: current });
        setSubtopics(subs);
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

  const handleStartAssessment = async () => {
    if (!user || !roadmap || !topic) return;
    setError(null);
    setGradedResult(null);
    setAnswers({});
    setGenerating(true);
    try {
      const generated = await apiClient.generateAssessment({
        topicId: topic.id,
        topicTitle: topic.title,
        subtopics: topic.subtopics,
        learningObjectives: topic.learningObjectives,
        passingScore,
        questionCount: 5,
      });

      await saveGeneratedAssessment({
        id: generated.assessmentId,
        userId: user.uid,
        roadmapId: roadmap.id,
        topicId: topic.id,
        topicTitle: topic.title,
        passingScore: generated.passingScore,
        questionsCount: generated.questions.length,
        questions: generated.questions,
        answerToken: generated.answerToken,
      });

      setAssessmentId(generated.assessmentId);
      setQuestions(generated.questions);
      setAnswerToken(generated.answerToken);
    } catch (err) {
      setError(formatFriendlyError(err, 'Failed to generate assessment.'));
    } finally {
      setGenerating(false);
    }
  };

  const handleSubmitAssessment = async () => {
    if (!user || !roadmap || !topic || !assessmentId || !answerToken) return;
    if (Object.keys(answers).length < questions.length) {
      setError('Please answer all questions before submitting.');
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      // Server-side authoritative grading
      const graded = await apiClient.gradeAssessment({
        assessmentId,
        topicId: topic.id,
        answerToken,
        answers,
      });

      const outcome = await recordAssessmentOutcome({
        userId: user.uid,
        roadmap,
        topic,
        allTopics,
        assessmentId,
        score: graded.score,
        passed: graded.passed,
        weakConcepts: graded.weakConcepts,
        resultsSummary: graded.resultsSummary,
      });

      setGradedResult({
        ...graded,
        unlockedTopicTitles: outcome.unlockedTopicTitles,
      });

      // Automatically recommend targeted YouTube videos & official docs when weak concepts exist
      if (graded.weakConcepts.length > 0 || !graded.passed) {
        void fetchFeedbackResources(graded.weakConcepts, graded.score, '');
      } else {
        setFeedbackResources([]);
      }

      // Reload fresh topic/attempt state
      await loadContext();
    } catch (err) {
      setError(formatFriendlyError(err, 'Unable to submit assessment.'));
    } finally {
      setSubmitting(false);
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
        feedbackNote: note.trim() || (weak.length > 0 ? `Missed quiz concepts: ${weak.join(', ')}` : 'Need clearer explanation'),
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
      // Non-blocking
    } finally {
      setLoadingFeedbackRes(false);
    }
  };

  return (
    <DashboardLayout breadcrumb={topic ? `${topic.title} / Assessment` : 'Topic Assessment'}>
      {loading ? (
        <LoadingSkeleton rows={5} />
      ) : !roadmap || !topic ? (
        <div className="p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center">
          <h1 className="text-xl font-bold mb-2">Topic not found</h1>
          <Link to="/dashboard" className="text-sm font-medium text-blue-700 dark:text-blue-400 hover:underline">
            Return to Dashboard
          </Link>
        </div>
      ) : topic.status === 'locked' ? (
        <div className="max-w-xl mx-auto p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center space-y-4">
          <Lock className="w-10 h-10 text-slate-400 mx-auto" />
          <h1 className="text-xl font-bold">Assessment Locked</h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Complete the prerequisite topic assessments before taking the assessment for &ldquo;{topic.title}&rdquo;.
          </p>
          <Link
            to={`/roadmaps/${roadmap.id}`}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-blue-700 rounded-lg"
          >
            Back to Roadmap
          </Link>
        </div>
      ) : topic.status !== 'completed' && subtopics.some((s) => s.status !== 'completed') ? (
        <div className="max-w-xl mx-auto p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
          <div className="flex items-center gap-2.5 text-amber-700 dark:text-amber-400">
            <Lock className="w-5 h-5 shrink-0" />
            <h1 className="text-lg font-bold text-slate-900 dark:text-slate-100">
              Complete All Subtopics First
            </h1>
          </div>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            The final assessment for &ldquo;{topic.title}&rdquo; unlocks after completing all{' '}
            {subtopics.length} subtopics (
            {subtopics.filter((s) => s.status === 'completed').length}/{subtopics.length} completed).
          </p>
          <div className="space-y-1.5">
            {subtopics
              .filter((s) => s.status !== 'completed')
              .map((s) => (
                <Link
                  key={s.id}
                  to={`/roadmaps/${roadmap.id}/topics/${topic.id}/subtopics/${s.id}`}
                  className="flex items-center justify-between px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-800 hover:border-blue-500 text-slate-800 dark:text-slate-200"
                >
                  <span>
                    {s.orderIndex + 1}. {s.title}
                  </span>
                  <span className="text-blue-700 dark:text-blue-400">Study Subtopic →</span>
                </Link>
              ))}
          </div>
          <Link
            to={`/roadmaps/${roadmap.id}/topics/${topic.id}`}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Return to Subtopics</span>
          </Link>
        </div>
      ) : (
        <div className="max-w-3xl mx-auto space-y-6">
          <div className="border-b border-slate-200 dark:border-slate-800 pb-6">
            <Link
              to={`/roadmaps/${roadmap.id}/topics/${topic.id}`}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white mb-4"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Study Material</span>
            </Link>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100 mb-2">
              Assessment: {topic.title}
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              Pass this server-graded assessment to verify comprehension and unlock the next topic in your roadmap.
            </p>
          </div>

          {error && (
            <div className="p-4 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-sm text-red-700 dark:text-red-300">
              {error}
            </div>
          )}

          {/* Graded Result Screen */}
          {gradedResult ? (
            <section className="space-y-6">
              <div
                className={`p-5 sm:p-6 rounded-xl border ${
                  gradedResult.passed
                    ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800'
                    : 'bg-amber-50/70 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800'
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2 mb-2">
                      {gradedResult.passed ? (
                        <CheckCircle2 className="w-6 h-6 text-emerald-600 dark:text-emerald-400" />
                      ) : (
                        <AlertTriangle className="w-6 h-6 text-amber-600 dark:text-amber-400" />
                      )}
                      <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
                        {gradedResult.passed ? 'Assessment Passed — Topic Completed' : 'Score Below Passing Threshold'}
                      </h2>
                    </div>
                    <p className="text-sm text-slate-700 dark:text-slate-200">
                      You scored <strong className="tabular-nums">{gradedResult.score}%</strong> ({gradedResult.correctCount} of{' '}
                      {gradedResult.totalQuestions} correct). Required passing threshold: {gradedResult.passingScore}%.
                    </p>
                    {gradedResult.passed && gradedResult.unlockedTopicTitles.length > 0 && (
                      <p className="text-sm font-medium text-emerald-800 dark:text-emerald-300 mt-2">
                        Unlocked next topic: {gradedResult.unlockedTopicTitles.join(', ')}
                      </p>
                    )}
                    {!gradedResult.passed && (
                      <p className="text-sm text-amber-900 dark:text-amber-200 mt-2">
                        The next topic remains locked. Review the missed concepts below, revisit the study material, and retake the assessment.
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-3 shrink-0">
                    <Link
                      to={`/roadmaps/${roadmap.id}/topics/${topic.id}`}
                      className="px-4 py-2 text-sm font-medium rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      Review Material
                    </Link>
                    {gradedResult.passed ? (
                      <Link
                        to={`/roadmaps/${roadmap.id}`}
                        className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg"
                      >
                        <span>Continue Roadmap</span>
                        <ArrowRight className="w-4 h-4" />
                      </Link>
                    ) : (
                      <button
                        type="button"
                        onClick={() => void handleStartAssessment()}
                        className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg"
                      >
                        <RotateCcw className="w-4 h-4" />
                        <span>Retake Assessment</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Concepts to Revise & Feedback-Based Study Material */}
              {(gradedResult.weakConcepts.length > 0 || !gradedResult.passed) && (
                <div className="p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-5">
                  {gradedResult.weakConcepts.length > 0 && (
                    <div>
                      <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 mb-2">
                        Concepts to Revise from Quiz Feedback
                      </h3>
                      <ul className="list-disc pl-5 text-sm text-slate-600 dark:text-slate-300 space-y-1">
                        {gradedResult.weakConcepts.map((c) => (
                          <li key={c}>{c}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                        <Sparkles className="w-4 h-4 text-blue-700 dark:text-blue-400" />
                        <span>Recommended YouTube Videos &amp; Official Docs (Based on Feedback)</span>
                      </h3>
                    </div>

                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        void fetchFeedbackResources(gradedResult.weakConcepts, gradedResult.score, customFeedback);
                      }}
                      className="flex flex-col sm:flex-row gap-2"
                    >
                      <input
                        type="text"
                        maxLength={250}
                        value={customFeedback}
                        onChange={(e) => setCustomFeedback(e.target.value)}
                        placeholder="Add feedback (e.g., Need beginner YouTube video or official docs link)"
                        className="flex-1 px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                      />
                      <button
                        type="submit"
                        disabled={loadingFeedbackRes}
                        className="px-3.5 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg disabled:opacity-60 whitespace-nowrap"
                      >
                        {loadingFeedbackRes ? 'Finding...' : 'Refine Recommendations'}
                      </button>
                    </form>

                    {loadingFeedbackRes && feedbackResources.length === 0 ? (
                      <div className="flex items-center gap-2 text-xs text-slate-500 py-2">
                        <Loader2 className="w-4 h-4 animate-spin text-blue-700" />
                        <span>Curating YouTube walkthroughs and official documentation for your missed concepts...</span>
                      </div>
                    ) : feedbackResources.length > 0 ? (
                      <div className="divide-y divide-slate-100 dark:divide-slate-800">
                        {feedbackResources.map((res) => (
                          <div key={res.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div className="min-w-0">
                              <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mb-0.5">
                                {res.resourceType === 'youtube' ? (
                                  <span className="inline-flex items-center gap-1 text-red-700 dark:text-red-400 font-medium">
                                    <Youtube className="w-3.5 h-3.5" />
                                    YouTube Video
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 text-blue-700 dark:text-blue-400 font-medium">
                                    <FileText className="w-3.5 h-3.5" />
                                    {res.resourceType === 'documentation' ? 'Official Docs' : res.resourceType}
                                  </span>
                                )}
                                <span aria-hidden="true">·</span>
                                <span>{res.platform}</span>
                              </div>
                              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">{res.title}</p>
                              <p className="text-xs text-slate-600 dark:text-slate-300">{res.description}</p>
                            </div>
                            {res.url && isValidHttpUrl(res.url) && (
                              <a
                                href={res.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800"
                              >
                                <span>Open</span>
                                <ExternalLink className="w-3.5 h-3.5" />
                              </a>
                            )}
                          </div>
                        ))}
                      </div>
                    ) : null}
                  </div>
                </div>
              )}

              {/* Question-by-Question Breakdown */}
              <div className="space-y-4">
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  Detailed Answer Explanations
                </h3>
                {gradedResult.resultsSummary.map((item, idx) => (
                  <div
                    key={item.questionId}
                    className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {idx + 1}. {item.prompt}
                      </p>
                      {item.isCorrect ? (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400 shrink-0">
                          <CheckCircle2 className="w-4 h-4" />
                          Correct
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-red-600 dark:text-red-400 shrink-0">
                          <XCircle className="w-4 h-4" />
                          Incorrect
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-400">
                      Your answer: <span className="font-medium text-slate-900 dark:text-slate-200">{item.selectedText}</span>
                      {!item.isCorrect && (
                        <>
                          {' '}· Correct answer:{' '}
                          <span className="font-semibold text-emerald-700 dark:text-emerald-400">{item.correctText}</span>
                        </>
                      )}
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed bg-slate-50 dark:bg-slate-950 p-3 rounded-lg border border-slate-100 dark:border-slate-800">
                      {item.explanation}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          ) : questions.length > 0 ? (
            /* Active Question Form */
            <section className="space-y-6">
              <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
                <div className="mb-3 flex items-center justify-between gap-3">
                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Your progress
                  </p>
                  <p className="text-xs font-medium tabular-nums text-slate-600 dark:text-slate-300">
                    {Object.keys(answers).length} of {questions.length} answered
                  </p>
                </div>
                <div
                  role="progressbar"
                  aria-label="Assessment questions answered"
                  aria-valuemin={0}
                  aria-valuemax={questions.length}
                  aria-valuenow={Object.keys(answers).length}
                  className="h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800"
                >
                  <div
                    className="h-full rounded-full bg-blue-600 transition-all duration-300"
                    style={{ width: `${(Object.keys(answers).length / questions.length) * 100}%` }}
                  />
                </div>
              </div>
              {questions.map((q, idx) => (
                <div
                  key={q.id}
                  className="p-5 sm:p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4"
                >
                  <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                    <span className="inline-flex items-center gap-2 font-semibold text-slate-700 dark:text-slate-200">
                      <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300">
                        {idx + 1}
                      </span>
                      Question {idx + 1} of {questions.length}
                    </span>
                    <span className="text-right">{q.conceptTag}</span>
                  </div>
                  <p className="text-base font-semibold text-slate-900 dark:text-slate-100 leading-relaxed">
                    {q.prompt}
                  </p>
                  <div className="space-y-2.5">
                    {q.options.map((opt, optIdx) => {
                      const selected = answers[q.id] === optIdx;
                      return (
                        <label
                          key={optIdx}
                          className={`flex items-start gap-3 p-3.5 rounded-xl border cursor-pointer transition-colors ${
                            selected
                              ? 'border-blue-600 bg-blue-50/70 dark:bg-blue-950/40 dark:border-blue-500'
                              : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                          }`}
                        >
                          <input
                            type="radio"
                            name={q.id}
                            checked={selected}
                            onChange={() => setAnswers((prev) => ({ ...prev, [q.id]: optIdx }))}
                            className="mt-1 text-blue-700 focus:ring-blue-600"
                          />
                          <span className="text-sm text-slate-800 dark:text-slate-200">{opt}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              ))}

              <div className="flex items-center justify-between pt-2">
                <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  {Object.keys(answers).length} of {questions.length} answered · Passing threshold: {passingScore}%
                </p>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleSubmitAssessment()}
                  className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors disabled:opacity-60"
                >
                  {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <ClipboardCheck className="w-4 h-4" />}
                  <span>{submitting ? 'Grading Answers...' : 'Submit Assessment'}</span>
                </button>
              </div>
            </section>
          ) : (
            /* Start Assessment Panel */
            <section className="p-5 sm:p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-5">
              <div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100 mb-2">
                  Configure &amp; Start Assessment
                </h2>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  Questions are generated dynamically from the topic&apos;s learning objectives and graded securely on the server.
                </p>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-800 dark:text-slate-200 mb-2">
                  Passing Score Threshold
                </label>
                <div className="inline-flex p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
                  {[70, 80, 90].map((val) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setPassingScore(val)}
                      className={`px-4 py-1.5 text-xs font-medium rounded-md tabular-nums transition-colors ${
                        passingScore === val
                          ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                          : 'text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {val}%
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="button"
                disabled={generating}
                onClick={() => void handleStartAssessment()}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors disabled:opacity-60"
              >
                {generating ? <Loader2 className="w-4 h-4 animate-spin" /> : <ClipboardCheck className="w-4 h-4" />}
                <span>{generating ? 'Generating Questions...' : 'Generate & Start Assessment'}</span>
              </button>
            </section>
          )}

          {/* Prior Attempts History */}
          {attempts.length > 0 && (
            <section className="p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 mb-3">
                Attempt History for This Topic
              </h3>
              <div className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                {attempts.map((a) => (
                  <div key={a.id} className="py-2.5 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <span className="font-mono text-xs text-slate-500">Attempt #{a.attemptNumber}</span>
                      <span className="font-semibold tabular-nums">{a.score}%</span>
                      <span className={a.passed ? 'text-emerald-700 dark:text-emerald-400 text-xs font-medium' : 'text-amber-700 dark:text-amber-400 text-xs font-medium'}>
                        {a.passed ? 'Passed' : 'Not Passed'}
                      </span>
                    </div>
                    <span className="text-xs text-slate-500">{formatDate(a.createdAt)}</span>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </DashboardLayout>
  );
}
