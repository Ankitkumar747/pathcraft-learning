import type { TopicContent } from '../types/models';

export interface TopicContentContext {
  roadmapTitle?: string;
  roadmapMode?: string;
  subjectOrSkill: string;
  skillLevel?: string;
  learningGoal?: string;
  preferredLanguage?: string;
  topicTitle: string;
  subtopicTitle?: string;
  subtopics?: string[];
  parentLearningObjectives?: string[];
}

export type TopicLessonDomain =
  | 'programming'
  | 'mathematics'
  | 'networks'
  | 'dbms'
  | 'operating-systems'
  | 'data-structures'
  | 'ui-ux'
  | 'system-design'
  | 'theory';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function normalizeText(value: string): string {
  return value.trim().toLocaleLowerCase().replace(/\s+/g, ' ');
}

function getContextText(context: TopicContentContext): string {
  return [
    context.roadmapTitle,
    context.subjectOrSkill,
    context.topicTitle,
    context.subtopicTitle,
  ]
    .filter(Boolean)
    .join(' ')
    .toLocaleLowerCase();
}

function getExplicitCodeLanguage(context: TopicContentContext): string | null {
  const text = getContextText(context);
  if (/\btypescript\b|\bts\b/.test(text)) return 'TypeScript';
  if (/\bjavascript\b|\bjs\b/.test(text)) return 'JavaScript';
  if (/\bkotlin\b/.test(text)) return 'Kotlin';
  if (/(?:^|\W)c\+\+(?:\W|$)|\bcpp\b/.test(text)) return 'C++';
  if (/(?:^|\W)c#(?:\W|$)|\bcsharp\b/.test(text)) return 'C#';
  if (/\bpython\b|\bfastapi\b|\bpytorch\b/.test(text)) return 'Python';
  if (/\bjava\b|\bspring(?: boot)?\b/.test(text)) return 'Java';
  if (/\bsql\b/.test(text)) return 'SQL';
  if (/\bhtml\b/.test(text)) return 'HTML';
  if (/\bcss\b/.test(text)) return 'CSS';
  if (/\bgolang\b/.test(text)) return 'Go';
  if (/\brust\b/.test(text)) return 'Rust';
  if (/\bc programming\b|\bc language\b/.test(text) || /^c$/i.test(context.subjectOrSkill.trim())) {
    return 'C';
  }
  return null;
}

export function getTopicLessonDomain(context: TopicContentContext): TopicLessonDomain {
  const text = getContextText(context);
  if (
    /\b(math(?:ematics)?|algebra|calculus|statistics|probability|geometry|trigonometry|linear algebra|matrix|numerical methods)\b/.test(
      text,
    )
  ) {
    return 'mathematics';
  }
  if (/\b(database|dbms|sql|normalization|er model|relational model)\b/.test(text)) return 'dbms';
  if (
    /\b(computer networks?|network protocols?|tcp|udp|osi model|subnets?|routing protocols?)\b/.test(
      text,
    )
  ) {
    return 'networks';
  }
  if (
    /\b(operating systems?|process scheduling|deadlock|virtual memory|paging|file systems?)\b/.test(
      text,
    )
  ) {
    return 'operating-systems';
  }
  if (
    /\b(data structures?|algorithms?|binary search|linked lists?|tree traversal|graph traversal|sorting)\b/.test(
      text,
    )
  ) {
    return 'data-structures';
  }
  if (/\b(ui\/?ux|user experience|usability|visual hierarchy|interaction design)\b/.test(text)) {
    return 'ui-ux';
  }
  if (/\b(system design|distributed systems|scalability|architecture trade.?offs)\b/.test(text)) {
    return 'system-design';
  }
  if (getExplicitCodeLanguage(context)) return 'programming';
  if (/\b(programming|coding|software development|web development|android development)\b/.test(text)) {
    return 'programming';
  }
  return 'theory';
}

export function isEnglishLanguage(language: string | undefined): boolean {
  const normalized = (language || 'English').trim().toLocaleLowerCase();
  return /^(?:english|en)(?:\b|[-_])/.test(normalized);
}

export function requiresRunnableCode(context: TopicContentContext): boolean {
  const domain = getTopicLessonDomain(context);
  return ['programming', 'data-structures'].includes(domain) &&
    getExplicitCodeLanguage(context) !== null;
}

export function getExpectedCodeLanguage(context: TopicContentContext): string | null {
  const explicitLanguage = getExplicitCodeLanguage(context);
  if (explicitLanguage) return explicitLanguage;
  if (getTopicLessonDomain(context) === 'dbms') return 'SQL';
  return null;
}

function isMeaningfulText(value: unknown, minLength: number): value is string {
  if (typeof value !== 'string' || value.trim().length < minLength) return false;
  return !containsPlaceholder(value);
}

function containsPlaceholder(value: string): boolean {
  const normalized = value.toLocaleLowerCase().replace(/\s+/g, ' ');
  return [
    /it helps solve a problem in (this|the) topic/,
    /people use it to do tasks/,
    /without it[, ]+this task may be harder/,
    /learn one rule at a time/,
    /you can use this concept and check if it works/,
    /used daily when building real websites, apps, and tools/,
    /a small example that shows how .+ works/,
    /try one small example\. check each step/,
  ].some((pattern) => pattern.test(normalized));
}

export const MIN_CONCEPT_LENGTH = 2;

export interface QualityFailureDetails {
  reason: string;
  minimumLength?: number;
  actualLength?: number;
  minimumCount?: number;
  maximumCount?: number;
  actualCount?: number;
  itemIndex?: number;
}

function getListFailure(
  value: unknown,
  minItems: number,
  maxItems: number,
  minLength: number,
  conceptLabels = false,
): QualityFailureDetails | null {
  if (!Array.isArray(value)) return { reason: 'not_array' };
  if (value.length < minItems) {
    return { reason: 'too_few_items', minimumCount: minItems, actualCount: value.length };
  }
  if (value.length > maxItems) {
    return { reason: 'too_many_items', maximumCount: maxItems, actualCount: value.length };
  }
  const seen = new Set<string>();
  for (const [itemIndex, item] of value.entries()) {
    if (typeof item !== 'string') return { reason: 'invalid_item_type', itemIndex };
    const actualLength = item.trim().length;
    if (actualLength < minLength) {
      return { reason: 'item_too_short', minimumLength: minLength, actualLength, itemIndex };
    }
    const normalized = normalizeText(item);
    if (containsPlaceholder(item) || (conceptLabels &&
        /^(?:(?:concept|topic|item|example|placeholder)(?:\s*#?\d+)?|n\/a|tbd|todo)$/i.test(normalized))) {
      return { reason: 'placeholder', itemIndex };
    }
    if (conceptLabels && !/\p{L}/u.test(item)) return { reason: 'invalid_label', itemIndex };
    if (seen.has(normalized)) return { reason: 'duplicate_item', itemIndex };
    seen.add(normalized);
  }
  return null;
}

function isTextList(value: unknown, min: number, max: number, length: number): value is string[] {
  return !getListFailure(value, min, max, length);
}

function normalizeLanguage(language: string): string {
  const value = language.trim().toLocaleLowerCase().replace(/[\s_-]+/g, '');
  const aliases: Record<string, string> = {
    'c++': 'cpp',
    cpp: 'cpp',
    'c#': 'csharp',
    csharp: 'csharp',
    js: 'javascript',
    ts: 'typescript',
  };
  return aliases[value] || value;
}

function hasExpectedCodeSyntax(code: string, language: string): boolean {
  const languageKey = normalizeLanguage(language);
  const dialectMarkers: Array<[string, RegExp]> = [
    ['javascript', /\bconsole\.log\s*\(|\bfunction\s+\w+\s*\([^)]*\)\s*\{/],
    ['typescript', /\b(?:let|var|const)\s+[A-Za-z_$][\w$]*\s*:\s*[A-Za-z_$]/],
    ['python', /(?:^|\n)\s*def\s+[A-Za-z_]\w*\s*\(/],
    ['kotlin', /\bfun\s+[A-Za-z_]\w*|\bval\s+[A-Za-z_]\w*\s*=|(?<![\w.])println\s*\(/],
    ['java', /\bSystem\.out\.print/],
    ['cpp', /\bstd::|\bcout\s*<<|#include\s*<iostream>/],
    ['csharp', /\busing\s+System\b|\bConsole\.Write/],
    ['go', /\bpackage\s+main\b|\bfunc\s+main\s*\(/],
    ['rust', /\bfn\s+main\s*\(|\blet\s+mut\b/],
  ];
  // Public classes and arrow expressions are also valid in C#.
  if (languageKey !== 'csharp') {
    dialectMarkers.push(['java', /\bpublic\s+class\b/], ['javascript', /=>/]);
  }
  if (
    languageKey !== 'pseudocode' &&
    dialectMarkers.some(([dialect, marker]) => {
      // Kotlin and TypeScript both support typed var declarations.
      if (languageKey === 'kotlin' && dialect === 'typescript') return false;
      const compatibleJavaScriptDialect =
        ['javascript', 'typescript'].includes(languageKey) &&
        ['javascript', 'typescript'].includes(dialect);
      return dialect !== languageKey && !compatibleJavaScriptDialect && marker.test(code);
    })
  ) {
    return false;
  }
  if (languageKey === 'kotlin') {
    const looksLikeTypeScript =
      /\bvar\s+\w+\s*:\s*(?:string|number|boolean|any|unknown)\b/.test(code) ||
      /\b(?:let|const)\s+[A-Za-z_$][\w$]*\s*:\s*[A-Za-z_$]/.test(code) ||
      /\bconsole\.log\s*\(/.test(code) ||
      /=>/.test(code) ||
      /\?\?/.test(code);
    return !looksLikeTypeScript && /\b(?:val|var|fun|println)\b|(?:\?\.|\?:|!!)/.test(code);
  }
  if (
    languageKey === 'javascript' &&
    /\b(?:let|var|const)\s+[A-Za-z_$][\w$]*\s*:\s*[A-Za-z_$]/.test(code)
  ) {
    return false;
  }
  return true;
}

function collectText(value: unknown, output: string[] = []): string[] {
  if (typeof value === 'string') {
    output.push(value);
  } else if (Array.isArray(value)) {
    value.forEach((item) => collectText(item, output));
  } else if (isRecord(value)) {
    Object.values(value).forEach((item) => collectText(item, output));
  }
  return output;
}

function estimateLessonWordCount(value: Record<string, unknown>) {
  const lesson = isRecord(value.lesson) ? value.lesson : {};
  const overview = isRecord(value.overview) ? value.overview : {};
  const whyLearn = isRecord(value.whyLearn) ? value.whyLearn : {};
  const realLifeApplications = isRecord(value.realLifeApplications)
    ? value.realLifeApplications
    : {};
  const studyMaterials = isRecord(value.studyMaterials) ? value.studyMaterials : {};
  const practiceExercises = Array.isArray(value.practiceExercises)
    ? value.practiceExercises
    : [];
  const sections = Array.isArray(lesson.sections) ? lesson.sections : [];
  const mistakes = Array.isArray(lesson.commonMistakes) ? lesson.commonMistakes : [];

  // Keep the core explanation budget separate from the required supporting fields.
  const textParts: string[] = [];
  const supporting = collectText([
    lesson.title, lesson.description, lesson.learningObjectives, lesson.prerequisites,
    overview.importantConcepts, whyLearn.dependentFutureTopics,
    realLifeApplications.useCases, realLifeApplications.industryApplications,
    realLifeApplications.projectExamples, studyMaterials.topicNotes, studyMaterials.revisionPoints,
  ]);
  for (const section of sections) {
    if (!isRecord(section)) continue;
    if (typeof section.title === 'string') textParts.push(section.title);
    if (typeof section.explanation === 'string') textParts.push(section.explanation);
    collectText(section.steps, textParts);
  }
  for (const mistake of mistakes) {
    if (!isRecord(mistake)) continue;
    if (typeof mistake.mistake === 'string') textParts.push(mistake.mistake);
    if (typeof mistake.correction === 'string') textParts.push(mistake.correction);
    if (typeof mistake.explanation === 'string') textParts.push(mistake.explanation);
  }
  collectText([
    overview.curiosityHook, overview.introduction, overview.detailedExplanation,
    whyLearn.importance, whyLearn.knowledgeProvided, whyLearn.goalContribution,
    whyLearn.problemItSolves, whyLearn.whyItWasNeeded, whyLearn.whatIfMissing,
  ], textParts);
  const words = new Intl.Segmenter(undefined, { granularity: 'word' });
  const count = (parts: string[]) =>
    Array.from(words.segment(parts.join(' '))).filter((part) => part.isWordLike).length;
  const teaching = count(textParts);
  const practice = count(practiceExercises.flatMap(({ title, prompt, hint, sampleSolution }) =>
    [title, prompt, hint, sampleSolution]));
  return { teaching, total: teaching + count(supporting) + practice };
}

function hasFocusedTopicCoverage(value: unknown, context: TopicContentContext): boolean {
  const lessonName = `${context.topicTitle} ${context.subtopicTitle || ''}`.toLocaleLowerCase();
  if (
    normalizeLanguage(getExpectedCodeLanguage(context) || '') !== 'kotlin' ||
    !/\bnull safety\b|\bnullable types?\b/.test(lessonName)
  ) {
    return true;
  }
  if (!isRecord(value) || !isRecord(value.lesson) || !isRecord(value.overview)) return false;
  const sectionText = Array.isArray(value.lesson.sections)
    ? value.lesson.sections
        .filter(isRecord)
        .flatMap((section) => [section.title, section.explanation])
        .filter((item): item is string => typeof item === 'string')
    : [];
  const mistakeText = Array.isArray(value.lesson.commonMistakes)
    ? value.lesson.commonMistakes
        .filter(isRecord)
        .flatMap((mistake) => [mistake.mistake, mistake.correction, mistake.explanation])
        .filter((item): item is string => typeof item === 'string')
    : [];
  const teachingText = [
    value.overview.introduction,
    value.overview.detailedExplanation,
    ...sectionText,
    ...mistakeText,
  ]
    .filter((item): item is string => typeof item === 'string')
    .join('\n');
  const text = collectText(value).join('\n');
  return (
    /\bnullable\b|\bnon-nullable\b/i.test(teachingText) &&
    /safe call/i.test(teachingText) &&
    /Elvis/i.test(teachingText) &&
    /not-null assertion|force.+non-null/i.test(teachingText) &&
    /\?\./.test(text) &&
    /\?:/.test(text) &&
    /\blet\b/.test(text) &&
    /!!/.test(text) &&
    /NullPointerException/i.test(teachingText)
  );
}

function isBlank(value: unknown): boolean {
  return value === undefined || (typeof value === 'string' && !value.trim());
}

function isEmptyList(value: unknown): boolean {
  return Array.isArray(value) && value.length === 0;
}

function isLessonTable(value: unknown): boolean {
  if (isRecord(value) && isEmptyList(value.headers) && isEmptyList(value.rows)) return true;
  if (!isRecord(value) || !isTextList(value.headers, 2, 6, 2)) return false;
  const headers = value.headers;
  return (
    Array.isArray(value.rows) &&
    value.rows.length > 0 &&
    value.rows.length <= 12 &&
    value.rows.every(
      (row) => {
        const cells = Array.isArray(row)
          ? row
          : isRecord(row) && Array.isArray(row.cells)
            ? row.cells
            : null;
        return (
          cells !== null &&
          cells.length === headers.length &&
          cells.every((cell) => isMeaningfulText(cell, 1))
        );
      },
    )
  );
}

function hasNoRepeatedExplanations(content: Record<string, unknown>): boolean {
  const lesson = content.lesson;
  const overview = content.overview;
  const whyLearn = content.whyLearn;
  if (!isRecord(lesson) || !isRecord(overview) || !isRecord(whyLearn)) return false;
  const sections = Array.isArray(lesson.sections) ? lesson.sections : [];
  const explanations = [
    overview.introduction,
    overview.detailedExplanation,
    whyLearn.importance,
    whyLearn.problemItSolves,
    whyLearn.whyItWasNeeded,
    ...((Array.isArray(overview.importantConcepts) && overview.importantConcepts) || []),
    ...sections.map((section) => (isRecord(section) ? section.explanation : '')),
  ].filter((item): item is string => typeof item === 'string' && item.trim().length >= 40);
  const sentences = explanations
    .flatMap((item) => item.match(/[^.!?]+[.!?]?/g) || [])
    .map((item) => normalizeText(item).replace(/[.!?]+$/, ''))
    .filter((item) => item.split(' ').length >= 7 && item.length >= 40);
  return new Set(sentences).size === sentences.length;
}

function getEnglishLessonProse(value: Record<string, unknown>): string[] {
  const lesson = isRecord(value.lesson) ? value.lesson : {};
  const overview = isRecord(value.overview) ? value.overview : {};
  const whyLearn = isRecord(value.whyLearn) ? value.whyLearn : {};
  const applications = isRecord(value.realLifeApplications) ? value.realLifeApplications : {};
  const practicalExamples = isRecord(value.practicalExamples) ? value.practicalExamples : {};
  const studyMaterials = isRecord(value.studyMaterials) ? value.studyMaterials : {};
  const sections = Array.isArray(lesson.sections)
    ? lesson.sections.filter(isRecord).flatMap((section) => [section.title, section.explanation, section.steps])
    : [];
  const mistakes = Array.isArray(lesson.commonMistakes)
    ? lesson.commonMistakes.filter(isRecord).map((item) => [item.mistake, item.correction, item.explanation])
    : [];
  const examples = Array.isArray(practicalExamples.examples)
    ? practicalExamples.examples
      .filter(isRecord)
      .map((item) => [
        item.title, item.explanation, item.codeExplanation, item.scenarioContext, item.workedSteps,
      ])
    : [];
  const exercises = Array.isArray(value.practiceExercises)
    ? value.practiceExercises.filter(isRecord)
      .map((item) => [item.title, item.prompt, item.hint, item.sampleSolution])
    : [];

  return collectText([
    lesson.title, lesson.description, lesson.learningObjectives, lesson.prerequisites,
    sections, mistakes,
    overview.curiosityHook, overview.introduction, overview.detailedExplanation,
    overview.importantConcepts,
    whyLearn.importance, whyLearn.knowledgeProvided, whyLearn.goalContribution,
    whyLearn.dependentFutureTopics, whyLearn.problemItSolves, whyLearn.whyItWasNeeded,
    whyLearn.whatIfMissing,
    applications.useCases, applications.industryApplications, applications.projectExamples,
    examples,
    studyMaterials.topicNotes, studyMaterials.revisionPoints,
    exercises,
  ]);
}

function getEnglishReadabilityFailure(
  value: Record<string, unknown>,
  context: TopicContentContext,
): QualityFailureDetails | null {
  if (!isEnglishLanguage(context.preferredLanguage)) return null;

  const sentences = new Intl.Segmenter('en', { granularity: 'sentence' });
  const words = new Intl.Segmenter('en', { granularity: 'word' });
  const sentenceWordCounts = getEnglishLessonProse(value)
    .flatMap((part) => Array.from(sentences.segment(part), (item) => item.segment))
    .map((sentence) => Array.from(words.segment(sentence)).filter((item) => item.isWordLike).length)
    .filter((count) => count >= 5);
  const longSentenceIndex = sentenceWordCounts.findIndex((count) => count > 28);
  if (longSentenceIndex >= 0) {
    return {
      reason: 'sentence_too_long',
      maximumCount: 28,
      actualCount: sentenceWordCounts[longSentenceIndex],
      itemIndex: longSentenceIndex,
    };
  }

  if (sentenceWordCounts.length === 0) return null;
  const averageSentenceLength =
    sentenceWordCounts.reduce((total, count) => total + count, 0) / sentenceWordCounts.length;
  if (averageSentenceLength > 22) {
    return {
      reason: 'average_sentence_too_long',
      maximumCount: 22,
      actualCount: Math.round(averageSentenceLength),
    };
  }
  return null;
}

export function isQualityTopicContent(
  value: unknown,
  context: TopicContentContext,
  options: { strictGenerated?: boolean } = {},
): value is TopicContent {
  return getTopicContentQualityFailure(value, context, options) === null;
}

export function getTopicContentQualityFailure(
  value: unknown,
  context: TopicContentContext,
  options: { strictGenerated?: boolean; onFailureDetails?: (failure: QualityFailureDetails) => void } = {},
): string | null {
  if (!isRecord(value)) return 'root_object';
  const { lesson, overview, whyLearn, realLifeApplications, practicalExamples, studyMaterials } =
    value;
  if (!isRecord(lesson)) return 'lesson';
  if (!isRecord(overview)) return 'overview';
  if (!isRecord(whyLearn)) return 'whyLearn';
  if (!isRecord(realLifeApplications)) return 'realLifeApplications';
  if (!isRecord(practicalExamples)) return 'practicalExamples';
  if (!isRecord(studyMaterials)) return 'studyMaterials';

  const objectives = lesson.learningObjectives;
  const parentObjectives = context.parentLearningObjectives || [];
  const normalizedParentObjectives = new Set(parentObjectives.map(normalizeText));
  const distinctObjectives =
    Array.isArray(objectives) &&
    objectives.every(
      (objective) =>
        typeof objective === 'string' &&
        !normalizedParentObjectives.has(normalizeText(objective)),
    );
  const sections = lesson.sections;
  const sectionTitles =
    Array.isArray(sections) &&
    sections.every((section) => isRecord(section) && isMeaningfulText(section.title, 4));
  const sectionTitlesForUniqueness = Array.isArray(sections)
    ? sections.flatMap((section) =>
        isRecord(section) && typeof section.title === 'string'
          ? [normalizeText(section.title)]
          : [],
      )
    : [];
  const sectionsAreDistinct =
    Array.isArray(sections) &&
    sectionTitlesForUniqueness.length === sections.length &&
    new Set(sectionTitlesForUniqueness).size === sections.length;
  const mistakes = lesson.commonMistakes;
  const examples = practicalExamples.examples;
  const expectedLanguage = getExpectedCodeLanguage(context);
  const domain = getTopicLessonDomain(context);
  const practiceExercises = value.practiceExercises;

  if (!isMeaningfulText(lesson.title, 5)) return 'lesson.title';
  if (!isMeaningfulText(lesson.description, 45)) return 'lesson.description';
  const learningObjectivesFailure = getListFailure(objectives, 2, 5, 15);
  if (learningObjectivesFailure) {
    options.onFailureDetails?.(learningObjectivesFailure);
    return 'lesson.learningObjectives';
  }
  if (!distinctObjectives) return 'lesson.learningObjectives_distinct';
  if (
    !Array.isArray(lesson.prerequisites) ||
    lesson.prerequisites.length > 6 ||
    !lesson.prerequisites.every((item) => isMeaningfulText(item, 3))
  ) return 'lesson.prerequisites';
  if (!sectionTitles) return 'lesson.sections.titles';
  if (!sectionsAreDistinct) return 'lesson.sections.distinct';
  if (sections.length < 3 || sections.length > 8) return 'lesson.sections.count';
  for (const section of sections) {
    if (!isMeaningfulText(section.explanation, 70)) return 'lesson.sections.explanation';
    if (section.steps !== undefined && !isEmptyList(section.steps) &&
        !isTextList(section.steps, 2, 8, 12)) return 'lesson.sections.steps';
    if (!isBlank(section.formula) && !isMeaningfulText(section.formula, 2)) return 'lesson.sections.formula';
    if (section.table !== undefined && !isLessonTable(section.table)) return 'lesson.sections.table';
  }
  if (!Array.isArray(mistakes) || mistakes.length < 1 || mistakes.length > 5) return 'lesson.commonMistakes.count';
  for (const item of mistakes) {
    if (!isRecord(item)) return 'lesson.commonMistakes.item';
    if (!isMeaningfulText(item.mistake, 20)) return 'lesson.commonMistakes.mistake';
    if (!isMeaningfulText(item.correction, 20)) return 'lesson.commonMistakes.correction';
    if (!isMeaningfulText(item.explanation, 30)) return 'lesson.commonMistakes.explanation';
  }
  if (!isMeaningfulText(overview.curiosityHook, 20)) return 'overview.curiosityHook';
  if (!isMeaningfulText(overview.introduction, 40)) return 'overview.introduction';
  if (!isMeaningfulText(overview.detailedExplanation, 80)) return 'overview.detailedExplanation';
  const importantConceptsFailure = getListFailure(overview.importantConcepts, 2, 6, MIN_CONCEPT_LENGTH, true);
  if (importantConceptsFailure) {
    options.onFailureDetails?.(importantConceptsFailure);
    return 'overview.importantConcepts';
  }
  if (!isMeaningfulText(whyLearn.importance, 35)) return 'whyLearn.importance';
  if (!isMeaningfulText(whyLearn.knowledgeProvided, 25)) return 'whyLearn.knowledgeProvided';
  if (!isMeaningfulText(whyLearn.goalContribution, 20)) return 'whyLearn.goalContribution';
  if (
    !Array.isArray(whyLearn.dependentFutureTopics) ||
    whyLearn.dependentFutureTopics.length > 4 ||
    !whyLearn.dependentFutureTopics.every((item) => isMeaningfulText(item, 3))
  ) return 'whyLearn.dependentFutureTopics';
  if (!isMeaningfulText(whyLearn.problemItSolves, 35)) return 'whyLearn.problemItSolves';
  if (!isMeaningfulText(whyLearn.whyItWasNeeded, 35)) return 'whyLearn.whyItWasNeeded';
  if (!isMeaningfulText(whyLearn.whatIfMissing, 25)) return 'whyLearn.whatIfMissing';
  const useCasesFailure = getListFailure(realLifeApplications.useCases, 1, 3, 25);
  if (useCasesFailure) {
    options.onFailureDetails?.(useCasesFailure);
    return 'realLifeApplications.useCases';
  }
  if (!isMeaningfulText(realLifeApplications.industryApplications, 40)) return 'realLifeApplications.industryApplications';
  if (!isMeaningfulText(realLifeApplications.projectExamples, 20)) return 'realLifeApplications.projectExamples';
  if (typeof practicalExamples.isProgramming !== 'boolean') return 'practicalExamples.isProgramming';
  if (!Array.isArray(examples) || examples.length < 1 || examples.length > 5) return 'practicalExamples.examples.count';
  let hasCode = false;
  let hasWorkedSteps = false;
  for (const example of examples) {
    if (!isRecord(example)) return 'practicalExamples.examples.item';
    if (!isMeaningfulText(example.title, 4)) return 'practicalExamples.examples.title';
    if (!isMeaningfulText(example.explanation, 30)) return 'practicalExamples.examples.explanation';
    if (!isBlank(example.scenarioContext) && !isMeaningfulText(example.scenarioContext, 20)) {
      return 'practicalExamples.examples.scenarioContext';
    }
    if (example.workedSteps !== undefined && !isEmptyList(example.workedSteps)) {
      if (!isTextList(example.workedSteps, 2, 10, 12)) return 'practicalExamples.examples.workedSteps';
      hasWorkedSteps = true;
    }
    if (isBlank(example.codeSnippet)) continue;
    if (!isMeaningfulText(example.codeSnippet, 20)) return 'practicalExamples.examples.codeSnippet';
    if (!isMeaningfulText(example.codeLanguage, expectedLanguage === 'C' ? 1 : 2) ||
        (expectedLanguage && normalizeLanguage(example.codeLanguage) !== normalizeLanguage(expectedLanguage))) {
      return 'practicalExamples.examples.codeLanguage';
    }
    if (!isMeaningfulText(example.codeExplanation, 30)) {
      const explanation = example.codeExplanation;
      const actualLength = typeof explanation === 'string' ? explanation.trim().length : undefined;
      const reason = explanation === undefined ? 'missing' :
        actualLength === undefined ? 'invalid_type' : actualLength < 30 ? 'too_short' : 'placeholder';
      options.onFailureDetails?.({ reason, minimumLength: 30, actualLength });
      return 'practicalExamples.examples.codeExplanation';
    }
    if (!isMeaningfulText(example.expectedOutput, 1)) return 'practicalExamples.examples.expectedOutput';
    if (!hasExpectedCodeSyntax(example.codeSnippet, expectedLanguage || example.codeLanguage)) {
      return 'practicalExamples.examples.codeSyntax';
    }
    hasCode = true;
  }
  if (requiresRunnableCode(context)) {
    if (!practicalExamples.isProgramming) return 'practicalExamples.isProgramming';
    if (!hasCode) return 'practicalExamples.programming';
  }
  if (domain === 'mathematics') {
    if (!sections.some((section) => isMeaningfulText(section.formula, 3))) return 'lesson.sections.mathFormula';
    if (!hasWorkedSteps) return 'practicalExamples.workedSteps';
  }
  if (!hasFocusedTopicCoverage(value, context)) return 'lesson.topicFocus';
  if (hasCode && !practicalExamples.isProgramming && options.strictGenerated) {
    return 'practicalExamples.isProgramming';
  }
  if (!isMeaningfulText(studyMaterials.topicNotes, 45)) return 'studyMaterials.topicNotes';
  const revisionPointsFailure = getListFailure(studyMaterials.revisionPoints, 2, 6, 12);
  if (revisionPointsFailure) {
    options.onFailureDetails?.(revisionPointsFailure);
    return 'studyMaterials.revisionPoints';
  }
  if (!Array.isArray(practiceExercises) || practiceExercises.length < 2 || practiceExercises.length > 8) {
    return 'practiceExercises.count';
  }
  const prompts = new Set<string>();
  for (const exercise of practiceExercises) {
    if (!isRecord(exercise)) return 'practiceExercises.item';
    if (!isMeaningfulText(exercise.title, 4)) return 'practiceExercises.title';
    if (!isMeaningfulText(exercise.prompt, 25)) return 'practiceExercises.prompt';
    if (!isMeaningfulText(exercise.hint, 12)) return 'practiceExercises.hint';
    if (!isMeaningfulText(exercise.sampleSolution, 20)) return 'practiceExercises.sampleSolution';
    prompts.add(normalizeText(exercise.prompt));
  }
  if (prompts.size !== practiceExercises.length) return 'practiceExercises.distinct';
  if (!hasNoRepeatedExplanations(value)) return 'repeatedExplanations';
  if (options.strictGenerated) {
    if (sections.length > 6) return 'lesson.sections.concise';
    if (mistakes.length > 3) return 'lesson.commonMistakes.concise';
    if (practiceExercises.length !== 2) return 'practiceExercises.concise';
    if (Array.isArray(studyMaterials.revisionPoints) && studyMaterials.revisionPoints.length > 4) {
      return 'studyMaterials.revisionPoints.concise';
    }
    if (examples.length > 2) return 'practicalExamples.examples.concise';
    const readabilityFailure = getEnglishReadabilityFailure(value, context);
    if (readabilityFailure) {
      options.onFailureDetails?.(readabilityFailure);
      return 'lesson.readability';
    }
    const complexDomain =
      ['mathematics', 'networks', 'dbms', 'operating-systems', 'data-structures', 'system-design']
        .includes(getTopicLessonDomain(context));
    if (!complexDomain) {
      // Allow room for objectives, applications, revision and two explained exercises.
      const { teaching, total } = estimateLessonWordCount(value);
      if (total < 250 || teaching > 450 || total > 750) {
        options.onFailureDetails?.(teaching > 450
          ? { reason: 'teaching_too_long', maximumCount: 450, actualCount: teaching }
          : { reason: 'word_count_out_of_range', minimumCount: 250, maximumCount: 750, actualCount: total });
        return total < 250 ? 'lesson.wordCount.tooShort' : 'lesson.wordCount.tooLong';
      }
    }
  }
  return null;
}
