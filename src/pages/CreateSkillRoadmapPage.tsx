import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, BookOpen, BookmarkPlus, CheckCircle2, Loader2, Search, Sparkles, Zap } from 'lucide-react';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { useAuth } from '../context/AuthContext';
import { apiClient, GeneratedSkillRoadmapResponse } from '../services/apiClient';
import {
  adminSaveRoadmapTemplate,
  cloneTemplateToUserRoadmap,
  createRoadmapWithTopics,
  getRoadmapTemplates,
} from '../services/firestoreService';
import { generateSafeId } from '../firebase/schemaConstants';
import type { RoadmapTemplate } from '../types/models';
import { formatFriendlyError } from '../utils/errorFormat';

const EXAMPLE_SKILLS = [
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

export function CreateSkillRoadmapPage() {
  const { user, isAdmin } = useAuth();
  const navigate = useNavigate();

  const [skill, setSkill] = useState('');
  const [activeSection, setActiveSection] = useState<'existing' | 'generate'>('existing');
  const [skillLevel, setSkillLevel] = useState<'Beginner' | 'Intermediate' | 'Advanced'>('Beginner');
  const [learningGoal, setLearningGoal] = useState('');
  const [preferredLanguage, setPreferredLanguage] = useState('English');

  const [templates, setTemplates] = useState<RoadmapTemplate[]>([]);
  const [templateSearch, setTemplateSearch] = useState('');
  const [loadingTemplates, setLoadingTemplates] = useState(true);
  const [cloningId, setCloningId] = useState<string | null>(null);
  const [savingTemplate, setSavingTemplate] = useState(false);
  const [templateSavedMsg, setTemplateSavedMsg] = useState<string | null>(null);

  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cacheNotice, setCacheNotice] = useState<string | null>(null);
  const [preview, setPreview] = useState<GeneratedSkillRoadmapResponse | null>(null);

  useEffect(() => {
    getRoadmapTemplates()
      .then((all) => setTemplates(all.filter((t) => t.mode === 'skill')))
      .catch((err) => setError(formatFriendlyError(err, 'Unable to load existing skill roadmaps.')))
      .finally(() => setLoadingTemplates(false));
  }, []);

  const matchingTemplates = useMemo(() => {
    const query = templateSearch.trim().toLowerCase();
    return templates
      .filter((template) => {
        if (!query) return true;
        const searchable = `${template.title} ${template.subjectOrSkill} ${template.category} ${template.description}`.toLowerCase();
        return searchable.includes(query);
      })
      .slice(0, 6);
  }, [templateSearch, templates]);

  const handleStartPrebuilt = async (tpl: RoadmapTemplate) => {
    if (!user || cloningId) return;
    setError(null);
    setCloningId(tpl.id);
    try {
      const roadmapId = await cloneTemplateToUserRoadmap(user.uid, tpl);
      navigate(`/roadmaps/${roadmapId}`);
    } catch (err) {
      setError(formatFriendlyError(err, 'Unable to start pre-stored roadmap.'));
      setCloningId(null);
    }
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!skill.trim()) return;
    setError(null);
    setCacheNotice(null);
    setTemplateSavedMsg(null);
    setGenerating(true);
    try {
      const result = await apiClient.generateSkillRoadmap({
        skill: skill.trim(),
        skillLevel,
        learningGoal: learningGoal.trim(),
        preferredLanguage: preferredLanguage.trim() || 'English',
      });
      setPreview(result.value);
      setCacheNotice(
        result.cacheWarning ||
          (result.cacheHit ? 'Loaded a saved roadmap; no AI regeneration was needed.' : null)
      );
    } catch (err) {
      setError(formatFriendlyError(err, 'Unable to generate roadmap.'));
    } finally {
      setGenerating(false);
    }
  };

  const handleConfirmAndSave = async () => {
    if (!user || !preview) return;
    setError(null);
    setSaving(true);
    try {
      const stagesOrUnits = preview.stages.map((stage, sIdx) => ({
        id: generateSafeId(`stg${sIdx}`),
        title: stage.title,
        description: stage.description,
        order: sIdx,
        topics: stage.topics.map((t) => ({
          id: generateSafeId('top'),
          title: t.title,
          description: t.description,
          subtopics: t.subtopics || [],
          prerequisiteTitles: t.prerequisiteTopicTitles || [],
          isPrerequisiteBridge: false,
          learningObjectives: t.learningObjectives || [],
          practicalTasks: t.practicalTasks || [],
          suggestedProjects: t.suggestedProjects || [],
        })),
      }));

      const roadmapId = await createRoadmapWithTopics({
        userId: user.uid,
        title: preview.title || `${skill.trim()} Roadmap`,
        mode: 'skill',
        subjectOrSkill: skill.trim(),
        skillLevel,
        learningGoal: learningGoal.trim(),
        preferredLanguage: preferredLanguage.trim() || 'English',
        stagesOrUnits,
      });

      navigate(`/roadmaps/${roadmapId}`);
    } catch (err) {
      setError(formatFriendlyError(err, 'Failed to save roadmap.'));
    } finally {
      setSaving(false);
    }
  };

  const handleSaveAsSharedTemplate = async () => {
    if (!isAdmin || !preview || savingTemplate) return;
    setError(null);
    setSavingTemplate(true);
    try {
      const stagesOrUnits = preview.stages.map((stage, sIdx) => ({
        id: generateSafeId(`stg${sIdx}`),
        title: stage.title,
        description: stage.description,
        order: sIdx,
        topics: stage.topics.map((t) => ({
          id: generateSafeId('top'),
          title: t.title,
          description: t.description,
          subtopics: t.subtopics || [],
          prerequisiteTitles: t.prerequisiteTopicTitles || [],
          isPrerequisiteBridge: false,
          learningObjectives: t.learningObjectives || [],
          practicalTasks: t.practicalTasks || [],
          suggestedProjects: t.suggestedProjects || [],
        })),
      }));
      const totalTopics = stagesOrUnits.reduce((sum, s) => sum + s.topics.length, 0);
      await adminSaveRoadmapTemplate({
        title: preview.title || `${skill.trim()} Roadmap`,
        mode: 'skill',
        subjectOrSkill: skill.trim(),
        skillLevel,
        category: 'Custom Admin Template',
        description:
          learningGoal.trim() || `Structured ${skillLevel} roadmap for ${skill.trim()}.`,
        learningGoal: learningGoal.trim(),
        preferredLanguage: preferredLanguage.trim() || 'English',
        topicsCount: Math.max(1, totalTopics),
        stagesOrUnits,
      });
      setTemplateSavedMsg('Saved to shared Pre-Stored Roadmap Library for all learners.');
      const updated = await getRoadmapTemplates();
      setTemplates(updated.filter((t) => t.mode === 'skill'));
    } catch (err) {
      setError(formatFriendlyError(err, 'Unable to save template to shared library.'));
    } finally {
      setSavingTemplate(false);
    }
  };

  return (
    <DashboardLayout breadcrumb="Create Roadmap / Skill-Based">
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
            Create Skill-Based Roadmap
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Choose a ready-made skill roadmap or generate a new one. These are separate options, so you can browse without changing your generation settings.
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
          aria-label="Choose a skill roadmap option"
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

        {activeSection === 'existing' && (
        <section
          aria-labelledby="existing-roadmaps-heading"
          className="p-5 sm:p-6 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-900/60 space-y-4"
        >
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5 mb-1">
                <Zap className="w-3.5 h-3.5" />
                <span>Ready to start</span>
              </p>
              <h2 id="existing-roadmaps-heading" className="text-lg font-bold text-slate-900 dark:text-slate-100">
                Existing Skill Roadmaps
                {!loadingTemplates && <span className="ml-2 text-sm font-medium text-slate-500">({templates.length})</span>}
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
                Start from a roadmap that already has stages, topics, and study resources.
              </p>
            </div>
            <Link
              to="/create-roadmap"
              className="text-sm font-semibold text-emerald-700 dark:text-emerald-400 hover:underline"
            >
              Browse full library
            </Link>
          </div>

          <div className="relative max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="existing-roadmap-search"
              type="search"
              value={templateSearch}
              onChange={(e) => setTemplateSearch(e.target.value)}
              placeholder="Search existing skill roadmaps..."
              aria-label="Search existing skill roadmaps"
              className="w-full pl-9 pr-3 py-2.5 text-sm rounded-lg border border-emerald-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
          </div>

          {loadingTemplates ? (
            <div className="py-5 text-center text-sm text-slate-500 dark:text-slate-400">
              Loading existing skill roadmaps...
            </div>
          ) : matchingTemplates.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {matchingTemplates.map((tpl) => (
                <article
                  key={tpl.id}
                  className="p-4 rounded-lg bg-white dark:bg-slate-900 border border-emerald-200/80 dark:border-slate-800 flex flex-col justify-between gap-3"
                >
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">{tpl.title}</h3>
                    <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 line-clamp-2">{tpl.description}</p>
                    <p className="mt-2 text-[11px] text-slate-500 dark:text-slate-400">
                      {tpl.stagesOrUnits.length} phases · {tpl.topicsCount} topics ·{' '}
                      {tpl.stagesOrUnits.reduce((total, stage) => total + stage.topics.reduce((count, topic) => count + topic.subtopics.length, 0), 0)}{' '}
                      lesson steps
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                      {tpl.skillLevel} · {tpl.category}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={Boolean(cloningId)}
                    onClick={() => void handleStartPrebuilt(tpl)}
                    className="self-start inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors disabled:opacity-60"
                  >
                    {cloningId === tpl.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <BookOpen className="w-3.5 h-3.5" />}
                    <span>{cloningId === tpl.id ? 'Starting...' : 'Start this roadmap'}</span>
                  </button>
                </article>
              ))}
            </div>
          ) : (
            <div className="p-5 rounded-lg bg-white/80 dark:bg-slate-900/70 border border-emerald-200/80 dark:border-slate-800 text-center text-sm text-slate-600 dark:text-slate-400">
              No existing skill roadmaps match “{templateSearch}”. Try another search or generate a new roadmap below.
            </div>
          )}
          {!loadingTemplates && templates.length > matchingTemplates.length && (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Showing {matchingTemplates.length} of {templates.length}. Use search or browse the full library.
            </p>
          )}
        </section>
        )}

        {activeSection === 'generate' && (
        <section aria-labelledby="generate-roadmap-heading" className="space-y-4">
          <div>
            <p className="text-xs font-semibold text-blue-700 dark:text-blue-400 mb-1">Create something new</p>
            <h2 id="generate-roadmap-heading" className="text-lg font-bold text-slate-900 dark:text-slate-100">
              Generate a New Skill Roadmap
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
              Choose a skill, your current level, and the outcome you want PathCraft to build toward.
            </p>
          </div>

        <form
          onSubmit={handleGenerate}
          className="p-5 sm:p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-5"
        >
          <div>
            <label htmlFor="skill-input" className="block text-sm font-medium text-slate-800 dark:text-slate-200 mb-2">
              Skill or Technology Goal
            </label>
            <input
              id="skill-input"
              type="text"
              required
              maxLength={160}
              value={skill}
              onChange={(e) => setSkill(e.target.value)}
              placeholder="e.g., Frontend Development, Python Development, System Design"
              className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
            <div className="mt-2.5 flex flex-wrap gap-2">
              {EXAMPLE_SKILLS.map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setSkill(item)}
                  className="px-2.5 py-1 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  {item}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            <div>
              <label className="block text-sm font-medium text-slate-800 dark:text-slate-200 mb-2">
                Current Skill Level
              </label>
              <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
                {(['Beginner', 'Intermediate', 'Advanced'] as const).map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setSkillLevel(lvl)}
                    className={`py-2 text-xs font-medium rounded-md transition-colors ${
                      skillLevel === lvl
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
                    }`}
                  >
                    {lvl}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label htmlFor="pref-lang" className="block text-sm font-medium text-slate-800 dark:text-slate-200 mb-2">
                Preferred Learning Language
              </label>
              <input
                id="pref-lang"
                type="text"
                maxLength={60}
                value={preferredLanguage}
                onChange={(e) => setPreferredLanguage(e.target.value)}
                placeholder="English"
                className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
          </div>

          <div>
            <label htmlFor="learning-goal" className="block text-sm font-medium text-slate-800 dark:text-slate-200 mb-2">
              Specific Learning Outcome (Optional)
            </label>
            <textarea
              id="learning-goal"
              rows={3}
              maxLength={400}
              value={learningGoal}
              onChange={(e) => setLearningGoal(e.target.value)}
              placeholder="e.g., Build production React web apps with clean architecture and testing"
              className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={generating || !skill.trim()}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors disabled:opacity-60"
            >
              {generating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              <span>{generating ? 'Generating Custom Roadmap...' : 'Generate Custom Skill Roadmap'}</span>
            </button>
          </div>
        </form>

        {/* Preview Generated Roadmap before Saving */}
        {preview && (
          <section className="p-5 sm:p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
              <div>
                <p className="text-xs font-medium text-blue-700 dark:text-blue-400 mb-1">Generated Preview</p>
                <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">{preview.title}</h2>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                {isAdmin && (
                  <button
                    type="button"
                    disabled={savingTemplate}
                    onClick={() => void handleSaveAsSharedTemplate()}
                    className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors disabled:opacity-60 whitespace-nowrap"
                  >
                    {savingTemplate ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <BookmarkPlus className="w-3.5 h-3.5" />}
                    <span>{savingTemplate ? 'Saving Template...' : 'Save to Shared Library'}</span>
                  </button>
                )}
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleConfirmAndSave()}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors disabled:opacity-60 whitespace-nowrap"
                >
                  {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                  <span>{saving ? 'Saving to Workspace...' : 'Save & Start Learning'}</span>
                </button>
              </div>
            </div>

            {templateSavedMsg && (
              <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-700 dark:text-emerald-300">
                {templateSavedMsg}
              </div>
            )}

            <div className="space-y-6">
              {preview.stages.map((stage, idx) => (
                <div key={idx} className="space-y-3">
                  <div>
                    <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                      Stage {idx + 1}: {stage.title}
                    </h3>
                    <p className="text-sm text-slate-600 dark:text-slate-300">{stage.description}</p>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {stage.topics.map((topic, tIdx) => (
                      <div
                        key={tIdx}
                        className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950"
                      >
                        <p className="font-semibold text-sm text-slate-900 dark:text-slate-100 mb-1">
                          {topic.title}
                        </p>
                        <p className="text-xs text-slate-600 dark:text-slate-400 mb-2">
                          {topic.description}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          Subtopics: {topic.subtopics.join(', ')}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
        </section>
        )}
      </div>
    </DashboardLayout>
  );
}
