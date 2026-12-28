import { MAX_SYLLABUS_PDF_BYTES } from './aiSecurityConfig';
import { SCHEMA_LIMITS } from '../src/firebase/schemaConstants';

export interface RequestValidationFailure {
  status: 400 | 413;
  code: 'INVALID_INPUT' | 'INVALID_PDF';
  message: string;
}

type RouteSchema =
  | 'skill-roadmap'
  | 'extract-syllabus'
  | 'topic-content'
  | 'topic-resources'
  | 'generate-assessment'
  | 'assistant'
  | 'assessment-restore'
  | 'assessment-progress'
  | 'assessment-end'
  | 'assessment-violation'
  | 'assessment-grade';

const routeSchemas: Record<string, RouteSchema> = {
  '/api/ai/skill-roadmap': 'skill-roadmap',
  '/api/ai/extract-syllabus': 'extract-syllabus',
  '/api/ai/topic-content': 'topic-content',
  '/api/ai/topic-resources': 'topic-resources',
  '/api/ai/generate-assessment': 'generate-assessment',
  '/api/ai/assistant': 'assistant',
  '/api/assessments/restore': 'assessment-restore',
  '/api/assessments/progress': 'assessment-progress',
  '/api/assessments/end': 'assessment-end',
  '/api/assessments/violation': 'assessment-violation',
  '/api/assessments/grade': 'assessment-grade',
};

const DOCUMENT_ID_PATTERN = /^[a-zA-Z0-9_-]{1,128}$/;
const ANSWER_ID_PATTERN = /^q_(?:[1-9]|10)$/;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function hasOnlyKeys(body: Record<string, unknown>, keys: string[]): boolean {
  return Object.keys(body).every((key) => keys.includes(key));
}

function isString(
  value: unknown,
  minLength: number,
  maxLength: number,
  trim = true,
): value is string {
  if (typeof value !== 'string') return false;
  const length = trim ? value.trim().length : value.length;
  return length >= minLength && length <= maxLength;
}

function isOptionalString(
  body: Record<string, unknown>,
  key: string,
  maxLength: number,
  minLength = 0,
): boolean {
  return body[key] === undefined || isString(body[key], minLength, maxLength);
}

function isStringArray(
  value: unknown,
  maxItems: number,
  maxLength: number,
  minItems = 0,
): value is string[] {
  return (
    Array.isArray(value) &&
    value.length >= minItems &&
    value.length <= maxItems &&
    value.every((item) => isString(item, 1, maxLength))
  );
}

function invalid(message = 'The request contains invalid or unsupported fields.'): RequestValidationFailure {
  return { status: 400, code: 'INVALID_INPUT', message };
}

function invalidPdf(message: string, status: 400 | 413 = 400): RequestValidationFailure {
  return { status, code: 'INVALID_PDF', message };
}

function validateAnswers(value: unknown, allowEmpty: boolean): boolean {
  if (!isRecord(value)) return false;
  const entries = Object.entries(value);
  return (
    entries.length <= 10 &&
    (allowEmpty || entries.length > 0) &&
    entries.every(
      ([key, answer]) =>
        ANSWER_ID_PATTERN.test(key) &&
        Number.isInteger(answer) &&
        typeof answer === 'number' &&
        answer >= 0 &&
        answer <= 3,
    )
  );
}

function validatePdfBase64(body: Record<string, unknown>): RequestValidationFailure | null {
  const encoded = body.pdfBase64;
  if (typeof encoded !== 'string' || encoded.length === 0) {
    return invalidPdf('A valid PDF payload is required.');
  }
  const maxEncodedLength = 4 * Math.ceil(MAX_SYLLABUS_PDF_BYTES / 3);
  if (encoded.length > maxEncodedLength) {
    return invalidPdf('PDF size must be 10 MB or less.', 413);
  }
  if (encoded.length % 4 !== 0) {
    return invalidPdf('The PDF payload is malformed.');
  }

  const bytes = Buffer.from(encoded, 'base64');
  if (bytes.toString('base64') !== encoded) {
    return invalidPdf('The PDF payload is malformed.');
  }
  if (bytes.length > MAX_SYLLABUS_PDF_BYTES) {
    return invalidPdf('PDF size must be 10 MB or less.', 413);
  }
  if (bytes.length < 5 || bytes.toString('ascii', 0, 5) !== '%PDF-') {
    return invalidPdf('The uploaded file is not a valid PDF.');
  }
  return null;
}

export function getRequestValidationFailure(
  path: string,
  value: unknown,
): RequestValidationFailure | null {
  const schema = routeSchemas[path];
  if (!schema) return null;
  if (!isRecord(value)) return invalid('A JSON object is required.');
  const body = value;

  switch (schema) {
    case 'skill-roadmap':
      return hasOnlyKeys(body, ['skill', 'skillLevel', 'learningGoal', 'preferredLanguage']) &&
        isString(body.skill, 2, 160) &&
        (body.skillLevel === undefined ||
          ['Beginner', 'Intermediate', 'Advanced'].includes(String(body.skillLevel))) &&
        isOptionalString(body, 'learningGoal', 300) &&
        isOptionalString(body, 'preferredLanguage', 60)
        ? null
        : invalid('Provide a valid skill, level, goal, and preferred language.');

    case 'extract-syllabus': {
      if (
        !hasOnlyKeys(body, ['subjectName', 'syllabusText', 'pdfBase64', 'pdfMimeType']) ||
        !isString(body.subjectName, 2, 160)
      ) {
        return invalid('Provide a valid academic subject name.');
      }

      const hasPdf = body.pdfBase64 !== undefined;
      const hasText = body.syllabusText !== undefined;
      if (hasPdf === hasText) {
        return invalidPdf('Provide either syllabus text or one PDF file.');
      }
      if (hasText) {
        return isString(body.syllabusText, 20, 35000)
          ? null
          : invalid('Syllabus text must contain 20 to 35,000 characters.');
      }
      if (body.pdfMimeType !== 'application/pdf') {
        return invalidPdf('Only PDF documents are supported.');
      }
      return validatePdfBase64(body);
    }

    case 'topic-content':
      return hasOnlyKeys(body, [
        'roadmapTitle',
        'roadmapMode',
        'subjectOrSkill',
        'topicTitle',
        'subtopicTitle',
        'subtopics',
        'learningObjectives',
        'skillLevel',
        'learningGoal',
        'preferredLanguage',
      ]) &&
        isOptionalString(body, 'roadmapTitle', SCHEMA_LIMITS.MAX_TITLE) &&
        ['skill', 'academic'].includes(String(body.roadmapMode)) &&
        isString(body.subjectOrSkill, 1, SCHEMA_LIMITS.MAX_TITLE) &&
        isString(body.topicTitle, 1, SCHEMA_LIMITS.MAX_TOPIC_TITLE) &&
        isOptionalString(body, 'subtopicTitle', 180) &&
        isStringArray(body.subtopics, SCHEMA_LIMITS.MAX_SUBTOPICS, 180) &&
        isStringArray(body.learningObjectives, SCHEMA_LIMITS.MAX_OBJECTIVES, 240) &&
        isOptionalString(body, 'skillLevel', 40) &&
        isOptionalString(body, 'learningGoal', SCHEMA_LIMITS.MAX_GOAL) &&
        isOptionalString(body, 'preferredLanguage', 60)
        ? null
        : invalid('Provide valid topic details, learner preferences, and bounded subtopic lists.');

    case 'topic-resources':
      return hasOnlyKeys(body, [
        'subjectOrSkill',
        'topicTitle',
        'subtopicTitle',
        'subtopics',
        'weakConcepts',
        'feedbackNote',
        'lastScore',
        'learningGoal',
        'skillLevel',
        'preferredLanguage',
        'learningObjectives',
        'coveredConcepts',
        'videosOnly',
        'forceRefresh',
      ]) &&
        (body.videosOnly === undefined || typeof body.videosOnly === 'boolean') &&
        (body.forceRefresh === undefined || typeof body.forceRefresh === 'boolean') &&
        isString(body.subjectOrSkill, 1, 160) &&
        isString(body.topicTitle, 1, 200) &&
        isOptionalString(body, 'subtopicTitle', 180) &&
        (body.subtopics === undefined ||
          isStringArray(body.subtopics, SCHEMA_LIMITS.MAX_SUBTOPICS, 180)) &&
        (body.weakConcepts === undefined || isStringArray(body.weakConcepts, 6, 180)) &&
        isOptionalString(body, 'feedbackNote', 300) &&
        (body.lastScore === undefined ||
          (typeof body.lastScore === 'number' &&
            Number.isFinite(body.lastScore) &&
            body.lastScore >= 0 &&
            body.lastScore <= 100)) &&
        isOptionalString(body, 'learningGoal', 400) &&
        isOptionalString(body, 'skillLevel', 40) &&
        isOptionalString(body, 'preferredLanguage', 60) &&
        (body.learningObjectives === undefined ||
          isStringArray(body.learningObjectives, 15, 240)) &&
        (body.coveredConcepts === undefined ||
          isStringArray(body.coveredConcepts, 12, 240))
        ? null
        : invalid('Provide valid topic details and bounded resource context.');

    case 'generate-assessment':
      return hasOnlyKeys(body, ['topicId', 'questionCount']) &&
        typeof body.topicId === 'string' &&
        DOCUMENT_ID_PATTERN.test(body.topicId) &&
        (body.questionCount === undefined ||
          (Number.isInteger(body.questionCount) &&
            typeof body.questionCount === 'number' &&
            body.questionCount >= 4 &&
            body.questionCount <= 10))
        ? null
        : invalid('Provide a valid topic ID and assessment question count.');

    case 'assistant': {
      if (
        !hasOnlyKeys(body, [
          'roadmapId',
          'topicId',
          'subtopicTitle',
          'message',
          'history',
        ]) ||
        typeof body.roadmapId !== 'string' ||
        !DOCUMENT_ID_PATTERN.test(body.roadmapId) ||
        typeof body.topicId !== 'string' ||
        !DOCUMENT_ID_PATTERN.test(body.topicId) ||
        !isOptionalString(body, 'subtopicTitle', 180) ||
        !isString(body.message, 1, 1500) ||
        !Array.isArray(body.history) ||
        body.history.length > 8
      ) {
        return invalid('Provide a valid question and bounded learning context.');
      }

      let contextLength = body.message.length;
      for (const item of body.history) {
        if (
          !isRecord(item) ||
          !hasOnlyKeys(item, ['role', 'text']) ||
          (item.role !== 'user' && item.role !== 'assistant') ||
          !isString(item.text, 1, 1000)
        ) {
          return invalid('Conversation history must contain up to eight valid recent messages.');
        }
        contextLength += item.text.length;
      }
      return contextLength <= 12000
        ? null
        : invalid('Conversation context exceeds the allowed size.');
    }

    case 'assessment-restore':
      return hasOnlyKeys(body, ['topicId']) &&
        typeof body.topicId === 'string' &&
        DOCUMENT_ID_PATTERN.test(body.topicId)
        ? null
        : invalid('Provide a valid topic ID.');

    case 'assessment-progress':
      return hasOnlyKeys(body, ['assessmentId', 'answers']) &&
        typeof body.assessmentId === 'string' &&
        DOCUMENT_ID_PATTERN.test(body.assessmentId) &&
        validateAnswers(body.answers, true)
        ? null
        : invalid('Assessment ID and valid answer selections are required.');

    case 'assessment-grade':
      return hasOnlyKeys(body, ['assessmentId', 'answers', 'autoSubmit']) &&
        typeof body.assessmentId === 'string' &&
        DOCUMENT_ID_PATTERN.test(body.assessmentId) &&
        (body.autoSubmit === undefined || typeof body.autoSubmit === 'boolean') &&
        validateAnswers(body.answers, true)
        ? null
        : invalid('Assessment ID and valid answer selections are required.');

    case 'assessment-end':
      return hasOnlyKeys(body, ['assessmentId']) &&
        typeof body.assessmentId === 'string' &&
        DOCUMENT_ID_PATTERN.test(body.assessmentId)
        ? null
        : invalid('Provide a valid assessment ID.');

    case 'assessment-violation':
      return hasOnlyKeys(body, ['assessmentId', 'violationId']) &&
        typeof body.assessmentId === 'string' &&
        DOCUMENT_ID_PATTERN.test(body.assessmentId) &&
        typeof body.violationId === 'string' &&
        /^[a-zA-Z0-9_-]{8,80}$/.test(body.violationId)
        ? null
        : invalid('Assessment ID and a valid violation ID are required.');
  }
}
