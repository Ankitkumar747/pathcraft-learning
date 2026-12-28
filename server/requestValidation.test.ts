import assert from 'node:assert/strict';
import test from 'node:test';
import { getRequestValidationFailure } from './requestValidation';
import { MAX_SYLLABUS_PDF_BYTES } from './aiSecurityConfig';
import { SCHEMA_LIMITS } from '../src/firebase/schemaConstants';

test('topic-content accepts the roadmap schema boundaries', () => {
  const payload = {
    roadmapTitle: 'Java Roadmap',
    roadmapMode: 'skill',
    subjectOrSkill: 'Java',
    topicTitle: 'Java Fundamentals',
    subtopicTitle: 'Variables',
    subtopics: Array.from({ length: SCHEMA_LIMITS.MAX_SUBTOPICS }, (_, index) => `Subtopic ${index + 1}`),
    learningObjectives: Array.from(
      { length: SCHEMA_LIMITS.MAX_OBJECTIVES },
      (_, index) => `Objective ${index + 1}`,
    ),
    skillLevel: 'Beginner',
    learningGoal: 'A'.repeat(SCHEMA_LIMITS.MAX_GOAL),
    preferredLanguage: 'English',
  };

  assert.equal(getRequestValidationFailure('/api/ai/topic-content', payload), null);
});

test('topic-content rejects arrays beyond roadmap schema boundaries', () => {
  const base = {
    roadmapTitle: 'Java Roadmap',
    roadmapMode: 'skill',
    subjectOrSkill: 'Java',
    topicTitle: 'Java Fundamentals',
    subtopicTitle: 'Variables',
    subtopics: ['Variables'],
    learningObjectives: ['Understand variables'],
    skillLevel: 'Beginner',
    learningGoal: 'Build a practical Java application',
    preferredLanguage: 'English',
  };

  const oversizedSubtopics = {
    ...base,
    subtopics: Array.from(
      { length: SCHEMA_LIMITS.MAX_SUBTOPICS + 1 },
      (_, index) => `Subtopic ${index + 1}`,
    ),
  };
  assert.equal(
    getRequestValidationFailure('/api/ai/topic-content', oversizedSubtopics)?.code,
    'INVALID_INPUT',
  );

  const oversizedObjectives = {
    ...base,
    learningObjectives: Array.from(
      { length: SCHEMA_LIMITS.MAX_OBJECTIVES + 1 },
      (_, index) => `Objective ${index + 1}`,
    ),
  };
  assert.equal(
    getRequestValidationFailure('/api/ai/topic-content', oversizedObjectives)?.code,
    'INVALID_INPUT',
  );
});

test('topic-content rejects a learning goal beyond roadmap schema limit', () => {
  const payload = {
    roadmapTitle: 'Java Roadmap',
    roadmapMode: 'academic',
    subjectOrSkill: 'Java',
    topicTitle: 'Java Fundamentals',
    subtopics: ['Variables'],
    learningObjectives: ['Understand variables'],
    skillLevel: 'Academic',
    learningGoal: 'A'.repeat(SCHEMA_LIMITS.MAX_GOAL + 1),
    preferredLanguage: 'English',
  };

  assert.equal(getRequestValidationFailure('/api/ai/topic-content', payload)?.code, 'INVALID_INPUT');
});

test('topic-resources accepts bounded learning context fields', () => {
  const payload = {
    subjectOrSkill: 'Kotlin',
    topicTitle: 'Null Safety',
    subtopicTitle: 'Safe Call Operator',
    subtopics: ['Nullable Types', 'Safe Calls'],
    weakConcepts: ['Safe call'],
    feedbackNote: 'Use Android examples',
    lastScore: 60,
    learningGoal: 'Build Android apps',
    skillLevel: 'Beginner',
    preferredLanguage: 'English',
    learningObjectives: ['Explain safe calls'],
    coveredConcepts: ['Nullable types'],
    videosOnly: true,
    forceRefresh: true,
  };

  assert.equal(getRequestValidationFailure('/api/ai/topic-resources', payload), null);
  assert.equal(
    getRequestValidationFailure('/api/ai/topic-resources', { ...payload, forceRefresh: 'yes' })?.code,
    'INVALID_INPUT',
  );
});

test('extract-syllabus validates a maximum-size PDF without regex stack overflow', () => {
  const pdf = Buffer.alloc(MAX_SYLLABUS_PDF_BYTES);
  pdf.write('%PDF-');

  assert.equal(
    getRequestValidationFailure('/api/ai/extract-syllabus', {
      subjectName: 'Mathematics',
      pdfMimeType: 'application/pdf',
      pdfBase64: pdf.toString('base64'),
    }),
    null,
  );
});

test('assessment validation allows incomplete grading and bounds end and violation requests', () => {
  assert.equal(
    getRequestValidationFailure('/api/assessments/grade', {
      assessmentId: 'assessment1',
      answers: {},
    }),
    null,
  );
  assert.equal(
    getRequestValidationFailure('/api/assessments/grade', {
      assessmentId: 'assessment1',
      answers: { q_1: 9 },
    })?.code,
    'INVALID_INPUT',
  );
  assert.equal(
    getRequestValidationFailure('/api/assessments/grade', {
      assessmentId: 'assessment1',
      answers: { q_1: 0 },
      autoSubmit: 'true',
    })?.code,
    'INVALID_INPUT',
  );
  assert.equal(
    getRequestValidationFailure('/api/assessments/end', {
      assessmentId: 'assessment1',
    }),
    null,
  );
  assert.equal(
    getRequestValidationFailure('/api/assessments/end', {
      assessmentId: 'assessment1',
      topicId: 'topic1',
    })?.code,
    'INVALID_INPUT',
  );
  assert.equal(
    getRequestValidationFailure('/api/assessments/violation', {
      assessmentId: 'assessment1',
      violationId: 'incident_01',
    }),
    null,
  );
  assert.equal(
    getRequestValidationFailure('/api/assessments/violation', {
      assessmentId: 'assessment1',
      violationId: 'x',
    })?.code,
    'INVALID_INPUT',
  );
});
