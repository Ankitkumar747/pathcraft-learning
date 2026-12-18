import React from 'react';
import {
  BookOpen,
  CheckCircle2,
  Code2,
  Dumbbell,
  Lightbulb,
  MapPin,
} from 'lucide-react';
import type { Topic, TopicContent } from '../types/models';
import { LessonCodeBlock } from './LessonCodeBlock';

const hasText = (value: string | null | undefined): value is string =>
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

interface LessonFrameworkContentProps {
  content: TopicContent;
  topic: Pick<Topic, 'practicalTasks' | 'suggestedProjects'>;
  lessonId: string;
  openHints: Record<number, boolean>;
  openSolutions: Record<number, boolean>;
  onToggleHint: (index: number) => void;
  onToggleSolution: (index: number) => void;
}

export function LessonFrameworkContent({
  content,
  topic,
  lessonId,
  openHints,
  openSolutions,
  onToggleHint,
  onToggleSolution,
}: LessonFrameworkContentProps) {
  const overview = content.overview;
  const whyLearn = content.whyLearn;
  const applications = content.realLifeApplications;
  const examples = content.practicalExamples?.examples ?? [];
  const exercises = content.practiceExercises ?? [];
  const useCases = applications?.useCases?.filter(hasText) ?? [];
  const futureTopics = whyLearn?.dependentFutureTopics?.filter(hasText) ?? [];
  const practicalTasks = topic.practicalTasks?.filter(hasText) ?? [];
  const suggestedProjects = topic.suggestedProjects?.filter(hasText) ?? [];
  const revisionPoints = content.studyMaterials?.revisionPoints?.filter(hasText) ?? [];

  const whyItems = [
    { heading: 'The problem it solves', content: whyLearn?.problemItSolves },
    { heading: 'Why it was needed', content: whyLearn?.whyItWasNeeded },
    { heading: 'If it were missing', content: whyLearn?.whatIfMissing },
    { heading: 'Why it matters', content: whyLearn?.importance },
    { heading: 'Knowledge you gain', content: whyLearn?.knowledgeProvided },
    { heading: 'How it supports your goal', content: whyLearn?.goalContribution },
  ].filter(
    (item): item is { heading: string; content: string } => hasText(item.content),
  );

  const hasWhatContent = Boolean(
    hasText(overview?.curiosityHook) ||
      hasText(overview?.introduction) ||
      hasText(overview?.detailedExplanation) ||
      overview?.importantConcepts?.some(hasText),
  );
  const hasWhereContent = Boolean(
    useCases.length ||
      hasText(applications?.industryApplications) ||
      hasText(applications?.projectExamples) ||
      futureTopics.length,
  );
  const hasPracticeContent = Boolean(
    exercises.length || practicalTasks.length || suggestedProjects.length,
  );
  const hasTakeaways = Boolean(
    hasText(content.studyMaterials?.topicNotes) || revisionPoints.length,
  );

  return (
    <article className="lesson-reading lesson-article">
      {hasWhatContent && (
        <LessonPrimarySection
          id={`lesson-${lessonId}-what`}
          number="01"
          label="WHAT"
          title="Understanding the Concept"
          icon={<BookOpen className="h-4 w-4" aria-hidden="true" />}
        >
          {hasText(overview?.curiosityHook) && (
            <blockquote className="lesson-question-callout">
              <p>{overview.curiosityHook}</p>
            </blockquote>
          )}
          {hasText(overview?.introduction) && (
            <p className="whitespace-pre-line">{overview.introduction}</p>
          )}
          {hasText(overview?.detailedExplanation) && (
            <div className="lesson-content-block">
              <h3 className="lesson-subsection-heading">Detailed explanation</h3>
              <p className="whitespace-pre-line">{overview.detailedExplanation}</p>
            </div>
          )}
          {overview.importantConcepts?.some(hasText) && (
            <div className="lesson-content-block">
              <h3 className="lesson-subsection-heading">Fundamental concepts</h3>
              <ul className="lesson-concept-list">
                {overview.importantConcepts.filter(hasText).map((concept, index) => (
                  <li key={index}>{concept}</li>
                ))}
              </ul>
            </div>
          )}
        </LessonPrimarySection>
      )}

      {whyItems.length > 0 && (
        <LessonPrimarySection
          id={`lesson-${lessonId}-why`}
          number="02"
          label="WHY"
          title="Why It Matters"
          icon={<Lightbulb className="h-4 w-4" aria-hidden="true" />}
        >
          <div className="lesson-why-list">
            {whyItems.map((item) => (
              <div key={item.heading} className="lesson-why-item">
                <div>
                  <h3>{item.heading}</h3>
                  <p className="whitespace-pre-line">{item.content}</p>
                </div>
              </div>
            ))}
          </div>
        </LessonPrimarySection>
      )}

      {examples.length > 0 && (
        <LessonPrimarySection
          id={`lesson-${lessonId}-how`}
          number="03"
          label="HOW"
          title="Working and Implementation"
          icon={<Code2 className="h-4 w-4" aria-hidden="true" />}
        >
          <div className="lesson-how-group">
            <h3 className="lesson-subsection-heading">
              {content.practicalExamples.isProgramming
                ? 'Practical and code examples'
                : 'Practical examples'}
            </h3>
            {examples.map((example, index) => (
              <div key={`${example.title}-${index}`} className="lesson-example">
                {hasText(example.title) && <h4>{example.title}</h4>}
                {hasText(example.explanation) && (
                  <p className="whitespace-pre-line">{example.explanation}</p>
                )}
                {hasText(example.scenarioContext) && (
                  <p className="lesson-scenario whitespace-pre-line">{example.scenarioContext}</p>
                )}
                {hasText(example.codeSnippet) && (
                  <LessonCodeBlock code={example.codeSnippet} title={example.title} />
                )}
                {hasText(example.expectedOutput) && (
                  <div className="lesson-expected-output">
                    <span>Expected output</span>
                    <pre>{example.expectedOutput}</pre>
                  </div>
                )}
              </div>
            ))}
          </div>
        </LessonPrimarySection>
      )}

      {hasWhereContent && (
        <LessonPrimarySection
          id={`lesson-${lessonId}-where`}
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
          {hasText(applications?.industryApplications) && (
            <div className="lesson-content-block">
              <h3 className="lesson-subsection-heading">Industry applications</h3>
              <p className="whitespace-pre-line">{applications.industryApplications}</p>
            </div>
          )}
          {hasText(applications?.projectExamples) && (
            <div className="lesson-content-block">
              <h3 className="lesson-subsection-heading">Real-world projects</h3>
              <p className="whitespace-pre-line">{applications.projectExamples}</p>
            </div>
          )}
          {futureTopics.length > 0 && (
            <div className="lesson-content-block">
              <h3 className="lesson-subsection-heading">Topics this prepares you for</h3>
              <ul className="lesson-use-cases">
                {futureTopics.map((topicName, index) => <li key={index}>{topicName}</li>)}
              </ul>
            </div>
          )}
        </LessonPrimarySection>
      )}

      {hasPracticeContent && (
        <LessonPrimarySection
          id={`lesson-${lessonId}-practice`}
          number="05"
          label="PRACTICE"
          title="Apply Your Knowledge"
          icon={<Dumbbell className="h-4 w-4" aria-hidden="true" />}
        >
          {exercises.length > 0 && (
            <div className="lesson-practice-list">
              {exercises.map((exercise, index) => (
                <article key={index} className="lesson-practice-item">
                  {hasText(exercise.title) && <h3>{exercise.title}</h3>}
                  {hasText(exercise.prompt) && (
                    <p className="font-medium text-zinc-800 dark:text-zinc-100 whitespace-pre-line">
                      {exercise.prompt}
                    </p>
                  )}
                  {(hasText(exercise.hint) || hasText(exercise.sampleSolution)) && (
                    <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2">
                      {hasText(exercise.hint) && (
                        <button
                          type="button"
                          aria-expanded={Boolean(openHints[index])}
                          onClick={() => onToggleHint(index)}
                          className="inline-flex min-h-8 items-center gap-1 text-xs font-medium text-indigo-700 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-600 dark:text-indigo-300"
                        >
                          {openHints[index] ? 'Hide hint' : 'Show hint'}
                        </button>
                      )}
                      {hasText(exercise.sampleSolution) && (
                        <button
                          type="button"
                          aria-expanded={Boolean(openSolutions[index])}
                          onClick={() => onToggleSolution(index)}
                          className="inline-flex min-h-8 items-center gap-1 text-xs font-medium text-zinc-700 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-600 dark:text-zinc-300"
                        >
                          <BookOpen aria-hidden="true" className="h-3.5 w-3.5" />
                          {openSolutions[index] ? 'Hide answer' : 'Show answer'}
                        </button>
                      )}
                    </div>
                  )}
                  {openHints[index] && hasText(exercise.hint) && (
                    <p className="mt-3 whitespace-pre-line text-sm">
                      <strong>Hint:</strong> {exercise.hint}
                    </p>
                  )}
                  {openSolutions[index] && hasText(exercise.sampleSolution) && (
                    <p className="mt-3 whitespace-pre-line text-sm">
                      <strong>Answer:</strong> {exercise.sampleSolution}
                    </p>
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
          id={`lesson-${lessonId}-takeaways`}
          data-lesson-nav="Key takeaways"
          className="lesson-section lesson-takeaways"
          aria-labelledby={`lesson-${lessonId}-takeaways-heading`}
        >
          <header className="lesson-additional-heading-row">
            <span className="lesson-additional-icon">
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            </span>
            <h2 id={`lesson-${lessonId}-takeaways-heading`} className="lesson-section-heading">
              Key Takeaways
            </h2>
          </header>
          <div className="lesson-additional-content">
            {hasText(content.studyMaterials?.topicNotes) && (
              <p className="lesson-revision-note whitespace-pre-line">
                {content.studyMaterials.topicNotes}
              </p>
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
  );
}
