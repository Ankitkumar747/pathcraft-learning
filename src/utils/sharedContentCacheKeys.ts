export function normalizeCacheText(value: string | undefined): string {
  return (value || '').trim().replace(/\s+/g, ' ').toLocaleLowerCase();
}

export function getSharedSkillRoadmapKey(payload: {
  skill: string;
  skillLevel: string;
  learningGoal: string;
  preferredLanguage: string;
}) {
  const learningGoal = normalizeCacheText(payload.learningGoal);
  const scope = learningGoal ? 'private' as const : 'shared' as const;
  return {
    scope,
    key: {
      skill: normalizeCacheText(payload.skill),
      skillLevel: normalizeCacheText(payload.skillLevel),
      preferredLanguage: normalizeCacheText(payload.preferredLanguage),
      ...(learningGoal ? { learningGoal } : {}),
    },
  };
}

export function getSharedSyllabusKey(payload: {
  subjectName: string;
  syllabusText?: string;
  pdfBase64?: string;
  pdfMimeType?: string;
}) {
  return {
    scope: payload.pdfBase64 ? 'private' as const : 'shared' as const,
    key: {
      subjectName: normalizeCacheText(payload.subjectName),
      syllabusText: normalizeCacheText(payload.syllabusText),
      pdfFingerprint: payload.pdfBase64 ? `${payload.pdfMimeType || 'application/pdf'}:${payload.pdfBase64}` : '',
    },
  };
}

export function getSharedTopicKey(payload: {
  roadmapMode: string;
  subjectOrSkill: string;
  topicTitle: string;
  subtopicTitle?: string;
  subtopics: string[];
  skillLevel: string;
  learningGoal: string;
  preferredLanguage: string;
  learningObjectives: string[];
}) {
  const learningGoal = normalizeCacheText(payload.learningGoal);
  return {
    scope: learningGoal ? 'private' as const : 'shared' as const,
    key: {
      roadmapMode: normalizeCacheText(payload.roadmapMode),
      subjectOrSkill: normalizeCacheText(payload.subjectOrSkill),
      topicTitle: normalizeCacheText(payload.topicTitle),
      subtopicTitle: normalizeCacheText(payload.subtopicTitle),
      subtopics: payload.subtopics.map(normalizeCacheText).sort(),
      skillLevel: normalizeCacheText(payload.skillLevel),
      preferredLanguage: normalizeCacheText(payload.preferredLanguage),
      learningObjectives: payload.learningObjectives.map(normalizeCacheText).sort(),
      ...(learningGoal ? { learningGoal } : {}),
    },
  };
}

export function getSharedResourceKey(payload: {
  subjectOrSkill: string;
  topicTitle: string;
  subtopicTitle?: string;
  subtopics: string[];
  weakConcepts?: string[];
  feedbackNote?: string;
  lastScore?: number;
  learningGoal?: string;
  skillLevel?: string;
  preferredLanguage?: string;
  learningObjectives?: string[];
  coveredConcepts?: string[];
}) {
  const personalized =
    Boolean(normalizeCacheText(payload.feedbackNote)) ||
    Boolean(normalizeCacheText(payload.learningGoal)) ||
    Boolean(payload.weakConcepts?.length) ||
    typeof payload.lastScore === 'number';
  return {
    scope: personalized ? 'private' as const : 'shared' as const,
    key: {
      subjectOrSkill: normalizeCacheText(payload.subjectOrSkill),
      topicTitle: normalizeCacheText(payload.topicTitle),
      subtopicTitle: normalizeCacheText(payload.subtopicTitle),
      subtopics: (payload.subtopics || []).map(normalizeCacheText).sort(),
      skillLevel: normalizeCacheText(payload.skillLevel),
      preferredLanguage: normalizeCacheText(payload.preferredLanguage),
      learningObjectives: (payload.learningObjectives || []).map(normalizeCacheText).sort(),
      coveredConcepts: (payload.coveredConcepts || []).map(normalizeCacheText).sort(),
      ...(payload.weakConcepts?.length
        ? { weakConcepts: payload.weakConcepts.map(normalizeCacheText).sort() }
        : {}),
      ...(typeof payload.lastScore === 'number' ? { lastScore: payload.lastScore } : {}),
      ...(normalizeCacheText(payload.feedbackNote)
        ? { feedbackNote: normalizeCacheText(payload.feedbackNote) }
        : {}),
      ...(normalizeCacheText(payload.learningGoal)
        ? { learningGoal: normalizeCacheText(payload.learningGoal) }
        : {}),
    },
  };
}
