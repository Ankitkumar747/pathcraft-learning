import {
  getExpectedCodeLanguage,
  MIN_CONCEPT_LENGTH,
  getTopicLessonDomain,
  isEnglishLanguage,
  requiresRunnableCode,
  type TopicContentContext,
  type TopicLessonDomain,
} from '../src/utils/topicContentQuality';

const DOMAIN_GUIDANCE: Record<TopicLessonDomain, string> = {
  programming:
    'Explain the idea before syntax. Use a runnable example when a named language or implementation task makes code necessary; otherwise use a plain example or short trace.',
  mathematics:
    'Explain the mathematical idea and notation, show why the formula or method works, then solve a representative numerical problem step by step and give a related exercise.',
  networks:
    'Explain the relevant architecture or protocol, the roles of its parts, and the step-by-step flow of data. Use a compact text diagram or comparison table when useful.',
  dbms:
    'Explain the data model or database operation with a small, coherent table/schema example. Use accurate SQL and its expected result when SQL is relevant.',
  'operating-systems':
    'Explain the operating-system mechanism, its states or algorithm step by step, and illustrate it with a trace, state table, or concrete scenario.',
  'data-structures':
    'Explain the structure and its rules, then trace a clear example and state time and space cost where relevant. Use code or labeled pseudocode only when it makes the idea clearer or implementation is required.',
  'ui-ux':
    'Teach the design principle through user needs, a concrete interface scenario, and a useful comparison of effective and ineffective choices.',
  'system-design':
    'Explain the components, request or data flow, and the trade-offs behind the design. Ground the lesson in a realistic scale or reliability requirement.',
  theory:
    'Give a precise definition, explain the motivation and mechanism, distinguish related ideas, and use specific examples from the selected subject.',
};

function clean(value: string | undefined, maxLength: number): string {
  return (value || '').trim().slice(0, maxLength);
}

export function buildTopicContentPrompt(context: TopicContentContext): string {
  const domain = getTopicLessonDomain(context);
  const expectedLanguage = getExpectedCodeLanguage(context);
  const subject = clean(context.subjectOrSkill, 160);
  const topic = clean(context.topicTitle, 200);
  const subtopic = clean(context.subtopicTitle, 180);
  const learningLanguage = clean(context.preferredLanguage, 80) || 'English';
  const simpleLanguageGuidance = isEnglishLanguage(learningLanguage)
    ? 'Use clear, beginner-friendly English at CEFR A2-B1. Prefer common words and short sentences, usually 8-18 words, while allowing longer sentences when needed for technical accuracy. Assume the learner is meeting this concept for the first time. Keep each correct technical term, then explain it in simple words the first time it appears. Use a familiar real-life example when it helps. Avoid textbook-style wording, complex vocabulary, needless jargon, filler, and repeated explanations.'
    : `Use clear, beginner-friendly ${learningLanguage} with common words and short sentences. Assume the learner is meeting this concept for the first time. Keep each correct technical term, then explain it in simple words the first time it appears. Use a familiar real-life example when it helps. Avoid textbook-style wording, needless jargon, filler, and repeated explanations.`;
  const level = clean(context.skillLevel, 40) || 'beginner';
  const goal = clean(context.learningGoal, 240) || 'Build a sound understanding of the subject';
  const target = subtopic || topic;
  const runnableCodeRequired = requiresRunnableCode(context);
  const parentObjectives = (context.parentLearningObjectives || [])
    .slice(0, 3)
    .map((objective) => clean(objective, 160))
    .filter(Boolean);

  return `Create a concise, accurate lesson.

Learning context:
- Subject: ${subject}
- Parent/topic: ${topic}
- Current: ${target}
- Level: ${level}
- Goal: ${goal}
- Language: ${learningLanguage}
- Language level: ${simpleLanguageGuidance}
- Teaching domain: ${domain}
- Approach: ${DOMAIN_GUIDANCE[domain]}
- Code language: ${expectedLanguage || 'No executable language'}
- Runnable code required: ${runnableCodeRequired ? 'Yes' : 'No'}
${parentObjectives.length ? `- Avoid copying these parent objectives: ${parentObjectives.join('; ')}` : ''}

Teach in this progression: WHAT the concept is, WHY it exists, HOW it works, WHERE it is used, then PRACTICE. Adapt depth to the learner level. Explain prerequisites before relying on them. Use simple words while preserving technical accuracy and important terms. Every section, objective, example, hint, and solution must be written in ${learningLanguage}.

Lesson requirements:
- Focus narrowly on "${target}". Do not repeat the parent topic as the lesson or copy parent objectives.
- Keep the core teaching concise: target 250–450 words excluding code for simple topics. Allow more detail only when the concept is genuinely complex.
- WHAT: Give a short precise conceptual explanation.
- WHY: Give each whyLearn field a distinct purpose without repeating sentences.
- HOW: Teach essential concepts and mechanisms in one concise explanation per concept. Use only relevant examples and material common mistakes.
- WHERE: Include at most 2–3 relevant applications; distinguish use cases, industry practice and a project.
- PRACTICE: Include exactly 2 focused exercises that test only concepts taught here. Give a useful hint and a correct explained solution of at least 20 characters for each; do not use only a short code token as the solution.
- Key takeaways: End with 2–4 short revision points. Keep revision notes concise.
- Avoid unnecessary headings, repeated explanations, background filler, unsupported history, and extra theory that does not help this lesson.
- Give a precise title, a useful description, 2–4 measurable objectives for this lesson, and only relevant prerequisites.
- Keep the lesson to 3–6 distinct concept sections. Each section should teach one idea directly; add only steps, formulas or a small table that clarify the subject.
- If runnable code is required, set isProgramming=true and give one complete, runnable example in exactly "${expectedLanguage || 'the named language'}". Explain the important lines and give the real output. Never substitute JavaScript or TypeScript for another language.
- For a theory-first lesson, set isProgramming=false and use a real-life scenario or a plain-language trace. Do not add code or pseudocode just to fill a field; use it only when it clearly improves understanding or the task requires implementation. If you include code, label its exact language and give its actual output.
- Keep each sentence focused on one main idea. Define technical terms simply without replacing or omitting their correct names.

Required fields and minimum trimmed characters per text (counts in brackets). Use distinct list entries, specific examples and no filler or repeated explanations.
- lesson: title 5, description 45, learningObjectives [2-4] 15 each, prerequisites [0-6] 3 each.
- lesson.sections [3-6]: unique title 4, explanation 70. Optional steps [2-8] 12 each, formula 2, table with 2-6 distinct headers of 2 characters minimum and 1-12 matching rows of nonempty strings.
- lesson.commonMistakes [1-3]: mistake 20, correction 20, explanation 30.
- overview: curiosityHook 20, introduction 40, detailedExplanation 80, importantConcepts [2-6] distinct topic-specific terms of at least ${MIN_CONCEPT_LENGTH} characters each. Short labels and acronyms are welcome. Avoid placeholders like "Concept 1".
- whyLearn: importance 35, knowledgeProvided 25, goalContribution 20, dependentFutureTopics [0-4] 3 each, problemItSolves 35, whyItWasNeeded 35, whatIfMissing 25.
- realLifeApplications: useCases [1-3] 25 each, industryApplications 40, projectExamples 20.
- practicalExamples: boolean isProgramming and examples [1-2] with title 4, explanation 30, optional scenarioContext 20 and optional workedSteps [2-10] 12 each.
- For programming and data structures set isProgramming=true and give one complete runnable example. Each example in those domains requires code. For any code, include codeSnippet (at least 20 characters), exact codeLanguage, nonempty expectedOutput and BOTH explanations: explanation describes the problem, codeExplanation separately explains how the key lines produce the result (at least 30 characters each). Omit unused code fields only for non-code examples.
- For mathematics include a section formula of at least 3 characters and one numerical example with workedSteps.
- For Kotlin null safety or nullable types teach nullable types, safe call, Elvis, not-null assertion and NullPointerException explicitly. Demonstrate ?., ?:, let and !!.
- practiceExercises [exactly 2]: title 4, distinct prompt 25, hint 12, sampleSolution 20.
- studyMaterials: topicNotes 45, revisionPoints [2-4] 12 each.
- For programming, theory and UI/UX aim for 300-350 words across overview prose, whyLearn explanations, sections and mistakes (maximum 450). Use one short sentence per supporting field and about 75 words per exercise including hint and solution. Keep the combined count between 250 and 750 excluding practicalExamples, formulas and tables.

Return one JSON object matching the supplied response schema exactly. Do not wrap it in Markdown.`;
}

export const TOPIC_CONTENT_SYSTEM_INSTRUCTION =
  'You are a careful subject teacher. Produce technically accurate, specific lessons adapted to the supplied learner context. For English, use clear CEFR A2-B1 language with short sentences and simple explanations of technical terms. Keep important terms accurate. Use code only when it helps teach the concept or the task requires implementation. Follow the requested response and programming languages exactly. Never invent resource URLs or verification claims, and do not add resource recommendations to lesson content.';
