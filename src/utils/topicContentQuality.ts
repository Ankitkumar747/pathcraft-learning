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

export function getExpectedCodeLanguage(context: TopicContentContext): string | null {
  const explicitLanguage = getExplicitCodeLanguage(context);
  if (explicitLanguage) return explicitLanguage;
  if (getTopicLessonDomain(context) === 'dbms') return 'SQL';
  if (['programming', 'data-structures'].includes(getTopicLessonDomain(context))) {
    return 'Pseudocode';
  }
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

function isTextList(
  value: unknown,
  minItems: number,
  maxItems: number,
  minLength: number,
): value is string[] {
  return (
    Array.isArray(value) &&
    value.length >= minItems &&
    value.length <= maxItems &&
    value.every((item) => isMeaningfulText(item, minLength)) &&
    new Set(value.map((item) => normalizeText(item))).size === value.length
  );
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
  const dialectMarkers: Array<[string, RegExp]> = [
    ['javascript', /\bconsole\.log\s*\(|=>/],
    ['typescript', /\b(?:let|var|const)\s+[A-Za-z_$][\w$]*\s*:\s*[A-Za-z_$]/],
    ['python', /(?:^|\n)\s*def\s+[A-Za-z_]\w*\s*\(/],
    ['kotlin', /\bfun\s+[A-Za-z_]\w*|\b(?:val|var)\s+[A-Za-z_]\w*\s*=|println\s*\(/],
    ['java', /\bpublic\s+class\b|\bSystem\.out\.print/],
    ['cpp', /\bstd::|\bcout\s*<<|#include\s*<iostream>/],
    ['csharp', /\busing\s+System\b|\bConsole\.Write/],
    ['go', /\bpackage\s+main\b|\bfunc\s+main\s*\(/],
    ['rust', /\bfn\s+main\s*\(|\blet\s+mut\b/],
  ];
  const languageKey = normalizeLanguage(language);
  if (
    languageKey !== 'pseudocode' &&
    dialectMarkers.some(([dialect, marker]) => {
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
      /\b(?:let|var|const)\s+[A-Za-z_$][\w$]*\s*:\s*[A-Za-z_$]/.test(code) ||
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

function estimateLessonWordCount(value: Record<string, unknown>): number {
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

  const textParts: string[] = [];
  if (typeof lesson.title === 'string') textParts.push(lesson.title);
  if (typeof lesson.description === 'string') textParts.push(lesson.description);
  collectText(lesson.learningObjectives, textParts);
  collectText(lesson.prerequisites, textParts);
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
    overview.curiosityHook,
    overview.introduction,
    overview.detailedExplanation,
    overview.importantConcepts,
  ], textParts);
  collectText([
    whyLearn.importance,
    whyLearn.knowledgeProvided,
    whyLearn.goalContribution,
    whyLearn.dependentFutureTopics,
    whyLearn.problemItSolves,
    whyLearn.whyItWasNeeded,
    whyLearn.whatIfMissing,
  ], textParts);
  collectText([
    realLifeApplications.useCases,
    realLifeApplications.industryApplications,
    realLifeApplications.projectExamples,
  ], textParts);
  collectText([
    studyMaterials.topicNotes,
    studyMaterials.revisionPoints,
  ], textParts);
  for (const exercise of practiceExercises) {
    if (!isRecord(exercise)) continue;
    if (typeof exercise.title === 'string') textParts.push(exercise.title);
    if (typeof exercise.prompt === 'string') textParts.push(exercise.prompt);
    if (typeof exercise.hint === 'string') textParts.push(exercise.hint);
    if (typeof exercise.sampleSolution === 'string') textParts.push(exercise.sampleSolution);
  }
  return textParts.join(' ').trim().match(/\b[\p{L}\p{N}][\p{L}\p{N}'’-]*\b/gu)?.length || 0;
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

function isLessonTable(value: unknown): boolean {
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
  options: { strictGenerated?: boolean } = {},
): string | null {
  if (!isRecord(value)) return 'root_object';
  const { lesson, overview, whyLearn, realLifeApplications, practicalExamples, studyMaterials } =
    value;
  if (
    !isRecord(lesson) ||
    !isRecord(overview) ||
    !isRecord(whyLearn) ||
    !isRecord(realLifeApplications) ||
    !isRecord(practicalExamples) ||
    !isRecord(studyMaterials)
  ) {
    return 'required_content_sections';
  }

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
  const validSections =
    Array.isArray(sections) &&
    sections.length >= 3 &&
    sections.length <= 8 &&
    sections.every(
      (section) =>
        isRecord(section) &&
        isMeaningfulText(section.title, 4) &&
        isMeaningfulText(section.explanation, 70) &&
        (section.steps === undefined || isTextList(section.steps, 2, 8, 12)) &&
        (section.formula === undefined || isMeaningfulText(section.formula, 2)) &&
        (section.table === undefined || isLessonTable(section.table)),
    );

  const mistakes = lesson.commonMistakes;
  const validMistakes =
    Array.isArray(mistakes) &&
    mistakes.length >= 1 &&
    mistakes.length <= 5 &&
    mistakes.every(
      (mistake) =>
        isRecord(mistake) &&
        isMeaningfulText(mistake.mistake, 20) &&
        isMeaningfulText(mistake.correction, 20) &&
        isMeaningfulText(mistake.explanation, 30),
    );

  const examples = practicalExamples.examples;
  const expectedLanguage = getExpectedCodeLanguage(context);
  const codeExamples = Array.isArray(examples)
    ? examples.filter(
      (example) =>
        isRecord(example) &&
        isMeaningfulText(example.codeSnippet, 20) &&
        isMeaningfulText(example.codeLanguage, 2) &&
        isMeaningfulText(example.codeExplanation, 30) &&
        isMeaningfulText(example.expectedOutput, 1) &&
        expectedLanguage !== null &&
        normalizeLanguage(example.codeLanguage) === normalizeLanguage(expectedLanguage) &&
        hasExpectedCodeSyntax(example.codeSnippet, expectedLanguage),
    )
    : [];
  const domain = getTopicLessonDomain(context);
  const programmingExamplesValid =
    domain !== 'programming' && domain !== 'data-structures'
      ? true
      : practicalExamples.isProgramming === true && codeExamples.length > 0;
  const mathHasWorkedExample =
    domain !== 'mathematics' ||
    (Array.isArray(sections) &&
      sections.some((section) => isRecord(section) && isMeaningfulText(section.formula, 3)) &&
      Array.isArray(examples) &&
      examples.some(
        (example) => isRecord(example) && isTextList(example.workedSteps, 2, 10, 12),
      ));

  const practiceExercises = value.practiceExercises;
  const validPractice =
    Array.isArray(practiceExercises) &&
    practiceExercises.length >= 2 &&
    practiceExercises.length <= 8 &&
    practiceExercises.every(
      (exercise) =>
        isRecord(exercise) &&
        isMeaningfulText(exercise.title, 4) &&
        isMeaningfulText(exercise.prompt, 25) &&
        isMeaningfulText(exercise.hint, 12) &&
        isMeaningfulText(exercise.sampleSolution, 20),
    ) &&
    practiceExercises.every((exercise) => isRecord(exercise) && typeof exercise.prompt === 'string') &&
    new Set(
      practiceExercises.flatMap((exercise) =>
        isRecord(exercise) && typeof exercise.prompt === 'string'
          ? [normalizeText(exercise.prompt)]
          : [],
      ),
    ).size === practiceExercises.length;

  if (!isMeaningfulText(lesson.title, 5)) return 'lesson.title';
  if (!isMeaningfulText(lesson.description, 45)) return 'lesson.description';
  if (!isTextList(objectives, 2, 5, 15)) return 'lesson.learningObjectives';
  if (!distinctObjectives) return 'lesson.learningObjectives_distinct';
  if (
    !Array.isArray(lesson.prerequisites) ||
    lesson.prerequisites.length > 6 ||
    !lesson.prerequisites.every((item) => isMeaningfulText(item, 3))
  ) return 'lesson.prerequisites';
  if (!sectionTitles) return 'lesson.sections.titles';
  if (!sectionsAreDistinct) return 'lesson.sections.distinct';
  if (!validSections) return 'lesson.sections';
  if (!validMistakes) return 'lesson.commonMistakes';
  if (!isMeaningfulText(overview.curiosityHook, 20)) return 'overview.curiosityHook';
  if (!isMeaningfulText(overview.introduction, 40)) return 'overview.introduction';
  if (!isMeaningfulText(overview.detailedExplanation, 80)) return 'overview.detailedExplanation';
  if (!isTextList(overview.importantConcepts, 2, 6, 12)) return 'overview.importantConcepts';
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
  if (!isTextList(realLifeApplications.useCases, 2, 5, 25)) return 'realLifeApplications.useCases';
  if (!isMeaningfulText(realLifeApplications.industryApplications, 40)) return 'realLifeApplications.industryApplications';
  if (!isMeaningfulText(realLifeApplications.projectExamples, 20)) return 'realLifeApplications.projectExamples';
  if (typeof practicalExamples.isProgramming !== 'boolean') return 'practicalExamples.isProgramming';
  if (!Array.isArray(examples) || examples.length < 1 || examples.length > 5) return 'practicalExamples.examples.count';
  if (!examples.every(
      (example) =>
        isRecord(example) &&
        isMeaningfulText(example.title, 4) &&
        isMeaningfulText(example.explanation, 30) &&
        (example.scenarioContext === undefined ||
          example.scenarioContext === '' ||
          isMeaningfulText(example.scenarioContext, 20)) &&
        (example.codeSnippet === undefined ||
          example.codeSnippet === '' ||
          (isMeaningfulText(example.codeSnippet, 20) &&
            isMeaningfulText(example.codeLanguage, 2) &&
            isMeaningfulText(example.codeExplanation, 30) &&
            isMeaningfulText(example.expectedOutput, 1) &&
            (expectedLanguage === null ||
              normalizeLanguage(example.codeLanguage) === normalizeLanguage(expectedLanguage)) &&
            hasExpectedCodeSyntax(example.codeSnippet, example.codeLanguage))) &&
        (example.workedSteps === undefined ||
          (Array.isArray(example.workedSteps) && example.workedSteps.length === 0) ||
          isTextList(example.workedSteps, 2, 10, 12)),
    )) return 'practicalExamples.examples';
  if (!programmingExamplesValid) return 'practicalExamples.programming';
  if (!mathHasWorkedExample) return 'practicalExamples.workedSteps';
  if (!hasFocusedTopicCoverage(value, context)) return 'lesson.topicFocus';
  if (!isMeaningfulText(studyMaterials.topicNotes, 45)) return 'studyMaterials.topicNotes';
  if (!isTextList(studyMaterials.revisionPoints, 2, 6, 12)) return 'studyMaterials.revisionPoints';
  if (!validPractice) return 'practiceExercises';
  if (!hasNoRepeatedExplanations(value)) return 'repeatedExplanations';
  if (options.strictGenerated) {
    if (sections.length > 6) return 'lesson.sections.concise';
    if (mistakes.length > 3) return 'lesson.commonMistakes.concise';
    if (practiceExercises.length !== 2) return 'practiceExercises.concise';
    if (studyMaterials.revisionPoints.length < 2 || studyMaterials.revisionPoints.length > 4) {
      return 'studyMaterials.revisionPoints.concise';
    }
    if (realLifeApplications.useCases.length > 3) return 'realLifeApplications.useCases.concise';
    if (examples.length > 2) return 'practicalExamples.examples.concise';
    const complexDomain =
      ['mathematics', 'networks', 'dbms', 'operating-systems', 'data-structures', 'system-design']
        .includes(getTopicLessonDomain(context));
    if (!complexDomain) {
      const wordCount = estimateLessonWordCount(value);
      if (wordCount < 250) return 'lesson.wordCount.tooShort';
      if (wordCount > 450) return 'lesson.wordCount.tooLong';
    }
  }
  return null;
}
