import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  FileUp,
  Loader2,
  Plus,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Zap,
} from 'lucide-react';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { useAuth } from '../context/AuthContext';
import { apiClient } from '../services/apiClient';
import {
  cloneTemplateToUserRoadmap,
  createRoadmapWithTopics,
  getRoadmapTemplates,
  uploadSyllabusFile,
} from '../services/firestoreService';
import { generateSafeId } from '../firebase/schemaConstants';
import type { ExtractedSyllabus, RoadmapTemplate } from '../types/models';
import { formatFriendlyError } from '../utils/errorFormat';

export function CreateSyllabusRoadmapPage() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [activeSection, setActiveSection] = useState<'existing' | 'generate'>('existing');
  const [subjectName, setSubjectName] = useState('');
  const [inputMode, setInputMode] = useState<'pdf' | 'text'>('pdf');
  const [syllabusText, setSyllabusText] = useState('');
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [pdfBase64, setPdfBase64] = useState<string | null>(null);

  const [extracting, setExtracting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cacheNotice, setCacheNotice] = useState<string | null>(null);

  const [academicTemplates, setAcademicTemplates] = useState<RoadmapTemplate[]>([]);
  const [loadingTemplates, setLoadingTemplates] = useState(true);
  const [cloningId, setCloningId] = useState<string | null>(null);
  const [reviewed, setReviewed] = useState<ExtractedSyllabus | null>(null);

  useEffect(() => {
    getRoadmapTemplates()
      .then((all) => setAcademicTemplates(all.filter((t) => t.mode === 'academic')))
      .catch((err) => setError(formatFriendlyError(err, 'Unable to load existing academic roadmaps.')))
      .finally(() => setLoadingTemplates(false));
  }, []);

  const handleStartTemplate = async (tpl: RoadmapTemplate) => {
    if (!user || cloningId) return;
    setError(null);
    setCloningId(tpl.id);
    try {
      const roadmapId = await cloneTemplateToUserRoadmap(user.uid, tpl);
      navigate(`/roadmaps/${roadmapId}`);
    } catch (err) {
      setError(formatFriendlyError(err, 'Unable to start pre-stored syllabus roadmap.'));
      setCloningId(null);
    }
  };

  const handleLoadIntoEditor = (tpl: RoadmapTemplate) => {
    setError(null);
    setActiveSection('generate');
    setSubjectName(tpl.subjectOrSkill);
    const prereqTopics = tpl.stagesOrUnits
      .flatMap((s) => s.topics.filter((t) => t.isPrerequisiteBridge))
      .map((t) => ({
        id: generateSafeId('pre'),
        title: t.title,
        description: t.description || '',
        subtopics: t.subtopics || [],
        learningObjectives: t.learningObjectives || [],
        included: true,
      }));
    const regularUnits = tpl.stagesOrUnits
      .map((s, idx) => ({
        id: generateSafeId(`unit${idx}`),
        title: s.title,
        topics: s.topics
          .filter((t) => !t.isPrerequisiteBridge)
          .map((t) => ({
            id: generateSafeId('top'),
            title: t.title,
            description: t.description || '',
            subtopics: t.subtopics || [],
            learningObjectives: t.learningObjectives || [],
          })),
      }))
      .filter((u) => u.topics.length > 0);

    setReviewed({
      subjectName: tpl.subjectOrSkill,
      units: regularUnits,
      prerequisiteConcepts: prereqTopics,
    });
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      setError('Please select a valid PDF file.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setError('PDF size must be under 10 MB.');
      return;
    }
    setError(null);
    setPdfFile(file);

    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      const base64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
      setPdfBase64(base64);
    };
    reader.readAsDataURL(file);
  };

  const handleExtract = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subjectName.trim()) {
      setError('Please enter the subject name.');
      return;
    }
    if (inputMode === 'pdf' && !pdfBase64) {
      setError('Please upload a syllabus PDF or switch to Paste Text.');
      return;
    }
    if (inputMode === 'text' && syllabusText.trim().length < 20) {
      setError('Please paste your syllabus text (at least 20 characters).');
      return;
    }

    setError(null);
    setCacheNotice(null);
    setExtracting(true);
    try {
      const result = await apiClient.extractSyllabus({
        subjectName: subjectName.trim(),
        syllabusText: inputMode === 'text' ? syllabusText.trim() : undefined,
        pdfBase64: inputMode === 'pdf' ? pdfBase64 || undefined : undefined,
        pdfMimeType: 'application/pdf',
      });
      const res = result.value;
      setCacheNotice(
        result.cacheWarning ||
          (result.cacheHit ? 'Loaded your saved syllabus extraction; no AI regeneration was needed.' : null)
      );

      setReviewed({
        subjectName: res.subjectName || subjectName.trim(),
        units: (res.units || []).map((u, idx) => ({
          id: generateSafeId(`unit${idx}`),
          title: u.title,
          topics: (u.topics || []).map((t) => ({
            id: generateSafeId('top'),
            title: t.title,
            description: t.description || '',
            subtopics: t.subtopics || [],
            learningObjectives: t.learningObjectives || [],
          })),
        })),
        prerequisiteConcepts: (res.prerequisiteConcepts || []).map((p) => ({
          id: generateSafeId('pre'),
          title: p.title,
          description: p.description || '',
          subtopics: p.subtopics || [],
          learningObjectives: p.learningObjectives || [],
          included: true,
        })),
      });
    } catch (err) {
      setError(formatFriendlyError(err, 'Unable to extract syllabus.'));
    } finally {
      setExtracting(false);
    }
  };

  // Editing handlers on the extracted syllabus before confirmation
  const updateUnitTitle = (unitId: string, title: string) => {
    if (!reviewed) return;
    setReviewed({
      ...reviewed,
      units: reviewed.units.map((u) => (u.id === unitId ? { ...u, title } : u)),
    });
  };

  const addUnit = () => {
    if (!reviewed) return;
    setReviewed({
      ...reviewed,
      units: [
        ...reviewed.units,
        {
          id: generateSafeId('unit'),
          title: `Unit ${reviewed.units.length + 1}: New Unit`,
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
    });
  };

  const removeUnit = (unitId: string) => {
    if (!reviewed || reviewed.units.length <= 1) return;
    setReviewed({
      ...reviewed,
      units: reviewed.units.filter((u) => u.id !== unitId),
    });
  };

  const updateTopic = (
    unitId: string,
    topicId: string,
    patch: Partial<{ title: string; description: string; subtopicsText: string }>
  ) => {
    if (!reviewed) return;
    setReviewed({
      ...reviewed,
      units: reviewed.units.map((u) => {
        if (u.id !== unitId) return u;
        return {
          ...u,
          topics: u.topics.map((t) => {
            if (t.id !== topicId) return t;
            return {
              ...t,
              ...(patch.title !== undefined ? { title: patch.title } : {}),
              ...(patch.description !== undefined ? { description: patch.description } : {}),
              ...(patch.subtopicsText !== undefined
                ? {
                    subtopics: patch.subtopicsText
                      .split(',')
                      .map((s) => s.trim())
                      .filter(Boolean),
                  }
                : {}),
            };
          }),
        };
      }),
    });
  };

  const addTopicToUnit = (unitId: string) => {
    if (!reviewed) return;
    setReviewed({
      ...reviewed,
      units: reviewed.units.map((u) =>
        u.id === unitId
          ? {
              ...u,
              topics: [
                ...u.topics,
                {
                  id: generateSafeId('top'),
                  title: 'New Syllabus Topic',
                  description: '',
                  subtopics: ['Key concept'],
                  learningObjectives: ['Master topic fundamentals'],
                },
              ],
            }
          : u
      ),
    });
  };

  const removeTopicFromUnit = (unitId: string, topicId: string) => {
    if (!reviewed) return;
    setReviewed({
      ...reviewed,
      units: reviewed.units.map((u) =>
        u.id === unitId
          ? { ...u, topics: u.topics.filter((t) => t.id !== topicId) }
          : u
      ),
    });
  };

  const togglePrerequisite = (preId: string) => {
    if (!reviewed) return;
    setReviewed({
      ...reviewed,
      prerequisiteConcepts: reviewed.prerequisiteConcepts.map((p) =>
        p.id === preId ? { ...p, included: !p.included } : p
      ),
    });
  };

  const handleConfirmAndCreate = async () => {
    if (!user || !reviewed) return;
    const validUnits = reviewed.units.filter((u) => u.title.trim() && u.topics.length > 0);
    if (validUnits.length === 0) {
      setError('Your syllabus must have at least one unit containing at least one topic.');
      return;
    }

    setError(null);
    setSaving(true);
    try {
      let storageUrl: string | undefined;
      if (pdfFile) {
        const uploaded = await uploadSyllabusFile(user.uid, pdfFile);
        if (uploaded) storageUrl = uploaded;
      }

      const includedPrereqs = reviewed.prerequisiteConcepts.filter((p) => p.included);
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
        }>;
      }> = [];

      if (includedPrereqs.length > 0) {
        stagesOrUnits.push({
          id: generateSafeId('prereq'),
          title: 'AI-Suggested Prerequisite Concepts (Bridge)',
          description: 'Foundational concepts recommended prior to starting syllabus units.',
          order: 0,
          topics: includedPrereqs.map((p) => ({
            id: p.id,
            title: p.title,
            description: p.description,
            subtopics: p.subtopics,
            isPrerequisiteBridge: true,
            learningObjectives: p.learningObjectives,
          })),
        });
      }

      validUnits.forEach((u) => {
        stagesOrUnits.push({
          id: u.id,
          title: u.title.trim(),
          description: 'Extracted syllabus unit',
          order: stagesOrUnits.length,
          topics: u.topics.map((t) => ({
            id: t.id,
            title: t.title.trim() || 'Untitled Topic',
            description: t.description,
            subtopics: t.subtopics.length > 0 ? t.subtopics : [t.title.trim()],
            isPrerequisiteBridge: false,
            learningObjectives:
              t.learningObjectives.length > 0 ? t.learningObjectives : [`Understand ${t.title.trim()}`],
          })),
        });
      });

      const roadmapId = await createRoadmapWithTopics({
        userId: user.uid,
        title: `${reviewed.subjectName} — Academic Syllabus`,
        mode: 'academic',
        subjectOrSkill: reviewed.subjectName,
        skillLevel: 'Academic',
        syllabusFileName: pdfFile?.name,
        syllabusStorageUrl: storageUrl,
        stagesOrUnits,
      });

      navigate(`/roadmaps/${roadmapId}`);
    } catch (err) {
      setError(formatFriendlyError(err, 'Unable to save academic roadmap.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <DashboardLayout breadcrumb="Create Roadmap / Academic Syllabus">
      <div className="max-w-4xl mx-auto space-y-6">
        <div>
          <Link
            to="/create-roadmap"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white mb-4"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Learning Modes</span>
          </Link>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100 mb-2">
            Academic Syllabus-Based Roadmap
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            Choose an existing university syllabus or upload a PDF/paste syllabus text to generate a custom academic roadmap.
          </p>
        </div>

        {error && (
          <div className="p-4 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-sm text-red-700 dark:text-red-300">
            {error}
          </div>
        )}
        {cacheNotice && (
          <div className={`p-3 rounded-lg border text-sm ${
            cacheNotice.startsWith('Loaded')
              ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
              : 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300'
          }`}>
            {cacheNotice}
          </div>
        )}

        <div
          role="group"
          aria-label="Choose an academic roadmap option"
          className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800"
        >
          <button
            type="button"
            aria-pressed={activeSection === 'existing'}
            onClick={() => setActiveSection('existing')}
            className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-lg transition-colors ${
              activeSection === 'existing'
                ? 'bg-white dark:bg-slate-950 text-emerald-700 dark:text-emerald-400 shadow-sm'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <BookOpen className="w-4 h-4" />
            <span>Existing Roadmaps</span>
          </button>
          <button
            type="button"
            aria-pressed={activeSection === 'generate'}
            onClick={() => setActiveSection('generate')}
            className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-lg transition-colors ${
              activeSection === 'generate'
                ? 'bg-white dark:bg-slate-950 text-blue-700 dark:text-blue-400 shadow-sm'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Sparkles className="w-4 h-4" />
            <span>Generate Roadmap</span>
          </button>
        </div>

        {/* Existing University Syllabus Roadmaps */}
        {activeSection === 'existing' && (
          <section className="p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400 mb-1 flex items-center gap-1.5">
                <Zap className="w-3.5 h-3.5" />
                <span>Ready to start</span>
              </p>
              <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                Existing Academic Roadmaps
                {!loadingTemplates && (
                  <span className="ml-2 text-sm font-medium text-slate-500">
                    ({academicTemplates.length})
                  </span>
                )}
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
                Start a pre-built syllabus now, or load it into the editor to customize it first.
              </p>
            </div>

            {loadingTemplates ? (
              <div className="py-5 text-center text-sm text-slate-500 dark:text-slate-400">
                Loading existing academic roadmaps...
              </div>
            ) : academicTemplates.length === 0 ? (
              <div className="py-5 text-center text-sm text-slate-500 dark:text-slate-400">
                No existing academic roadmaps are available right now.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {academicTemplates.map((tpl) => (
                  <div
                    key={tpl.id}
                    className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 flex flex-col justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400 mb-1">
                        <span>{tpl.category}</span>
                        <span className="inline-flex items-center gap-1 tabular-nums">
                          <BookOpen className="w-3 h-3" />
                          {tpl.topicsCount} topics
                        </span>
                      </div>
                      <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 mb-1">
                        {tpl.subjectOrSkill}
                      </h3>
                      <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2">
                        {tpl.description}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={Boolean(cloningId)}
                        onClick={() => void handleStartTemplate(tpl)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-md transition-colors disabled:opacity-60"
                      >
                        {cloningId === tpl.id ? <Loader2 className="w-3 h-3 animate-spin" /> : <Zap className="w-3 h-3" />}
                        <span>{cloningId === tpl.id ? 'Creating...' : 'Start Immediately'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleLoadIntoEditor(tpl)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-md transition-colors"
                      >
                        <SlidersHorizontal className="w-3 h-3" />
                        <span>Load into Editor</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {activeSection === 'generate' && (
        <section aria-labelledby="generate-syllabus-heading" className="space-y-4">
          <div>
            <p className="text-xs font-semibold text-blue-700 dark:text-blue-400 mb-1">Create something new</p>
            <h2 id="generate-syllabus-heading" className="text-lg font-bold text-slate-900 dark:text-slate-100">
              Generate from Your Syllabus
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
              Upload a PDF or paste syllabus text. Review and edit the extracted units and topics before creating your roadmap.
            </p>
          </div>

        {/* Step 1: Upload / Paste Syllabus */}
        <form
          onSubmit={handleExtract}
          className="p-5 sm:p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-5"
        >
          <div>
            <label htmlFor="subject-name" className="block text-sm font-medium text-slate-800 dark:text-slate-200 mb-2">
              Academic Subject Name
            </label>
            <input
              id="subject-name"
              type="text"
              required
              maxLength={160}
              value={subjectName}
              onChange={(e) => setSubjectName(e.target.value)}
              placeholder="e.g., Data Structures & Algorithms, Operating Systems, Microeconomics"
              className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-800 dark:text-slate-200 mb-2">
              Syllabus Input Method
            </label>
            <div className="inline-flex p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
              <button
                type="button"
                onClick={() => setInputMode('pdf')}
                className={`px-4 py-2 text-xs font-medium rounded-md transition-colors ${
                  inputMode === 'pdf'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                Upload PDF Document
              </button>
              <button
                type="button"
                onClick={() => setInputMode('text')}
                className={`px-4 py-2 text-xs font-medium rounded-md transition-colors ${
                  inputMode === 'text'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                Paste Syllabus Text
              </button>
            </div>
          </div>

          {inputMode === 'pdf' ? (
            <div>
              <label
                htmlFor="pdf-upload"
                className="flex flex-col items-center justify-center p-6 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 hover:border-blue-600 transition-colors cursor-pointer"
              >
                <FileUp className="w-8 h-8 text-blue-700 dark:text-blue-400 mb-2" />
                <span className="text-sm font-medium text-slate-800 dark:text-slate-200">
                  {pdfFile ? pdfFile.name : 'Choose a syllabus PDF file (max 10 MB)'}
                </span>
                <span className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Uploaded PDFs are stored in Firebase Storage and parsed directly by Gemini
                </span>
                <input
                  id="pdf-upload"
                  type="file"
                  accept="application/pdf"
                  onChange={(e) => void handleFileChange(e)}
                  className="sr-only"
                />
              </label>
            </div>
          ) : (
            <div>
              <label htmlFor="syllabus-text" className="block text-sm font-medium text-slate-800 dark:text-slate-200 mb-2">
                Paste Syllabus Content
              </label>
              <textarea
                id="syllabus-text"
                rows={7}
                value={syllabusText}
                onChange={(e) => setSyllabusText(e.target.value)}
                placeholder="Unit 1: Introduction to Operating Systems — Process management, threads, CPU scheduling..."
                className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={extracting}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors disabled:opacity-60"
            >
              {extracting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              <span>{extracting ? 'Extracting Syllabus Structure...' : 'Extract Syllabus for Review'}</span>
            </button>
          </div>
        </form>

        {/* Step 2: Mandatory Learner Review & Editing */}
        {reviewed && (
          <section className="p-5 sm:p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-6">
            <div className="border-b border-slate-200 dark:border-slate-800 pb-5">
              <p className="text-xs font-medium text-blue-700 dark:text-blue-400 mb-1">
                Step 2 · Review &amp; Confirm Extracted Syllabus
              </p>
              <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100 mb-2">
                {reviewed.subjectName}
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-300">
                Edit, add, or remove extracted units and topics below. Your roadmap will only be generated after you confirm this structure.
              </p>
            </div>

            {/* AI-Suggested Prerequisite Concepts (Explicitly Separated) */}
            {reviewed.prerequisiteConcepts.length > 0 && (
              <div className="space-y-3">
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                    AI-Suggested Prerequisite Concepts
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    These bridge topics are NOT part of your syllabus units. Uncheck any you already know.
                  </p>
                </div>
                <div className="space-y-2.5">
                  {reviewed.prerequisiteConcepts.map((pre) => (
                    <label
                      key={pre.id}
                      className="flex items-start gap-3 p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={pre.included}
                        onChange={() => togglePrerequisite(pre.id)}
                        className="mt-1 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
                      />
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {pre.title}
                        </p>
                        <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                          {pre.description}
                        </p>
                      </div>
                    </label>
                  ))}
                </div>
              </div>
            )}

            {/* Extracted Units -> Topics -> Subtopics */}
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  Extracted Syllabus Units ({reviewed.units.length})
                </h3>
                <button
                  type="button"
                  onClick={addUnit}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Unit</span>
                </button>
              </div>

              {reviewed.units.map((unit, uIdx) => (
                <div
                  key={unit.id}
                  className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 space-y-4"
                >
                  <div className="flex items-center gap-3">
                    <span className="text-xs font-mono font-semibold text-slate-500 shrink-0">
                      Unit {uIdx + 1}
                    </span>
                    <input
                      type="text"
                      value={unit.title}
                      onChange={(e) => updateUnitTitle(unit.id, e.target.value)}
                      className="flex-1 px-3 py-1.5 text-sm font-semibold rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                    />
                    {reviewed.units.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeUnit(unit.id)}
                        aria-label="Remove unit"
                        className="p-1.5 text-slate-400 hover:text-red-600 rounded-lg"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>

                  <div className="space-y-3">
                    {unit.topics.map((topic) => (
                      <div
                        key={topic.id}
                        className="p-4 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2.5"
                      >
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            value={topic.title}
                            onChange={(e) => updateTopic(unit.id, topic.id, { title: e.target.value })}
                            placeholder="Topic title"
                            className="flex-1 px-3 py-1.5 text-sm font-medium rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                          />
                          <button
                            type="button"
                            onClick={() => removeTopicFromUnit(unit.id, topic.id)}
                            aria-label="Remove topic"
                            className="p-1.5 text-slate-400 hover:text-red-600 rounded-lg"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                        <div>
                          <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">
                            Subtopics (comma-separated)
                          </label>
                          <input
                            type="text"
                            value={topic.subtopics.join(', ')}
                            onChange={(e) => updateTopic(unit.id, topic.id, { subtopicsText: e.target.value })}
                            className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                          />
                        </div>
                      </div>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => addTopicToUnit(unit.id)}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Topic to Unit</span>
                  </button>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-end gap-4 pt-4 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleConfirmAndCreate()}
                className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors disabled:opacity-60"
              >
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                <span>{saving ? 'Generating Academic Roadmap...' : 'Confirm Syllabus & Generate Roadmap'}</span>
              </button>
            </div>
          </section>
        )}
        </section>
        )}
      </div>
    </DashboardLayout>
  );
}
