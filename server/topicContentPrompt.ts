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
- Teaching domain: ${domain}
- Approach: ${DOMAIN_GUIDANCE[domain]}
- Code language: ${expectedLanguage || 'No executable language'}
${parentObjectives.length ? `- Avoid copying these parent objectives: ${parentObjectives.join('; ')}` : ''}

Teach in this progression: WHAT the concept is, WHY it exists, HOW it works, WHERE it is used, then PRACTICE. Adapt depth to the learner level. Explain prerequisites before relying on them. Use precise, subject-specific language and examples. Every section, objective, example, hint, and solution must be written in ${learningLanguage}.

Lesson requirements:
- Focus narrowly on "${target}". Do not repeat the parent topic as the lesson or copy parent objectives.
- Keep the full lesson concise: target 250–450 words excluding code for simple topics. Allow more detail only when the concept is genuinely complex.
- WHAT: Give a short precise conceptual explanation.
- WHY: Give one combined explanation of importance, motivation and the problem it solves.
- HOW: Teach only the essential concepts and relevant mechanisms. Use at least one focused example, and include only the common mistakes that materially affect understanding.
- WHERE: Include 2–3 relevant real-world or industry applications tied to ${subject}; do not use generic claims.
- PRACTICE: Include exactly 2 focused exercises that test only concepts taught here. Give a useful hint and a correct explained solution for each.
- Key takeaways: End with 2–4 short revision points. Keep revision notes concise.
- Avoid unnecessary headings, repeated explanations, background filler, unsupported history, and extra theory that does not help this lesson.
- Give a precise title, a useful description, 2–4 measurable objectives for this lesson, and only relevant prerequisites.
- Keep the lesson to 3–6 distinct concept sections. Each section should teach one idea directly; add only steps, formulas or a small table that clarify the subject.
- For code, set codeLanguage to exactly "${expectedLanguage || 'Pseudocode'}", use valid syntax in that language, explain only the important lines, and provide the actual expected output. Never substitute JavaScript or TypeScript for another language. If the lesson is not about programming, do not invent code.

Return one JSON object matching the supplied response schema exactly. Do not wrap it in Markdown.`;
}

export const TOPIC_CONTENT_SYSTEM_INSTRUCTION =
  'You are a careful subject teacher. Produce technically accurate, specific lessons adapted to the supplied learner context. Follow the requested response language and programming language exactly. Never invent resource URLs or verification claims, and do not add resource recommendations to lesson content.';
