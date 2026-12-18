import { useEffect, useRef, useState } from 'react';
import type { ChangeEvent, FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  FileUp,
  LoaderCircle,
  Plus,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { Button, PageContainer, PageHeader, StatusMessage } from '../components/PagePrimitives';
import { CreationStepIndicator } from '../components/CreationStepIndicator';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { useAuth } from '../context/AuthContext';
import {
  createInitialSyllabusRoadmapDraft,
  useRoadmapCreationDrafts,
} from '../context/RoadmapCreationDraftContext';
import { apiClient } from '../services/apiClient';
import {
  createRoadmapWithTopics,
  deleteSyllabusFile,
  getSyllabusStoragePath,
  uploadSyllabusFile,
} from '../services/firestoreService';
import { generateSafeId } from '../firebase/schemaConstants';
import type { ExtractedSyllabus } from '../types/models';
import { formatFriendlyError } from '../utils/errorFormat';
import { mapAcademicTemplateToSyllabus } from '../utils/roadmapTemplates';
import { saveReviewedSyllabus } from '../utils/syllabusSave';
import {
  describePrerequisiteIssue,
  normalizeRoadmapPrerequisites,
} from '../utils/roadmapPrerequisites';

const MAX_PDF_SIZE = 10 * 1024 * 1024;

function formatFileSize(bytes: number): string {
  return bytes < 1024 * 1024
    ? `${Math.max(1, Math.round(bytes / 1024))} KB`
    : `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function getTopicCount(syllabus: ExtractedSyllabus): number {
  return syllabus.units.reduce((total, unit) => total + unit.topics.length, 0);
}

function getSubtopicCount(syllabus: ExtractedSyllabus): number {
  return syllabus.units.reduce(
    (total, unit) =>
      total + unit.topics.reduce((topicTotal, topic) => topicTotal + topic.subtopics.length, 0),
    0
  );
}

function getOrderedSyllabusTopics(syllabus: ExtractedSyllabus) {
  return [
    ...syllabus.prerequisiteConcepts
      .filter((prerequisite) => prerequisite.included),
    ...syllabus.units.flatMap((unit) => unit.topics),
  ];
}

function normalizeSyllabusPrerequisites(syllabus: ExtractedSyllabus): ExtractedSyllabus {
  const prerequisiteTopics = syllabus.prerequisiteConcepts.filter(
    (prerequisite) => prerequisite.included
  );
  const unitTopics = syllabus.units.flatMap((unit) => unit.topics);
  const normalized = normalizeRoadmapPrerequisites([
    { topics: [...prerequisiteTopics, ...unitTopics] },
  ]);
  const normalizedTopics = normalized.stages[0].topics;
  const prerequisiteCount = prerequisiteTopics.length;
  let topicIndex = 0;
  const normalizedPrerequisites = syllabus.prerequisiteConcepts.map((prerequisite) => {
    if (!prerequisite.included) return prerequisite;
    return {
      ...normalizedTopics[topicIndex++],
      included: true,
    };
  });
  const normalizedUnits = syllabus.units.map((unit) => ({
    ...unit,
    topics: unit.topics.map(() => normalizedTopics[topicIndex++]),
  }));
  if (topicIndex !== prerequisiteCount + unitTopics.length) {
    throw new Error('Unable to normalize syllabus prerequisite order.');
  }
  return {
    ...syllabus,
    prerequisiteConcepts: normalizedPrerequisites,
    units: normalizedUnits,
  };
}

export function CreateSyllabusRoadmapPage() {
  const { user } = useAuth();
  const { syllabusDraft, setSyllabusDraft } = useRoadmapCreationDrafts();
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const roadmapIdRef = useRef<string | null>(null);
  const prerequisiteStageIdRef = useRef(generateSafeId('prereq'));
  const [extracting, setExtracting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saveIssue, setSaveIssue] = useState<'upload' | 'cleanup' | 'save' | null>(null);
  const [expandedUnitIds, setExpandedUnitIds] = useState<Set<string>>(new Set());

  const {
    subjectName,
    inputMode,
    syllabusText,
    pdfFile,
    pdfBase64,
    reviewed,
    cacheNotice,
    step,
    templateToLoad,
  } = syllabusDraft;

  useEffect(() => {
    roadmapIdRef.current = null;
  }, [user?.uid]);

  useEffect(() => {
    if (!templateToLoad || templateToLoad.mode !== 'academic') return;
    const mappedSyllabus = normalizeSyllabusPrerequisites(
      mapAcademicTemplateToSyllabus(templateToLoad)
    );
    setSyllabusDraft((current) => ({
      ...current,
      subjectName: templateToLoad.subjectOrSkill,
      inputMode: 'pdf',
      syllabusText: '',
      pdfFile: null,
      pdfBase64: null,
      reviewed: mappedSyllabus,
      cacheNotice: null,
      step: 'review',
      templateToLoad: null,
    }));
    setExpandedUnitIds(new Set(mappedSyllabus.units[0] ? [mappedSyllabus.units[0].id] : []));
    setError(null);
    setSaveIssue(null);
  }, [setSyllabusDraft, templateToLoad]);

  const hasUnsavedSyllabus =
    Boolean(subjectName.trim()) ||
    Boolean(syllabusText.trim()) ||
    Boolean(pdfFile) ||
    Boolean(reviewed);

  useEffect(() => {
    if (!hasUnsavedSyllabus) return;
    const warnBeforeLeaving = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', warnBeforeLeaving);
    return () => window.removeEventListener('beforeunload', warnBeforeLeaving);
  }, [hasUnsavedSyllabus]);

  useEffect(() => {
    const firstUnitId = reviewed?.units[0]?.id;
    if (firstUnitId) {
      setExpandedUnitIds((current) => (current.size ? current : new Set([firstUnitId])));
    }
  }, [reviewed?.units[0]?.id]);

  const updateSubjectName = (value: string) => {
    setSyllabusDraft((current) => ({
      ...current,
      subjectName: value,
      reviewed: current.reviewed
        ? { ...current.reviewed, subjectName: value }
        : current.reviewed,
    }));
  };

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      setError('Please select a valid PDF file.');
      event.target.value = '';
      return;
    }
    if (file.size > MAX_PDF_SIZE) {
      setError('PDF size must be under 10 MB.');
      event.target.value = '';
      return;
    }

    setError(null);
    setSaveIssue(null);
    setSyllabusDraft((current) => ({ ...current, pdfFile: file, pdfBase64: null }));
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      const base64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
      setSyllabusDraft((current) =>
        current.pdfFile === file ? { ...current, pdfBase64: base64 } : current
      );
    };
    reader.onerror = () => setError('Unable to read the selected PDF file.');
    reader.readAsDataURL(file);
  };

  const removePdf = () => {
    setError(null);
    setSaveIssue(null);
    setSyllabusDraft((current) => ({ ...current, pdfFile: null, pdfBase64: null }));
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleExtract = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!subjectName.trim()) {
      setError('Please enter the subject name.');
      return;
    }
    if (inputMode === 'pdf' && !pdfBase64) {
      setError('Please upload a syllabus PDF or switch to Paste syllabus text.');
      return;
    }
    if (inputMode === 'text' && syllabusText.trim().length < 20) {
      setError('Please paste your syllabus text (at least 20 characters).');
      return;
    }

    setError(null);
    setSyllabusDraft((current) => ({ ...current, cacheNotice: null }));
    setExtracting(true);
    try {
      const result = await apiClient.extractSyllabus({
        subjectName: subjectName.trim(),
        syllabusText: inputMode === 'text' ? syllabusText.trim() : undefined,
        pdfBase64: inputMode === 'pdf' ? pdfBase64 || undefined : undefined,
        pdfMimeType: 'application/pdf',
      });
      const response = result.value;
      const nextReview = normalizeSyllabusPrerequisites({
        subjectName: response.subjectName || subjectName.trim(),
        units: (response.units || []).map((unit, unitIndex) => ({
          id: generateSafeId(`unit${unitIndex}`),
          title: unit.title,
          description: '',
          order: unitIndex,
          topics: (unit.topics || []).map((topic) => ({
            id: generateSafeId('top'),
            title: topic.title,
            description: topic.description || '',
            subtopics: topic.subtopics || [],
            learningObjectives: topic.learningObjectives || [],
          })),
        })),
        prerequisiteConcepts: (response.prerequisiteConcepts || []).map((prerequisite) => ({
          id: generateSafeId('pre'),
          title: prerequisite.title,
          description: prerequisite.description || '',
          subtopics: prerequisite.subtopics || [],
          learningObjectives: prerequisite.learningObjectives || [],
          included: true,
        })),
      });
      setSyllabusDraft((current) => ({
        ...current,
        subjectName: nextReview.subjectName,
        reviewed: nextReview,
        cacheNotice:
          result.cacheWarning ||
          (result.cacheHit
            ? 'Loaded your saved syllabus extraction; no AI regeneration was needed.'
            : null),
        step: 'review',
      }));
      setExpandedUnitIds(new Set(nextReview.units[0] ? [nextReview.units[0].id] : []));
    } catch (cause) {
      setError(formatFriendlyError(cause, 'Unable to analyze the syllabus.'));
    } finally {
      setExtracting(false);
    }
  };

  const updateUnitTitle = (unitId: string, title: string) => {
    setSyllabusDraft((current) => {
      if (!current.reviewed) return current;
      return {
        ...current,
        reviewed: {
          ...current.reviewed,
          units: current.reviewed.units.map((unit) =>
            unit.id === unitId ? { ...unit, title } : unit
          ),
        },
      };
    });
  };

  const addUnit = () => {
    const unitId = generateSafeId('unit');
    setSyllabusDraft((current) => {
      if (!current.reviewed) return current;
      return {
        ...current,
        reviewed: {
          ...current.reviewed,
          units: [
            ...current.reviewed.units,
            {
              id: unitId,
              title: `Unit ${current.reviewed.units.length + 1}: New Unit`,
              description: '',
              order: current.reviewed.units.length,
              topics: [
                {
                  id: generateSafeId('top'),
                  title: 'New Topic',
                  description: '',
                  subtopics: ['Core Concept'],
                  learningObjectives: ['Understand core principles'],
                },
              ],
            },
          ],
        },
      };
    });
    setExpandedUnitIds((current) => new Set([...current, unitId]));
  };

  const removeUnit = (unitId: string) => {
    setSyllabusDraft((current) => {
      if (!current.reviewed || current.reviewed.units.length <= 1) return current;
      return {
        ...current,
        reviewed: {
          ...current.reviewed,
          units: current.reviewed.units.filter((unit) => unit.id !== unitId),
        },
      };
    });
    setExpandedUnitIds((current) => {
      const next = new Set(current);
      next.delete(unitId);
      return next;
    });
  };

  const updateTopic = (
    unitId: string,
    topicId: string,
    patch: Partial<{
      title: string;
      description: string;
      subtopicsText: string;
      prerequisiteTitlesText: string;
    }>
  ) => {
    setSyllabusDraft((current) => {
      if (!current.reviewed) return current;
      return {
        ...current,
        reviewed: {
          ...current.reviewed,
          units: current.reviewed.units.map((unit) => {
            if (unit.id !== unitId) return unit;
            return {
              ...unit,
              topics: unit.topics.map((topic) => {
                if (topic.id !== topicId) return topic;
                return {
                  ...topic,
                  ...(patch.title !== undefined ? { title: patch.title } : {}),
                  ...(patch.description !== undefined ? { description: patch.description } : {}),
                  ...(patch.subtopicsText !== undefined
                    ? {
                        subtopics: patch.subtopicsText
                          .split(',')
                          .map((subtopic) => subtopic.trim())
                          .filter(Boolean),
                      }
                    : {}),
                  ...(patch.prerequisiteTitlesText !== undefined
                    ? {
                        prerequisiteTitles: patch.prerequisiteTitlesText
                          .split(',')
                          .map((title) => title.trim())
                          .filter(Boolean),
                      }
                    : {}),
                };
              }),
            };
          }),
        },
      };
    });
  };

  const updatePrerequisiteConcepts = (prerequisiteId: string, value: string) => {
    setSyllabusDraft((current) => {
      if (!current.reviewed) return current;
      return {
        ...current,
        reviewed: {
          ...current.reviewed,
          prerequisiteConcepts: current.reviewed.prerequisiteConcepts.map((prerequisite) =>
            prerequisite.id === prerequisiteId
              ? {
                  ...prerequisite,
                  prerequisiteTitles: value
                    .split(',')
                    .map((title) => title.trim())
                    .filter(Boolean),
                }
              : prerequisite
          ),
        },
      };
    });
  };

  const addTopicToUnit = (unitId: string) => {
    setSyllabusDraft((current) => {
      if (!current.reviewed) return current;
      return {
        ...current,
        reviewed: {
          ...current.reviewed,
          units: current.reviewed.units.map((unit) =>
            unit.id === unitId
              ? {
                  ...unit,
                  topics: [
                    ...unit.topics,
                    {
                      id: generateSafeId('top'),
                      title: 'New Syllabus Topic',
                      description: '',
                      subtopics: ['Key concept'],
                      learningObjectives: ['Master topic fundamentals'],
                    },
                  ],
                }
              : unit
          ),
        },
      };
    });
  };

  const removeTopicFromUnit = (unitId: string, topicId: string) => {
    setSyllabusDraft((current) => {
      if (!current.reviewed) return current;
      return {
        ...current,
        reviewed: {
          ...current.reviewed,
          units: current.reviewed.units.map((unit) =>
            unit.id === unitId
              ? { ...unit, topics: unit.topics.filter((topic) => topic.id !== topicId) }
              : unit
          ),
        },
      };
    });
  };

  const togglePrerequisite = (prerequisiteId: string) => {
    setSyllabusDraft((current) => {
      if (!current.reviewed) return current;
      return {
        ...current,
        reviewed: {
          ...current.reviewed,
          prerequisiteConcepts: current.reviewed.prerequisiteConcepts.map((prerequisite) =>
            prerequisite.id === prerequisiteId
              ? { ...prerequisite, included: !prerequisite.included }
              : prerequisite
          ),
        },
      };
    });
  };

  const handleConfirmAndCreate = async (
    includePdf = inputMode === 'pdf' && Boolean(pdfFile)
  ) => {
    if (!user || !reviewed || saving) return;
    const validUnits = reviewed.units.filter(
      (unit) => unit.title.trim() && unit.topics.length > 0
    );
    if (validUnits.length === 0) {
      setError('Your syllabus must have at least one unit containing at least one topic.');
      return;
    }

    setError(null);
    setSaveIssue(null);
    setSaving(true);
    try {
      const roadmapId = roadmapIdRef.current || generateSafeId('rm');
      roadmapIdRef.current = roadmapId;

      const includedPrerequisites = reviewed.prerequisiteConcepts.filter(
        (prerequisite) => prerequisite.included
      );
      const stagesOrUnits: Array<{
        id: string;
        title: string;
        description?: string;
        order: number;
        topics: Array<{
          id: string;
          title: string;
          description?: string;
          subtopics: string[];
          prerequisiteTitles?: string[];
          isPrerequisiteBridge: boolean;
          learningObjectives: string[];
          practicalTasks?: string[];
          suggestedProjects?: string[];
        }>;
      }> = [];

      if (includedPrerequisites.length > 0) {
        stagesOrUnits.push({
          id: prerequisiteStageIdRef.current,
          title: 'AI-Suggested Prerequisite Concepts (Bridge)',
          description: 'Foundational concepts recommended prior to starting syllabus units.',
          order: 0,
          topics: includedPrerequisites.map((prerequisite) => ({
            id: prerequisite.id,
            title: prerequisite.title,
            description: prerequisite.description,
            subtopics: prerequisite.subtopics,
            prerequisiteTitles: prerequisite.prerequisiteTitles || [],
            isPrerequisiteBridge: true,
            learningObjectives: prerequisite.learningObjectives,
            practicalTasks: prerequisite.practicalTasks || [],
            suggestedProjects: prerequisite.suggestedProjects || [],
          })),
        });
      }

      validUnits.forEach((unit) => {
        stagesOrUnits.push({
          id: unit.id,
          title: unit.title.trim(),
          description: unit.description || 'Extracted syllabus unit',
          order: stagesOrUnits.length,
          topics: unit.topics.map((topic) => ({
            id: topic.id,
            title: topic.title.trim() || 'Untitled Topic',
            description: topic.description,
            subtopics: topic.subtopics.length > 0 ? topic.subtopics : [topic.title.trim()],
            prerequisiteTitles: topic.prerequisiteTitles || [],
            isPrerequisiteBridge: false,
            learningObjectives:
              topic.learningObjectives.length > 0
                ? topic.learningObjectives
                : [`Understand ${topic.title.trim()}`],
            practicalTasks: topic.practicalTasks || [],
            suggestedProjects: topic.suggestedProjects || [],
          })),
        });
      });

      const prerequisiteNormalization = normalizeRoadmapPrerequisites(stagesOrUnits);
      if (prerequisiteNormalization.issues.length > 0) {
        setError(describePrerequisiteIssue(prerequisiteNormalization.issues[0]));
        return;
      }

      const storagePath = getSyllabusStoragePath(user.uid, roadmapId);
      const result = await saveReviewedSyllabus({
        includePdf,
        file: includePdf ? pdfFile : null,
        storagePath,
        upload: (file) => uploadSyllabusFile(user.uid, roadmapId, file),
        remove: (path) => deleteSyllabusFile(user.uid, path),
        save: (syllabusStoragePath) =>
          createRoadmapWithTopics({
            userId: user.uid,
            roadmapId,
            preserveTopicIds: true,
            title: `${reviewed.subjectName} — Academic Syllabus`,
            mode: 'academic',
            subjectOrSkill: reviewed.subjectName,
            skillLevel: 'Academic',
            syllabusFileName: includePdf ? pdfFile?.name : undefined,
            syllabusStoragePath,
            stagesOrUnits: prerequisiteNormalization.stages,
          }),
      });

      if (result.status !== 'saved') {
        const messages = {
          'upload-failed': 'The syllabus PDF could not be uploaded. Retry, or continue without the PDF.',
          'cleanup-failed': 'The staged syllabus PDF could not be removed. Retry before continuing without it.',
          'save-failed': 'The roadmap could not be saved. Your review is preserved; retry the save.',
        } as const;
        const issueByStatus = {
          'upload-failed': 'upload',
          'cleanup-failed': 'cleanup',
          'save-failed': 'save',
        } as const;
        setSaveIssue(issueByStatus[result.status]);
        setError(formatFriendlyError(result.error, messages[result.status]));
        return;
      }

      setSyllabusDraft(createInitialSyllabusRoadmapDraft());
      roadmapIdRef.current = null;
      navigate(`/roadmaps/${result.roadmapId}`, { state: { from: '/create-roadmap/syllabus' } });
    } catch (cause) {
      setError(formatFriendlyError(cause, 'Unable to save academic roadmap.'));
    } finally {
      setSaving(false);
    }
  };

  const topicCount = reviewed ? getTopicCount(reviewed) : 0;
  const subtopicCount = reviewed ? getSubtopicCount(reviewed) : 0;
  const canContinueWithoutPdf =
    saveIssue === 'upload' ||
    saveIssue === 'cleanup' ||
    (saveIssue === 'save' && inputMode === 'pdf' && Boolean(pdfFile));
  const prerequisiteIssues = reviewed
    ? normalizeRoadmapPrerequisites([{ topics: getOrderedSyllabusTopics(reviewed) }]).issues
    : [];

  return (
    <DashboardLayout>
      <PageContainer className="max-w-5xl space-y-4 sm:space-y-5">
        <PageHeader
          title="Create academic roadmap"
          description="Transform your syllabus into a structured learning journey."
        />

        <CreationStepIndicator
          steps={[
            { label: 'Add syllabus' },
            { label: 'Review & edit' },
            { label: 'Start learning' },
          ]}
          currentStep={step === 'review' && reviewed ? 1 : 0}
        />

        {error && <StatusMessage tone="error">{error}</StatusMessage>}
        {cacheNotice && <StatusMessage>{cacheNotice}</StatusMessage>}

        {step === 'review' && reviewed ? (
          <section aria-labelledby="syllabus-review-title" className="space-y-4">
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
            <header className="rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900 sm:p-5">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
                  <p className="text-xs font-medium text-indigo-700 dark:text-indigo-300">
                    Review &amp; edit extracted curriculum
                  </p>
                  <h2 id="syllabus-review-title" className="mt-1 break-words text-xl font-semibold text-zinc-950 dark:text-white">
                    {reviewed.subjectName}
                  </h2>
                </div>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => setSyllabusDraft((current) => ({ ...current, step: 'configure' }))}
                  leadingIcon={<ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />}
                >
                  Back to syllabus
                </Button>
              </div>
              <dl className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
                {[
                  { label: 'Syllabus units', value: reviewed.units.length },
                  { label: 'Syllabus topics', value: topicCount },
                  { label: 'Subtopics', value: subtopicCount },
                  { label: 'Prerequisite topics', value: reviewed.prerequisiteConcepts.length },
                ].map((item) => (
                  <div key={item.label} className="rounded-lg bg-zinc-50 px-3 py-2 dark:bg-zinc-800/60">
                    <dt className="text-[11px] text-zinc-500 dark:text-zinc-400">{item.label}</dt>
                    <dd className="mt-0.5 text-sm font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">
                      {item.value}
                    </dd>
                  </div>
                ))}
              </dl>
            </header>

            {reviewed.prerequisiteConcepts.length > 0 && (
              <section className="rounded-xl border border-indigo-200 bg-indigo-50/50 p-4 dark:border-indigo-900 dark:bg-indigo-950/20 sm:p-5">
                <div className="mb-3">
                  <h3 className="text-sm font-semibold text-zinc-950 dark:text-white">
                    Optional prerequisite bridge
                  </h3>
                  <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
                    These topics are separate from the original syllabus units and are not included in the unit or topic counts above.
                  </p>
                </div>
                <ul className="divide-y divide-indigo-100 dark:divide-indigo-900/70">
                  {reviewed.prerequisiteConcepts.map((prerequisite) => (
                    <li key={prerequisite.id} className="py-2 first:pt-0 last:pb-0">
                      <label className="flex items-start gap-2.5">
                        <input
                          type="checkbox"
                          checked={prerequisite.included}
                          onChange={() => togglePrerequisite(prerequisite.id)}
                          className="mt-1 rounded border-zinc-300 text-indigo-600 focus:ring-indigo-500"
                        />
                        <span className="min-w-0">
                          <span className="block text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                            {prerequisite.title}
                          </span>
                          {prerequisite.description && (
                            <span className="mt-0.5 block text-xs text-zinc-600 dark:text-zinc-400">
                              {prerequisite.description}
                            </span>
                          )}
                          {(prerequisite.prerequisiteTitles?.length || 0) > 0 && (
                            <span className="mt-2 block">
                              <label
                                htmlFor={`bridge-prerequisites-${prerequisite.id}`}
                                className="mb-1 block text-[11px] font-medium text-zinc-600 dark:text-zinc-400"
                              >
                                Prerequisites (earlier topic titles, comma-separated)
                              </label>
                              <input
                                id={`bridge-prerequisites-${prerequisite.id}`}
                                type="text"
                                value={prerequisite.prerequisiteTitles?.join(', ') || ''}
                                onChange={(event) =>
                                  updatePrerequisiteConcepts(prerequisite.id, event.target.value)
                                }
                                aria-invalid={prerequisiteIssues.some(
                                  (issue) => issue.topicTitle === prerequisite.title
                                )}
                                className="min-h-9 w-full rounded-[var(--app-control-radius)] border border-zinc-200 bg-white px-3 text-xs text-zinc-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                              />
                            </span>
                          )}
                        </span>
                      </label>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            <section aria-labelledby="syllabus-units-title" className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 id="syllabus-units-title" className="text-sm font-semibold text-zinc-950 dark:text-white">
                    Original syllabus units
                  </h3>
                  <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                    Expand a unit to edit its title, topics, and subtopics.
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={addUnit}
                  leadingIcon={<Plus className="h-3.5 w-3.5" aria-hidden="true" />}
                >
                  Add unit
                </Button>
              </div>

              {reviewed.units.length === 0 ? (
                <StatusMessage tone="warning">
                  No syllabus units were extracted. Add a unit before continuing.
                </StatusMessage>
              ) : (
                <ol className="divide-y divide-zinc-200 border-y border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
                  {reviewed.units.map((unit, unitIndex) => {
                    const isExpanded = expandedUnitIds.has(unit.id);
                    return (
                      <li key={unit.id} className="py-2">
                        <div className="flex min-w-0 items-center gap-2">
                          <button
                            type="button"
                            aria-expanded={isExpanded}
                            aria-controls={`syllabus-unit-${unit.id}`}
                            onClick={() =>
                              setExpandedUnitIds((current) => {
                                const next = new Set(current);
                                if (next.has(unit.id)) next.delete(unit.id);
                                else next.add(unit.id);
                                return next;
                              })
                            }
                            className="flex min-h-10 min-w-0 flex-1 items-center gap-2 rounded-lg px-2 text-left hover:bg-zinc-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-600 dark:hover:bg-zinc-900"
                          >
                            <ChevronDown
                              className={`h-4 w-4 shrink-0 text-zinc-500 transition-transform ${isExpanded ? 'rotate-180' : ''}`}
                              aria-hidden="true"
                            />
                            <span className="min-w-0 flex-1">
                              <span className="block break-words text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                                {unit.title || `Unit ${unitIndex + 1}`}
                              </span>
                              <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
                                {unit.topics.length} {unit.topics.length === 1 ? 'topic' : 'topics'}
                              </span>
                            </span>
                          </button>
                          {reviewed.units.length > 1 && (
                            <Button
                              size="sm"
                              variant="ghost"
                              aria-label={`Remove ${unit.title || `unit ${unitIndex + 1}`}`}
                              onClick={() => removeUnit(unit.id)}
                              leadingIcon={<Trash2 className="h-4 w-4" aria-hidden="true" />}
                            />
                          )}
                        </div>

                        <div id={`syllabus-unit-${unit.id}`} hidden={!isExpanded} className="mt-2 space-y-3 px-2 pb-2">
                          <div>
                            <label htmlFor={`unit-title-${unit.id}`} className="mb-1 block text-[11px] font-medium text-zinc-600 dark:text-zinc-400">
                              Original unit title and numbering
                            </label>
                            <input
                              id={`unit-title-${unit.id}`}
                              type="text"
                              value={unit.title}
                              onChange={(event) => updateUnitTitle(unit.id, event.target.value)}
                              className="min-h-9 w-full rounded-[var(--app-control-radius)] border border-zinc-200 bg-white px-3 text-sm text-zinc-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                            />
                          </div>

                          <ol className="divide-y divide-zinc-100 dark:divide-zinc-800">
                            {unit.topics.map((topic, topicIndex) => (
                              <li key={topic.id} className="space-y-2 py-3 first:pt-1">
                                <div className="flex items-center gap-2">
                                  <span className="w-6 shrink-0 text-[10px] tabular-nums text-zinc-400">
                                    {topicIndex + 1}.
                                  </span>
                                  <label htmlFor={`topic-title-${topic.id}`} className="sr-only">
                                    Topic title
                                  </label>
                                  <input
                                    id={`topic-title-${topic.id}`}
                                    type="text"
                                    value={topic.title}
                                    onChange={(event) =>
                                      updateTopic(unit.id, topic.id, { title: event.target.value })
                                    }
                                    placeholder="Topic title"
                                    className="min-h-9 min-w-0 flex-1 rounded-[var(--app-control-radius)] border border-zinc-200 bg-white px-3 text-sm text-zinc-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                                  />
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    aria-label={`Remove topic ${topic.title}`}
                                    onClick={() => removeTopicFromUnit(unit.id, topic.id)}
                                    leadingIcon={<X className="h-4 w-4" aria-hidden="true" />}
                                  />
                                </div>
                                <label htmlFor={`topic-description-${topic.id}`} className="sr-only">
                                  Topic description
                                </label>
                                <input
                                  id={`topic-description-${topic.id}`}
                                  type="text"
                                  value={topic.description}
                                  onChange={(event) =>
                                    updateTopic(unit.id, topic.id, { description: event.target.value })
                                  }
                                  placeholder="Short topic description (optional)"
                                  className="min-h-8 w-full rounded-[var(--app-control-radius)] border border-zinc-200 bg-white px-3 text-xs text-zinc-700 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-300"
                                />
                                <div>
                                  <label htmlFor={`topic-subtopics-${topic.id}`} className="mb-1 block text-[11px] text-zinc-500 dark:text-zinc-400">
                                    Subtopics, separated by commas
                                  </label>
                                  <textarea
                                    id={`topic-subtopics-${topic.id}`}
                                    rows={2}
                                    value={topic.subtopics.join(', ')}
                                    onChange={(event) =>
                                      updateTopic(unit.id, topic.id, {
                                        subtopicsText: event.target.value,
                                      })
                                    }
                                    className="w-full rounded-[var(--app-control-radius)] border border-zinc-200 bg-white px-3 py-2 text-xs text-zinc-800 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200"
                                  />
                                </div>
                                {(topic.prerequisiteTitles?.length || 0) > 0 && (
                                  <div>
                                    <label
                                      htmlFor={`topic-prerequisites-${topic.id}`}
                                      className="mb-1 block text-[11px] font-medium text-zinc-600 dark:text-zinc-400"
                                    >
                                      Prerequisites (earlier topic titles, comma-separated)
                                    </label>
                                    <input
                                      id={`topic-prerequisites-${topic.id}`}
                                      type="text"
                                      value={topic.prerequisiteTitles?.join(', ') || ''}
                                      onChange={(event) =>
                                        updateTopic(unit.id, topic.id, {
                                          prerequisiteTitlesText: event.target.value,
                                        })
                                      }
                                      aria-invalid={prerequisiteIssues.some(
                                        (issue) => issue.topicTitle === topic.title
                                      )}
                                      className="min-h-9 w-full rounded-[var(--app-control-radius)] border border-zinc-200 bg-white px-3 text-xs text-zinc-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                                    />
                                  </div>
                                )}
                              </li>
                            ))}
                          </ol>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => addTopicToUnit(unit.id)}
                            leadingIcon={<Plus className="h-3.5 w-3.5" aria-hidden="true" />}
                          >
                            Add topic to unit
                          </Button>
                        </div>
                      </li>
                    );
                  })}
                </ol>
              )}
            </section>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-zinc-200 pt-4 dark:border-zinc-800">
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Review the original units and optional prerequisite bridge before saving.
              </p>
              <div className="flex flex-wrap items-center gap-2">
                {canContinueWithoutPdf && (
                  <Button
                    size="md"
                    variant="secondary"
                    disabled={saving || extracting}
                    onClick={() => void handleConfirmAndCreate(false)}
                  >
                    Continue without PDF
                  </Button>
                )}
                <Button
                  size="md"
                  variant="primary"
                  disabled={saving || extracting || prerequisiteIssues.length > 0}
                  onClick={() =>
                    void handleConfirmAndCreate(saveIssue === 'cleanup' ? false : undefined)
                  }
                  leadingIcon={
                    saving ? (
                      <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    )
                  }
                >
                  {saving
                    ? 'Saving roadmap…'
                    : saveIssue === 'upload'
                      ? 'Retry PDF upload & save'
                      : saveIssue === 'cleanup'
                        ? 'Retry cleanup'
                        : saveIssue === 'save'
                          ? 'Retry save'
                          : 'Save & start learning'}
                </Button>
              </div>
            </div>
          </section>
        ) : (
          <section aria-labelledby="syllabus-configuration-title" className="space-y-4">
            <form
              onSubmit={handleExtract}
              className="space-y-4 rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900 sm:p-5"
            >
              <div>
                <h2 id="syllabus-configuration-title" className="mb-3 text-sm font-semibold text-zinc-950 dark:text-white">
                  Add your syllabus
                </h2>
                <label htmlFor="subject-name" className="mb-1.5 block text-sm font-medium text-zinc-800 dark:text-zinc-200">
                  Academic Subject Name
                </label>
                <input
                  id="subject-name"
                  type="text"
                  required
                  maxLength={160}
                  value={subjectName}
                  onChange={(event) => updateSubjectName(event.target.value)}
                  placeholder="Operating Systems"
                  className="min-h-10 w-full rounded-[var(--app-control-radius)] border border-zinc-200 bg-white px-3 text-sm text-zinc-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                />
              </div>

              <fieldset>
                <legend className="mb-1.5 text-sm font-medium text-zinc-800 dark:text-zinc-200">
                  Syllabus Input Method
                </legend>
                <div className="inline-flex rounded-lg border border-zinc-200 bg-zinc-50 p-1 dark:border-zinc-700 dark:bg-zinc-800">
                  {([
                    { mode: 'pdf', label: 'Upload PDF' },
                    { mode: 'text', label: 'Paste syllabus text' },
                  ] as const).map((option) => (
                    <button
                      key={option.mode}
                      type="button"
                      aria-pressed={inputMode === option.mode}
                      onClick={() =>
                        setSyllabusDraft((current) => ({ ...current, inputMode: option.mode }))
                      }
                      className={`min-h-8 rounded-md px-3 text-xs font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-600 ${
                        inputMode === option.mode
                          ? 'bg-white text-indigo-700 shadow-sm dark:bg-zinc-950 dark:text-indigo-300'
                          : 'text-zinc-600 hover:text-zinc-950 dark:text-zinc-300 dark:hover:text-white'
                      }`}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              </fieldset>

              {inputMode === 'pdf' ? (
                <div className="rounded-lg border border-dashed border-zinc-300 bg-zinc-50 p-4 dark:border-zinc-700 dark:bg-zinc-950 sm:p-5">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                    <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
                      <FileUp className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                        {pdfFile ? pdfFile.name : 'Choose a syllabus PDF'}
                      </p>
                      <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                        PDF only · Maximum file size 10 MB
                      </p>
                      {pdfFile && (
                        <p className="mt-1 text-xs tabular-nums text-zinc-500 dark:text-zinc-400">
                          {formatFileSize(pdfFile.size)}
                        </p>
                      )}
                    </div>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="application/pdf,.pdf"
                      aria-label="Choose syllabus PDF file"
                      onChange={handleFileChange}
                      className="sr-only"
                    />
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => fileInputRef.current?.click()}
                      leadingIcon={<FileUp className="h-3.5 w-3.5" aria-hidden="true" />}
                    >
                      {pdfFile ? 'Replace PDF' : 'Choose PDF'}
                    </Button>
                    {pdfFile && (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={removePdf}
                        aria-label="Remove selected PDF"
                        leadingIcon={<Trash2 className="h-3.5 w-3.5" aria-hidden="true" />}
                      >
                        Remove
                      </Button>
                    )}
                  </div>
                  <p className="mt-3 text-[11px] text-zinc-500 dark:text-zinc-400">
                    The selected PDF is analyzed using the existing Gemini workflow and uploaded to your learning workspace when you save.
                  </p>
                </div>
              ) : (
                <div>
                  <label htmlFor="syllabus-text" className="mb-1.5 block text-sm font-medium text-zinc-800 dark:text-zinc-200">
                    Paste Syllabus Text
                  </label>
                  <textarea
                    id="syllabus-text"
                    rows={8}
                    value={syllabusText}
                    onChange={(event) =>
                      setSyllabusDraft((current) => ({ ...current, syllabusText: event.target.value }))
                    }
                    placeholder="Unit 1: Introduction to Operating Systems — Process management, threads, CPU scheduling..."
                    className="w-full rounded-[var(--app-control-radius)] border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                  />
                  <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                    Enter at least 20 characters to analyze the syllabus.
                  </p>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-zinc-100 pt-3 dark:border-zinc-800">
                <Link
                  to="/create-roadmap/templates?mode=academic"
                  className="inline-flex min-h-8 items-center gap-1 text-xs font-medium text-indigo-700 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-600 dark:text-indigo-300"
                >
                  Looking for a standard syllabus? Browse academic templates
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
                <Button
                  type="submit"
                  variant="primary"
                  disabled={extracting}
                  leadingIcon={
                    extracting ? (
                      <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <Sparkles className="h-4 w-4" aria-hidden="true" />
                    )
                  }
                >
                  {extracting ? 'Analyzing syllabus…' : 'Analyze syllabus'}
                </Button>
              </div>
            </form>

            {step === 'configure' && reviewed && (
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setSyllabusDraft((current) => ({ ...current, step: 'review' }))}
                trailingIcon={<ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />}
              >
                Return to current review
              </Button>
            )}
          </section>
        )}
      </PageContainer>
    </DashboardLayout>
  );
}
