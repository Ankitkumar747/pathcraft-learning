import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  BookmarkPlus,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  LoaderCircle,
  Sparkles,
} from 'lucide-react';
import { Button, PageContainer, PageHeader, StatusMessage } from '../components/PagePrimitives';
import { CreationStepIndicator } from '../components/CreationStepIndicator';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { useAuth } from '../context/AuthContext';
import {
  createInitialSkillRoadmapDraft,
  useRoadmapCreationDrafts,
  type SkillRoadmapDraft,
} from '../context/RoadmapCreationDraftContext';
import { apiClient, type GeneratedSkillRoadmapResponse } from '../services/apiClient';
import { adminSaveRoadmapTemplate, createRoadmapWithTopics } from '../services/firestoreService';
import { generateSafeId } from '../firebase/schemaConstants';
import { formatFriendlyError } from '../utils/errorFormat';
import {
  describePrerequisiteIssue,
  normalizeRoadmapPrerequisites,
} from '../utils/roadmapPrerequisites';

const POPULAR_SKILLS = [
  'Frontend Development',
  'Python Development',
  'Java Programming',
  'C++ Programming',
  'TypeScript',
  'React & Next.js',
  'Android Development',
  'Flutter Development',
  'Backend Development',
  'Full-Stack Development',
  'Machine Learning',
  'Generative AI & LLMs',
  'Data Analytics',
  'SQL & Databases',
  'Cybersecurity',
  'System Design',
  'AWS Cloud',
  'DevOps & Cloud Engineering',
  'Git & Linux',
  'UI/UX Design',
];

const LEVEL_OPTIONS = [
  { value: 'Beginner', description: 'Starting from scratch.' },
  { value: 'Intermediate', description: 'Know the basics.' },
  { value: 'Advanced', description: 'Deepen expertise.' },
] as const;

type SkillConfigurationField = 'skill' | 'skillLevel' | 'learningGoal' | 'preferredLanguage';

export function CreateSkillRoadmapPage() {
  const { user, isAdmin } = useAuth();
  const { skillDraft, setSkillDraft } = useRoadmapCreationDrafts();
  const navigate = useNavigate();
  const [showAllSkills, setShowAllSkills] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savingTemplate, setSavingTemplate] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [templateSavedMessage, setTemplateSavedMessage] = useState<string | null>(null);

  const { skill, skillLevel, learningGoal, preferredLanguage, preview, cacheNotice, step } =
    skillDraft;
  const updateConfiguration = (
    updates: Partial<Pick<SkillRoadmapDraft, SkillConfigurationField>>
  ) => {
    setSkillDraft((current) => ({
      ...current,
      ...updates,
      preview: null,
      cacheNotice: null,
      step: 'configure',
    }));
    setTemplateSavedMessage(null);
  };

  const updateTopicPrerequisites = (
    stageIndex: number,
    topicIndex: number,
    value: string
  ) => {
    setSkillDraft((current) => {
      if (!current.preview) return current;
      return {
        ...current,
        preview: {
          ...current.preview,
          stages: current.preview.stages.map((stage, currentStageIndex) =>
            currentStageIndex !== stageIndex
              ? stage
              : {
                  ...stage,
                  topics: stage.topics.map((topic, currentTopicIndex) =>
                    currentTopicIndex !== topicIndex
                      ? topic
                      : {
                          ...topic,
                          prerequisiteTopicTitles: value
                            .split(',')
                            .map((title) => title.trim())
                            .filter(Boolean),
                        }
                  ),
                }
          ),
        },
      };
    });
    setError(null);
  };

  const generateRoadmap = async () => {
    if (!skill.trim() || generating) return;
    setError(null);
    setTemplateSavedMessage(null);
    setGenerating(true);
    try {
      const result = await apiClient.generateSkillRoadmap({
        skill: skill.trim(),
        skillLevel,
        learningGoal: learningGoal.trim(),
        preferredLanguage: preferredLanguage.trim() || 'English',
      });
      setSkillDraft((current) => ({
        ...current,
        preview: result.value,
        cacheNotice:
          result.cacheHit ? 'Loaded a saved roadmap; no AI regeneration was needed.' : null,
        step: 'review',
      }));
    } catch (cause) {
      setError(formatFriendlyError(cause, 'Unable to generate roadmap.'));
    } finally {
      setGenerating(false);
    }
  };

  const handleGenerate = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void generateRoadmap();
  };

  const buildStages = (roadmap: GeneratedSkillRoadmapResponse) =>
    roadmap.stages.map((stage, stageIndex) => ({
      id: generateSafeId(`stg${stageIndex}`),
      title: stage.title,
      description: stage.description,
      order: stageIndex,
      topics: stage.topics.map((topic) => ({
        id: generateSafeId('top'),
        title: topic.title,
        description: topic.description,
        subtopics: topic.subtopics || [],
        prerequisiteTitles: topic.prerequisiteTopicTitles || [],
        isPrerequisiteBridge: false,
        learningObjectives: topic.learningObjectives || [],
        practicalTasks: topic.practicalTasks || [],
        suggestedProjects: topic.suggestedProjects || [],
      })),
    }));

  const handleSaveAndStart = async () => {
    if (!user || !preview || saving) return;
    setError(null);
    const prerequisiteValidation = normalizeRoadmapPrerequisites(preview.stages);
    if (prerequisiteValidation.issues.length > 0) {
      setError(describePrerequisiteIssue(prerequisiteValidation.issues[0]));
      return;
    }
    setSaving(true);
    try {
      const roadmapId = await createRoadmapWithTopics({
        userId: user.uid,
        title: preview.title || `${skill.trim()} Roadmap`,
        mode: 'skill',
        subjectOrSkill: skill.trim(),
        skillLevel,
        learningGoal: learningGoal.trim(),
        preferredLanguage: preferredLanguage.trim() || 'English',
        stagesOrUnits: buildStages(preview),
      });
      setSkillDraft(createInitialSkillRoadmapDraft());
      navigate(`/roadmaps/${roadmapId}`, { state: { from: '/create-roadmap/skill' } });
    } catch (cause) {
      setError(formatFriendlyError(cause, 'Failed to save roadmap.'));
    } finally {
      setSaving(false);
    }
  };

  const handleSaveAsSharedTemplate = async () => {
    if (!isAdmin || !preview || savingTemplate) return;
    setError(null);
    const prerequisiteValidation = normalizeRoadmapPrerequisites(preview.stages);
    if (prerequisiteValidation.issues.length > 0) {
      setError(describePrerequisiteIssue(prerequisiteValidation.issues[0]));
      return;
    }
    setSavingTemplate(true);
    try {
      const stagesOrUnits = buildStages(preview);
      const topicCount = stagesOrUnits.reduce((total, stage) => total + stage.topics.length, 0);
      await adminSaveRoadmapTemplate({
        title: preview.title || `${skill.trim()} Roadmap`,
        mode: 'skill',
        subjectOrSkill: skill.trim(),
        skillLevel,
        category: 'Custom Admin Template',
        description: learningGoal.trim() || `Structured ${skillLevel} roadmap for ${skill.trim()}.`,
        learningGoal: learningGoal.trim(),
        preferredLanguage: preferredLanguage.trim() || 'English',
        topicsCount: Math.max(1, topicCount),
        stagesOrUnits,
      });
      setTemplateSavedMessage('Saved to the shared template library.');
    } catch (cause) {
      setError(formatFriendlyError(cause, 'Unable to save template to the shared library.'));
    } finally {
      setSavingTemplate(false);
    }
  };

  const topicCount = preview?.stages.reduce((total, stage) => total + stage.topics.length, 0) || 0;
  const prerequisiteIssues = preview
    ? normalizeRoadmapPrerequisites(preview.stages).issues
    : [];
  const popularSkills = showAllSkills ? POPULAR_SKILLS : POPULAR_SKILLS.slice(0, 6);

  return (
    <DashboardLayout>
      <PageContainer className="max-w-3xl space-y-4 sm:space-y-5">
        <PageHeader
          title="Create skill roadmap"
          description="Tell us your learning goal. AI will build your personalized path."
        />

        <CreationStepIndicator
          steps={[
            { label: 'Configure' },
            { label: 'Review roadmap' },
            { label: 'Start learning' },
          ]}
          currentStep={step === 'review' && preview ? 1 : 0}
        />

        {error && <StatusMessage tone="error">{error}</StatusMessage>}
        {cacheNotice && <StatusMessage>{cacheNotice}</StatusMessage>}
        {templateSavedMessage && <StatusMessage tone="success">{templateSavedMessage}</StatusMessage>}

        {step === 'review' && preview ? (
          <section aria-labelledby="generated-roadmap-title" className="space-y-4">
            {prerequisiteIssues.length > 0 && (
              <StatusMessage tone="warning">
                <span className="font-medium">
                  Review {prerequisiteIssues.length === 1 ? 'this prerequisite' : 'these prerequisites'} before saving.
                </span>
                <ul className="mt-2 list-disc space-y-1 pl-5">
                  {prerequisiteIssues.map((issue, index) => (
                    <li key={`${issue.topicTitle}-${issue.prerequisiteTitle}-${index}`}>
                      {describePrerequisiteIssue(issue)}
                    </li>
                  ))}
                </ul>
              </StatusMessage>
            )}
            <div data-spatial-card="panel" className="rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900 sm:p-5">
              <div className="flex flex-col gap-3 border-b border-zinc-200 pb-4 dark:border-zinc-800 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
                  <p className="text-xs font-medium text-indigo-700 dark:text-indigo-300">
                    Generated roadmap preview
                  </p>
                  <h2 id="generated-roadmap-title" className="mt-1 break-words text-xl font-semibold text-zinc-950 dark:text-white">
                    {preview.title}
                  </h2>
                  <p className="mt-2 text-xs text-zinc-500 dark:text-zinc-400">
                    {skillLevel} · {preferredLanguage.trim() || 'English'} · {preview.stages.length} stages · {topicCount} topics
                  </p>
                  {learningGoal.trim() && (
                    <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-300">
                      Goal: {learningGoal.trim()}
                    </p>
                  )}
                </div>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => setSkillDraft((current) => ({ ...current, step: 'configure' }))}
                  leadingIcon={<BookOpen className="h-3.5 w-3.5" aria-hidden="true" />}
                >
                  Edit configuration
                </Button>
              </div>

              <ol className="mt-3 divide-y divide-zinc-100 dark:divide-zinc-800">
                {preview.stages.map((stage, stageIndex) => (
                  <li key={`${stageIndex}-${stage.title}`} className="py-2.5">
                    <details>
                      <summary className="flex cursor-pointer list-none items-start gap-2 rounded-md py-1 text-sm font-semibold text-zinc-900 outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:text-zinc-100">
                        <ChevronDown className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
                        <span className="min-w-0 flex-1">
                          Stage {stageIndex + 1}: {stage.title}
                          <span className="ml-2 text-xs font-normal text-zinc-500 dark:text-zinc-400">
                            {stage.topics.length} {stage.topics.length === 1 ? 'topic' : 'topics'}
                          </span>
                        </span>
                      </summary>
                      <div className="ml-6 mt-2 space-y-2 border-l border-zinc-200 pl-3 dark:border-zinc-700">
                        {stage.description && (
                          <p className="text-xs text-zinc-600 dark:text-zinc-400">{stage.description}</p>
                        )}
                        {stage.topics.map((topic, topicIndex) => (
                          <article key={`${topicIndex}-${topic.title}`} className="py-1">
                            <h3 className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                              {topic.title}
                            </h3>
                            {topic.description && (
                              <p className="mt-0.5 text-xs text-zinc-600 dark:text-zinc-400">
                                {topic.description}
                              </p>
                            )}
                            {topic.subtopics.length > 0 && (
                              <p className="mt-1 text-[11px] text-zinc-500 dark:text-zinc-500">
                                {topic.subtopics.join(' · ')}
                              </p>
                            )}
                            {topic.prerequisiteTopicTitles.length > 0 && (
                              <div className="mt-2">
                                <label
                                  htmlFor={`skill-prerequisites-${stageIndex}-${topicIndex}`}
                                  className="mb-1 block text-[11px] font-medium text-zinc-600 dark:text-zinc-400"
                                >
                                  Prerequisites (earlier topic titles, comma-separated)
                                </label>
                                <input
                                  id={`skill-prerequisites-${stageIndex}-${topicIndex}`}
                                  type="text"
                                  value={topic.prerequisiteTopicTitles.join(', ')}
                                  onChange={(event) =>
                                    updateTopicPrerequisites(stageIndex, topicIndex, event.target.value)
                                  }
                                  aria-invalid={prerequisiteIssues.some(
                                    (issue) => issue.topicTitle === topic.title
                                  )}
                                  className="min-h-9 w-full rounded-[var(--app-control-radius)] border border-zinc-200 bg-white px-3 text-xs text-zinc-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                                />
                              </div>
                            )}
                          </article>
                        ))}
                      </div>
                    </details>
                  </li>
                ))}
              </ol>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <Button
                size="sm"
                variant="secondary"
                disabled={generating}
                onClick={() => void generateRoadmap()}
                leadingIcon={
                  generating ? (
                    <LoaderCircle className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  )
                }
              >
                {generating ? 'Regenerating…' : 'Regenerate roadmap'}
              </Button>
              <div className="flex flex-wrap items-center gap-2">
                {isAdmin && (
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={savingTemplate || prerequisiteIssues.length > 0}
                    onClick={() => void handleSaveAsSharedTemplate()}
                    leadingIcon={
                      savingTemplate ? (
                        <LoaderCircle className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                      ) : (
                        <BookmarkPlus className="h-3.5 w-3.5" aria-hidden="true" />
                      )
                    }
                  >
                    {savingTemplate ? 'Saving template…' : 'Save to shared library'}
                  </Button>
                )}
                <Button
                  size="md"
                  variant="primary"
                  disabled={saving || generating || prerequisiteIssues.length > 0}
                  onClick={() => void handleSaveAndStart()}
                  leadingIcon={
                    saving ? (
                      <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    )
                  }
                >
                  {saving ? 'Saving roadmap…' : 'Save & start learning'}
                </Button>
              </div>
            </div>
          </section>
        ) : (
          <>
            <form
              onSubmit={handleGenerate}
              data-spatial-card="panel"
              className="space-y-4 rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900 sm:p-5"
            >
              <fieldset disabled={generating} className="space-y-4 disabled:opacity-80">
                <div>
                  <label htmlFor="skill-input" className="mb-1.5 block text-sm font-medium text-zinc-800 dark:text-zinc-200">
                    Skill or Technology
                  </label>
                  <input
                    id="skill-input"
                    type="text"
                    required
                    maxLength={160}
                    value={skill}
                    onChange={(event) => updateConfiguration({ skill: event.target.value })}
                    placeholder="Android Development"
                    className="min-h-10 w-full rounded-[var(--app-control-radius)] border border-zinc-200 bg-white px-3 text-sm text-zinc-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                  />
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {popularSkills.map((suggestion) => (
                      <button
                        key={suggestion}
                        type="button"
                        aria-pressed={skill === suggestion}
                        onClick={() => updateConfiguration({ skill: suggestion })}
                        className={`min-h-7 rounded-full border px-2.5 text-[11px] font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-600 ${
                          skill === suggestion
                            ? 'border-indigo-300 bg-indigo-50 text-indigo-800 dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-200'
                            : 'border-zinc-200 text-zinc-600 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800'
                        }`}
                      >
                        {suggestion}
                      </button>
                    ))}
                    <button
                      type="button"
                      aria-expanded={showAllSkills}
                      onClick={() => setShowAllSkills((value) => !value)}
                      className="inline-flex min-h-7 items-center gap-1 rounded-full px-2.5 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-600 dark:text-indigo-300 dark:hover:bg-indigo-950/50"
                    >
                      {showAllSkills ? 'Show less' : 'Show more'}
                      <ChevronDown className={`h-3.5 w-3.5 transition-transform ${showAllSkills ? 'rotate-180' : ''}`} aria-hidden="true" />
                    </button>
                  </div>
                </div>

                <fieldset className="min-w-0">
                  <legend className="mb-1.5 text-sm font-medium text-zinc-800 dark:text-zinc-200">
                    Current Skill Level
                  </legend>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                    {LEVEL_OPTIONS.map((option) => (
                      <button
                        key={option.value}
                        type="button"
                        aria-pressed={skillLevel === option.value}
                        onClick={() => updateConfiguration({ skillLevel: option.value })}
                        className={`min-w-0 rounded-lg border px-3 py-2 text-left transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 ${
                          skillLevel === option.value
                            ? 'border-indigo-500 bg-indigo-50 dark:border-indigo-400 dark:bg-indigo-950/50'
                            : 'border-zinc-200 bg-white hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:hover:bg-zinc-800'
                        }`}
                      >
                        <span className="block text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                          {option.value}
                        </span>
                        <span className="mt-0.5 block text-[11px] text-zinc-500 dark:text-zinc-400">
                          {option.description}
                        </span>
                      </button>
                    ))}
                  </div>
                </fieldset>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="learning-goal" className="mb-1.5 block text-sm font-medium text-zinc-800 dark:text-zinc-200">
                      Learning Goal
                    </label>
                    <textarea
                      id="learning-goal"
                      rows={3}
                      maxLength={400}
                      value={learningGoal}
                      onChange={(event) => updateConfiguration({ learningGoal: event.target.value })}
                      placeholder="Build production-ready apps with clean architecture and testing."
                      className="w-full rounded-[var(--app-control-radius)] border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                    />
                  </div>
                  <div>
                    <label htmlFor="pref-lang" className="mb-1.5 block text-sm font-medium text-zinc-800 dark:text-zinc-200">
                      Preferred Learning Language
                    </label>
                    <input
                      id="pref-lang"
                      type="text"
                      maxLength={60}
                      value={preferredLanguage}
                      onChange={(event) => updateConfiguration({ preferredLanguage: event.target.value })}
                      placeholder="English"
                      className="min-h-10 w-full rounded-[var(--app-control-radius)] border border-zinc-200 bg-white px-3 text-sm text-zinc-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                    />
                  </div>
                </div>
              </fieldset>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-zinc-100 pt-3 dark:border-zinc-800">
                <Link
                  to="/create-roadmap/templates?mode=skill"
                  className="inline-flex min-h-8 items-center gap-1 text-xs font-medium text-indigo-700 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-600 dark:text-indigo-300"
                >
                  Prefer an existing learning path? Browse skill templates
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
                <Button
                  type="submit"
                  variant="primary"
                  disabled={generating || !skill.trim()}
                  leadingIcon={
                    generating ? (
                      <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <Sparkles className="h-4 w-4" aria-hidden="true" />
                    )
                  }
                >
                  {generating ? 'Generating roadmap…' : 'Generate roadmap'}
                </Button>
              </div>
            </form>

            {preview && (
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setSkillDraft((current) => ({ ...current, step: 'review' }))}
                trailingIcon={<ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />}
              >
                Return to generated roadmap preview
              </Button>
            )}
          </>
        )}
      </PageContainer>
    </DashboardLayout>
  );
}
