import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  getSharedResourceKey,
  getSharedSkillRoadmapKey,
  getSharedSyllabusKey,
  getSharedTopicKey,
} from './sharedContentCacheKeys';

test('equivalent skill roadmaps share normalized cache keys', () => {
  const first = getSharedSkillRoadmapKey({
    skill: '  JavaScript ',
    skillLevel: ' Beginner ',
    learningGoal: '',
    preferredLanguage: ' English ',
  });
  const second = getSharedSkillRoadmapKey({
    skill: 'javascript',
    skillLevel: 'beginner',
    learningGoal: '',
    preferredLanguage: 'english',
  });
  assert.equal(first.scope, 'shared');
  assert.deepEqual(first.key, second.key);
});

test('private learning goals keep skill and topic caches user-scoped', () => {
  const skill = getSharedSkillRoadmapKey({
    skill: 'Java',
    skillLevel: 'Beginner',
    learningGoal: 'Prepare for my first interview',
    preferredLanguage: 'English',
  });
  const topic = getSharedTopicKey({
    roadmapMode: 'skill',
    subjectOrSkill: 'Java',
    topicTitle: 'Core Java',
    subtopicTitle: 'Collections',
    subtopics: ['Collections'],
    skillLevel: 'Beginner',
    learningGoal: 'Prepare for my first interview',
    preferredLanguage: 'English',
    learningObjectives: ['Use collections'],
  });
  assert.equal(skill.scope, 'private');
  assert.equal(topic.scope, 'private');
});

test('equivalent lesson contexts share by syllabus and difficulty without roadmap IDs', () => {
  const first = getSharedTopicKey({
    roadmapMode: 'skill',
    subjectOrSkill: 'Java',
    topicTitle: 'Core Java',
    subtopicTitle: 'Collections',
    subtopics: ['Collections', 'Generics'],
    skillLevel: 'Beginner',
    learningGoal: '',
    preferredLanguage: 'English',
    learningObjectives: ['Use collection APIs'],
  });
  const second = getSharedTopicKey({
    roadmapMode: 'skill',
    subjectOrSkill: 'java',
    topicTitle: 'core java',
    subtopicTitle: ' collections ',
    subtopics: ['Generics', 'Collections'],
    skillLevel: 'beginner',
    learningGoal: '',
    preferredLanguage: 'english',
    learningObjectives: ['Use collection APIs'],
  });
  assert.equal(first.scope, 'shared');
  assert.deepEqual(first.key, second.key);
});

test('syllabus extraction keys normalize subject and text', () => {
  const first = getSharedSyllabusKey({
    subjectName: '  Computer   Science ',
    syllabusText: '  Arrays and Lists  ',
  });
  const second = getSharedSyllabusKey({
    subjectName: 'computer science',
    syllabusText: 'Arrays and Lists',
  });
  assert.equal(first.scope, 'shared');
  assert.deepEqual(first.key, second.key);
});

test('PDF syllabus extraction remains private', () => {
  const pdf = getSharedSyllabusKey({
    subjectName: 'Computer Science',
    pdfBase64: 'base64-content',
  });
  assert.equal(pdf.scope, 'private');
});

test('general resources are shared while feedback-driven resources stay private', () => {
  const general = getSharedResourceKey({
    subjectOrSkill: 'Java',
    topicTitle: 'Core Java',
    subtopicTitle: 'Collections',
    subtopics: ['Collections'],
  });
  const personalized = getSharedResourceKey({
    subjectOrSkill: 'Java',
    topicTitle: 'Core Java',
    subtopicTitle: 'Collections',
    subtopics: ['Collections'],
    weakConcepts: ['Generics'],
  });
  assert.equal(general.scope, 'shared');
  assert.equal(personalized.scope, 'private');
});
