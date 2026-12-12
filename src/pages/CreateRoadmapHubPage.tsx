import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  ChevronDown,
  ChevronUp,
  Clock,
  Compass,
  FileText,
  Layers,
  Loader2,
  Search,
  Zap,
} from 'lucide-react';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { PageContainer, PageHeader } from '../components/PagePrimitives';
import { useAuth } from '../context/AuthContext';
import { cloneTemplateToUserRoadmap, getRoadmapTemplates } from '../services/firestoreService';
import type { RoadmapTemplate } from '../types/models';
import { formatFriendlyError } from '../utils/errorFormat';

export function CreateRoadmapHubPage() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [templates, setTemplates] = useState<RoadmapTemplate[]>([]);
  const [loadingTemplates, setLoadingTemplates] = useState(true);
  const [modeFilter, setModeFilter] = useState<'all' | 'skill' | 'academic'>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [cloningId, setCloningId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getRoadmapTemplates()
      .then(setTemplates)
      .catch((err) => setError(formatFriendlyError(err, 'Unable to load pre-stored roadmaps.')))
      .finally(() => setLoadingTemplates(false));
  }, []);

  const categories = useMemo(() => {
    const set = new Set<string>();
    templates.forEach((t) => {
      if (modeFilter === 'all' || t.mode === modeFilter) {
        if (t.category) set.add(t.category);
      }
    });
    return Array.from(set).sort();
  }, [templates, modeFilter]);

  const filteredTemplates = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return templates.filter((tpl) => {
      if (modeFilter !== 'all' && tpl.mode !== modeFilter) return false;
      if (categoryFilter !== 'all' && tpl.category !== categoryFilter) return false;
      if (!q) return true;
      const hay = `${tpl.title} ${tpl.subjectOrSkill} ${tpl.category} ${tpl.description}`.toLowerCase();
      return hay.includes(q);
    });
  }, [templates, modeFilter, categoryFilter, searchQuery]);

  const handleStartTemplate = async (template: RoadmapTemplate) => {
    if (!user || cloningId) return;
    setError(null);
    setCloningId(template.id);
    try {
      const roadmapId = await cloneTemplateToUserRoadmap(user.uid, template);
      navigate(`/roadmaps/${roadmapId}`, { state: { from: '/create-roadmap' } });
    } catch (err) {
      setError(formatFriendlyError(err, 'Unable to start pre-stored roadmap.'));
      setCloningId(null);
    }
  };

  return (
    <DashboardLayout breadcrumb="Create Roadmap">
      <PageContainer className="max-w-5xl space-y-6">
        <PageHeader
          title="Start a new learning roadmap"
          description="Pick a ready-made roadmap below to begin immediately, or build a custom one from your skill goal or course syllabus."
        />

        {/* Custom AI Roadmap Creation Modes */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <Link
            to="/create-roadmap/skill"
            state={{ from: '/create-roadmap' }}
            className="group p-5 sm:p-6 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 hover:border-zinc-400 dark:hover:border-zinc-600 transition-all hover:-translate-y-0.5 hover:shadow-xl hover:shadow-zinc-900/5 flex flex-col justify-between"
          >
            <div>
              <span className="w-10 h-10 rounded-xl bg-blue-600 text-white inline-flex items-center justify-center mb-4">
                <Compass className="w-5 h-5" />
              </span>
              <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-1">Custom Skill Track</p>
              <h2 className="text-xl font-bold text-zinc-950 dark:text-white mb-2.5">
                Skill-Based Roadmap
              </h2>
              <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed mb-6">
                Enter any target skill (like Frontend Development, Python, Java, or Android) and your current level to generate an ordered path.
              </p>
            </div>
            <span className="inline-flex items-center gap-2 text-sm font-semibold text-zinc-950 dark:text-white group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
              <span>Create Skill Roadmap</span>
              <ArrowRight className="w-4 h-4" />
            </span>
          </Link>

          <Link
            to="/create-roadmap/syllabus"
            state={{ from: '/create-roadmap' }}
            className="group p-5 sm:p-6 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 hover:border-zinc-400 dark:hover:border-zinc-600 transition-all hover:-translate-y-0.5 hover:shadow-xl hover:shadow-zinc-900/5 flex flex-col justify-between"
          >
            <div>
              <span className="w-10 h-10 rounded-full bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 inline-flex items-center justify-center mb-4">
                <FileText className="w-5 h-5" />
              </span>
              <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-1">Course &amp; Exam Prep</p>
              <h2 className="text-xl font-bold text-zinc-950 dark:text-white mb-2.5">
                Academic Syllabus Roadmap
              </h2>
              <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed mb-6">
                Upload a syllabus PDF or paste syllabus text. Review and adjust the Unit, Topic, and Subtopic list before saving.
              </p>
            </div>
            <span className="inline-flex items-center gap-2 text-sm font-semibold text-zinc-950 dark:text-white group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
              <span>Analyze Syllabus</span>
              <ArrowRight className="w-4 h-4" />
            </span>
          </Link>
        </div>

        {/* Pre-Stored Ready-Made Roadmaps Library */}
        <section className="space-y-5 pt-6 border-t border-zinc-200/80 dark:border-zinc-800/80">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <p className="text-xs font-medium text-emerald-600 dark:text-emerald-400 mb-1 flex items-center gap-1.5">
                <Zap className="w-3.5 h-3.5" />
                <span>Instant Start</span>
              </p>
              <h2 className="text-xl font-bold text-zinc-950 dark:text-white">
                Ready-Made Roadmap Library ({templates.length})
              </h2>
              <p className="text-sm text-zinc-600 dark:text-zinc-400 mt-1">
                Start right away with pre-built stages, subtopics, study materials, and quizzes.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="relative">
                <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search skill or subject..."
                  className="pl-9 pr-3 py-2 text-sm rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15"
                />
              </div>
              <select
                aria-label="Filter by category"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="px-3 py-2 text-xs font-medium rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-800 dark:text-zinc-200 focus:outline-none focus:border-blue-600"
              >
                <option value="all">All Categories</option>
                {categories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
              <div className="inline-flex p-1 bg-zinc-100 dark:bg-zinc-800 rounded-xl">
                {(
                  [
                    { key: 'all', label: 'All' },
                    { key: 'skill', label: 'Skill' },
                    { key: 'academic', label: 'Academic' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => {
                      setModeFilter(tab.key);
                      setCategoryFilter('all');
                    }}
                    className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
                      modeFilter === tab.key
                        ? 'bg-white dark:bg-zinc-950 text-zinc-950 dark:text-white shadow-xs'
                        : 'text-zinc-600 dark:text-zinc-400'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {error && (
            <div className="p-4 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-sm text-red-700 dark:text-red-300">
              {error}
            </div>
          )}

          {loadingTemplates ? (
            <div className="py-6 text-center text-sm text-zinc-500">Loading ready-made roadmaps...</div>
          ) : filteredTemplates.length === 0 ? (
            <div className="p-6 rounded-2xl bg-white dark:bg-zinc-900/70 border border-zinc-200/80 dark:border-zinc-800 text-center text-sm text-zinc-600 dark:text-zinc-400">
              No ready-made roadmaps match "{searchQuery}". Try creating a custom roadmap above.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredTemplates.map((tpl) => {
                const isExpanded = expandedId === tpl.id;
                const isCloning = cloningId === tpl.id;
                return (
                  <div
                    key={tpl.id}
                    className="p-6 rounded-2xl bg-white dark:bg-zinc-900/70 border border-zinc-200/80 dark:border-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-700 transition-colors flex flex-col justify-between gap-4"
                  >
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                        <span className="text-xs font-medium text-blue-600 dark:text-blue-400">
                          {tpl.mode === 'academic' ? 'Academic' : 'Skill'} · {tpl.category}
                        </span>
                        <span className="text-xs text-zinc-500 dark:text-zinc-400">
                          {tpl.skillLevel}
                        </span>
                      </div>

                      <h3 className="text-base font-bold text-zinc-950 dark:text-white mb-1.5">
                        {tpl.title}
                      </h3>
                      <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed mb-3">
                        {tpl.description}
                      </p>

                      <div className="flex flex-wrap items-center gap-4 text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                        <span className="inline-flex items-center gap-1">
                          <Layers className="w-3.5 h-3.5" />
                          {tpl.stagesOrUnits.length} {tpl.mode === 'academic' ? 'units' : 'stages'}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <BookOpen className="w-3.5 h-3.5" />
                          {tpl.topicsCount} topics
                        </span>
                        {tpl.estimatedHours && (
                          <span className="inline-flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5" />
                            ~{tpl.estimatedHours} hrs
                          </span>
                        )}
                      </div>

                      {isExpanded && (
                        <div className="mt-4 pt-3 border-t border-zinc-200/80 dark:border-zinc-800 space-y-2.5">
                          {tpl.stagesOrUnits.map((stg, idx) => (
                            <div key={stg.id || idx} className="text-xs">
                              <p className="font-semibold text-zinc-800 dark:text-zinc-200">
                                {stg.title}
                              </p>
                              <p className="text-zinc-500 dark:text-zinc-400 mt-0.5">
                                {stg.topics.map((t) => t.title).join(' · ')}
                              </p>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="flex items-center justify-between gap-3 pt-3 border-t border-zinc-100 dark:border-zinc-800">
                      <button
                        type="button"
                        onClick={() => setExpandedId(isExpanded ? null : tpl.id)}
                        className="inline-flex items-center gap-1 text-xs font-medium text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white cursor-pointer"
                      >
                        {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                        <span>{isExpanded ? 'Hide Outline' : 'Preview Outline'}</span>
                      </button>

                      <button
                        type="button"
                        disabled={Boolean(cloningId)}
                        onClick={() => void handleStartTemplate(tpl)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-zinc-900 hover:bg-zinc-800 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200 rounded-xl transition-colors disabled:opacity-60 cursor-pointer"
                      >
                        {isCloning ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Zap className="w-3.5 h-3.5" />}
                        <span>{isCloning ? 'Creating...' : 'Start Now'}</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </PageContainer>
    </DashboardLayout>
  );
}
