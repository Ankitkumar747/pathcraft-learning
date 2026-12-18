import {
  getExpectedCodeLanguage,
  getTopicLessonDomain,
  type TopicContentContext,
  type TopicLessonDomain,
} from '../src/utils/topicContentQuality';

const DOMAIN_GUIDANCE: Record<TopicLessonDomain, string> = {
  programming:
    'Teach the concept, its mechanism, correct syntax, a runnable example, expected output, debugging or common mistakes, and a small exercise.',
  mathematics:
    'Explain the mathematical idea and notation, show why the formula or method works, then solve a representative numerical problem step by step and give a related exercise.',
  networks:
    'Explain the relevant architecture or protocol, the roles of its parts, and the step-by-step flow of data. Use a compact text diagram or comparison table when useful.',
  dbms:
    'Explain the data model or database operation with a small, coherent table/schema example. Use accurate SQL and its expected result when SQL is relevant.',
  'operating-systems':
    'Explain the operating-system mechanism, its states or algorithm step by step, and illustrate it with a trace, state table, or concrete scenario.',
  'data-structures':
    'Explain the structure, its operations and invariants, then trace a meaningful example and state time and space complexity where relevant. Use the selected programming language or clearly labeled pseudocode.',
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
  const level = clean(context.skillLevel, 40) || 'beginner';
  const goal = clean(context.learningGoal, 240) || 'Build a sound understanding of the subject';
  const target = subtopic || topic;
  const parentObjectives = (context.parentLearningObjectives || [])
    .slice(0, 12)
    .map((objective) => `- ${clean(objective, 240)}`)
    .join('\n');
  const subtopics = (context.subtopics || [])
    .slice(0, 12)
    .map((item) => `- ${clean(item, 180)}`)
    .join('\n');

  return `Create an accurate, self-contained lesson for the learner's current ${
    subtopic ? 'subtopic' : 'topic'
  }.

Learning context:
- Roadmap: ${clean(context.roadmapTitle, 160) || 'Not specified'}
- Track: ${context.roadmapMode === 'academic' ? 'Academic syllabus' : 'Skill learning'}
- Subject or skill: ${subject}
- Parent topic: ${topic}
- Current lesson: ${target}
- Other subtopics in the parent topic:
${subtopics || '- None supplied'}
- Learner level: ${level}
- Learner goal: ${goal}
- Required response language: ${learningLanguage}
- Teaching domain: ${domain}
- Domain-specific teaching approach: ${DOMAIN_GUIDANCE[domain]}
- Required executable-code language: ${expectedLanguage || 'No executable language specified'}
- Parent-topic objectives (context only; do not copy them as this lesson's objectives):
${parentObjectives || '- None supplied'}

Teach in this progression: WHAT the concept is, WHY it exists, HOW it works, WHERE it is used, then PRACTICE. Adapt depth to the learner level. Explain prerequisites before relying on them. Use precise, subject-specific language and examples. Every section, objective, example, hint, and solution must be written in ${learningLanguage}.

Lesson requirements:
- Focus narrowly on "${target}". Do not repeat the parent topic as the lesson or copy parent objectives.
- Give a precise title, a useful description, 2–4 measurable objectives for this lesson, and only relevant prerequisites.
- Give 3–6 distinct concept sections with specific headings. Each explanation must teach a different idea with enough detail to learn independently. Add ordered steps, formulas, or a small table where they clarify the subject.
- Explain the concrete problem and motivation, and give specific industry or real-world use cases tied to ${subject}; do not use generic claims.
- Include at least one relevant practical example. For code, set codeLanguage to exactly "${expectedLanguage || 'Pseudocode'}", use valid syntax in that language, explain its important lines, and provide the actual expected output. Never substitute JavaScript or TypeScript for another language. If the lesson is not about programming, do not invent code.
- Include 1–3 relevant common mistakes, each with the mistake, correction, and reason.
- Include at least two distinct exercises testing only concepts taught here. Supply a useful hint and a correct explained solution for each.
- End with concise revision notes and 3–5 useful revision points.
- Avoid filler, repeated paragraphs, unsupported historical claims, and placeholder advice.

Return one JSON object matching the supplied response schema exactly. Do not wrap it in Markdown.`;
}

export const TOPIC_CONTENT_SYSTEM_INSTRUCTION =
  'You are a careful subject teacher. Produce technically accurate, specific lessons adapted to the supplied learner context. Follow the requested response language and programming language exactly. Never invent resource URLs or verification claims, and do not add resource recommendations to lesson content.';
