import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  Circle,
  CircleDot,
  ClipboardCheck,
  Lock,
} from 'lucide-react';
import type { Subtopic, Topic } from '../types/models';

export interface LessonSectionNavigationItem {
  id: string;
  label: string;
}

interface LearningContextPanelProps {
  topic: Topic;
  subtopics: Subtopic[];
  activeSubtopicId: string | null;
  completedSubtopicsCount: number;
  assessmentUnlocked: boolean;
  navigationDisabled: boolean;
  sections: LessonSectionNavigationItem[];
  activeSectionId: string | null;
  onSelectSubtopic: (subtopic: Subtopic) => void;
  onNavigateToSection: (sectionId: string) => void;
}

export function LearningContextPanel({
  topic,
  subtopics,
  activeSubtopicId,
  completedSubtopicsCount,
  assessmentUnlocked,
  navigationDisabled,
  sections,
  activeSectionId,
  onSelectSubtopic,
  onNavigateToSection,
}: LearningContextPanelProps) {
  const [lessonDetailsOpen, setLessonDetailsOpen] = useState(false);
  const remainingSubtopics = Math.max(0, subtopics.length - completedSubtopicsCount);
  const progress = subtopics.length
    ? Math.round((completedSubtopicsCount / subtopics.length) * 100)
    : 0;
  const topicLocked = topic.status === 'locked';
  const assessmentDescription = topicLocked
    ? 'Pass the prerequisite topic assessments to unlock this assessment.'
    : !assessmentUnlocked
      ? `Complete ${remainingSubtopics} more ${remainingSubtopics === 1 ? 'lesson' : 'lessons'} to unlock this assessment.`
      : topic.status === 'completed'
        ? `Topic completed · Best score ${topic.bestScore}%.`
        : 'Assessment available.';

  return (
    <div className="learning-context-content">
      <header className="learning-context-summary">
        <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-indigo-700 dark:text-indigo-300">
          Current topic
        </p>
        <h2 className="mt-1 break-words text-sm font-semibold leading-5 text-zinc-950 dark:text-white">
          {topic.title}
        </h2>
        <div className="mt-3 flex items-center justify-between gap-2 text-[11px] text-zinc-600 dark:text-zinc-400">
          <span>Lesson progress</span>
          <span className="tabular-nums">
            {completedSubtopicsCount}/{subtopics.length}
          </span>
        </div>
        <div
          role="progressbar"
          aria-label="Completed lessons in this topic"
          aria-valuemin={0}
          aria-valuemax={subtopics.length}
          aria-valuenow={completedSubtopicsCount}
          aria-valuetext={`${completedSubtopicsCount} of ${subtopics.length} lessons complete`}
          className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800"
        >
          <div
            className="progress-fill h-full rounded-full bg-indigo-600 dark:bg-indigo-400"
            style={{ width: `${progress}%` }}
          />
        </div>
        <button
          type="button"
          aria-expanded={lessonDetailsOpen}
          aria-controls="learning-lesson-details"
          onClick={() => setLessonDetailsOpen((open) => !open)}
          className="mt-3 flex min-h-9 w-full items-center justify-between gap-2 rounded-lg text-left text-xs font-semibold text-zinc-800 hover:text-indigo-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-600 dark:text-zinc-200 dark:hover:text-indigo-300"
        >
          <span>{lessonDetailsOpen ? 'Hide lesson details' : 'View lesson details'}</span>
          <ChevronDown
            aria-hidden="true"
            className={`h-4 w-4 shrink-0 transition-transform ${lessonDetailsOpen ? 'rotate-180' : ''}`}
          />
        </button>
      </header>

      <div className="learning-context-scroll">
        <div
          id="learning-lesson-details"
          aria-hidden={!lessonDetailsOpen}
          inert={!lessonDetailsOpen}
          className={`learning-context-details ${
            lessonDetailsOpen ? 'learning-context-details-open' : ''
          }`}
        >
            <section aria-labelledby="lesson-details-title" className="learning-context-section">
              <h2 id="lesson-details-title" className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                Lessons
              </h2>
              <ol aria-label="Sequential lesson progress" className="mt-3 flex flex-wrap gap-1.5">
                {subtopics.map((subtopic, index) => {
                  const isCompleted = subtopic.status === 'completed';
                  const isCurrent = subtopic.id === activeSubtopicId;
                  const isLocked = topicLocked;
                  const label = isLocked
                    ? 'Locked'
                    : isCompleted
                      ? 'Completed'
                      : isCurrent
                        ? 'Current'
                        : 'Available';
                  return (
                    <li key={subtopic.id}>
                      <span
                        title={`Lesson ${index + 1}: ${subtopic.title} — ${label}`}
                        aria-label={`Lesson ${index + 1}: ${subtopic.title} — ${label}`}
                        className={`inline-flex h-5 min-w-5 items-center justify-center rounded px-1 text-[10px] font-semibold tabular-nums ${
                          isLocked
                            ? 'bg-zinc-100 text-zinc-400 dark:bg-zinc-800 dark:text-zinc-500'
                            : isCompleted
                              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                              : isCurrent
                                ? 'bg-indigo-600 text-white'
                                : 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300'
                        }`}
                      >
                        {index + 1}
                      </span>
                    </li>
                  );
                })}
              </ol>
              <ol className="mt-3 space-y-1">
                {subtopics.map((subtopic, index) => {
                  const isCurrent = subtopic.id === activeSubtopicId;
                  const isCompleted = subtopic.status === 'completed';
                  const isLocked = topicLocked;
                  const StateIcon = isLocked
                    ? Lock
                    : isCompleted
                      ? CheckCircle2
                      : isCurrent
                        ? CircleDot
                        : Circle;
                  const stateLabel = isLocked
                    ? 'Locked'
                    : isCompleted
                      ? 'Completed'
                      : isCurrent
                        ? 'Current lesson'
                        : 'Available';
                  return (
                    <li key={subtopic.id}>
                      <button
                        type="button"
                        disabled={isLocked || navigationDisabled}
                        aria-current={isCurrent ? 'step' : undefined}
                        aria-label={`${stateLabel}: lesson ${index + 1}, ${subtopic.title}`}
                        onClick={() => onSelectSubtopic(subtopic)}
                        className={`learning-subtopic-item flex min-h-10 w-full min-w-0 items-start gap-2 rounded-lg px-2 py-2 text-left text-xs leading-5 transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
                          isCurrent
                            ? 'bg-indigo-50 font-semibold text-indigo-800 dark:bg-indigo-950/50 dark:text-indigo-200'
                            : 'text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800'
                        }`}
                      >
                        <StateIcon
                          aria-hidden="true"
                          className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${
                            isLocked
                              ? 'text-zinc-400'
                              : isCompleted
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : isCurrent
                                  ? 'text-indigo-600 dark:text-indigo-400'
                                  : 'text-zinc-400 dark:text-zinc-500'
                          }`}
                        />
                        <span className="min-w-0 flex-1 break-words">
                          <span className="mr-1 tabular-nums text-zinc-400">{index + 1}.</span>
                          {subtopic.title}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ol>
            </section>
        </div>

        <section aria-labelledby="on-this-page-title" className="learning-context-section">
          <h2 id="on-this-page-title" className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
            On this page
          </h2>
          {sections.length > 0 ? (
            <nav aria-label="On this page" className="mt-2 space-y-0.5">
              {sections.map((section) => (
                <button
                  key={section.id}
                  type="button"
                  aria-current={activeSectionId === section.id ? 'location' : undefined}
                  onClick={() => onNavigateToSection(section.id)}
                  className={`learning-section-nav-item block min-h-8 w-full rounded-md px-2 py-1.5 text-left text-xs leading-4 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-600 ${
                    activeSectionId === section.id
                      ? 'bg-indigo-50 font-semibold text-indigo-800 dark:bg-indigo-950/50 dark:text-indigo-200'
                      : 'text-zinc-600 hover:bg-zinc-100 hover:text-zinc-950 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-white'
                  }`}
                >
                  {section.label}
                </button>
              ))}
            </nav>
          ) : (
            <p className="mt-2 text-xs text-zinc-500 dark:text-zinc-400">
              No article sections are available yet.
            </p>
          )}
        </section>
      </div>

      <footer className="learning-assessment-footer">
        <div className="flex items-start gap-2">
          {topicLocked || !assessmentUnlocked ? (
            <Lock className="mt-0.5 h-4 w-4 shrink-0 text-zinc-500" aria-hidden="true" />
          ) : (
            <ClipboardCheck
              className={`mt-0.5 h-4 w-4 shrink-0 ${
                topic.status === 'completed'
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-indigo-600 dark:text-indigo-400'
              }`}
              aria-hidden="true"
            />
          )}
          <div className="min-w-0">
            <h2 className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
              Topic assessment
            </h2>
            <p className="mt-1 text-[11px] leading-4 text-zinc-600 dark:text-zinc-400">
              {assessmentDescription}
            </p>
            <p className="mt-1 text-[11px] leading-4 text-zinc-600 dark:text-zinc-400">
              Passing threshold: {topic.passingScore}%.
            </p>
          </div>
        </div>
        {assessmentUnlocked && !topicLocked ? (
          <Link
            to={`/roadmaps/${topic.roadmapId}/topics/${topic.id}/assessment`}
            state={{ from: `/roadmaps/${topic.roadmapId}/topics/${topic.id}` }}
            className="spatial-magnetic mt-3 inline-flex min-h-9 w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 px-3 text-xs font-semibold text-white transition-colors hover:bg-indigo-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
          >
            {topic.status === 'completed' ? 'Open assessment history' : 'Take topic assessment'}
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        ) : (
          <span
            aria-disabled="true"
            className="mt-3 inline-flex min-h-9 w-full items-center justify-center gap-2 rounded-lg border border-zinc-200 px-3 text-xs font-medium text-zinc-500 dark:border-zinc-700 dark:text-zinc-400"
          >
            <Lock className="h-3.5 w-3.5" aria-hidden="true" />
            Assessment locked
          </span>
        )}
      </footer>
    </div>
  );
}
