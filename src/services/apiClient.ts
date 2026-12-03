import { auth } from '../firebase/config';

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');

async function getAuthHeaders(): Promise<Record<string, string>> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Please sign in to use AI features.');
  }
  const token = await user.getIdToken();
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  };
}

async function postJson<TResponse>(url: string, body: unknown): Promise<TResponse> {
  const headers = await getAuthHeaders();
  const resp = await fetch(`${API_BASE_URL}${url}`, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    throw new Error((data as { error?: string }).error || `Request failed (${resp.status})`);
  }
  return data as TResponse;
}

export interface GeneratedSkillRoadmapResponse {
  title: string;
  stages: Array<{
    title: string;
    description: string;
    topics: Array<{
      title: string;
      description: string;
      subtopics: string[];
      learningObjectives: string[];
      practicalTasks: string[];
      suggestedProjects: string[];
      prerequisiteTopicTitles: string[];
    }>;
  }>;
}

export interface ExtractedSyllabusResponse {
  subjectName: string;
  units: Array<{
    title: string;
    topics: Array<{
      title: string;
      description: string;
      subtopics: string[];
      learningObjectives: string[];
    }>;
  }>;
  prerequisiteConcepts: Array<{
    title: string;
    description: string;
    subtopics: string[];
    learningObjectives: string[];
  }>;
}

export const apiClient = {
  generateSkillRoadmap(payload: {
    skill: string;
    skillLevel: string;
    learningGoal: string;
    preferredLanguage: string;
  }) {
    return postJson<GeneratedSkillRoadmapResponse>('/api/ai/skill-roadmap', payload);
  },

  extractSyllabus(payload: {
    subjectName: string;
    syllabusText?: string;
    pdfBase64?: string;
    pdfMimeType?: string;
  }) {
    return postJson<ExtractedSyllabusResponse>('/api/ai/extract-syllabus', payload);
  },

  generateTopicContent(payload: {
    roadmapTitle: string;
    roadmapMode: string;
    subjectOrSkill: string;
    topicTitle: string;
    subtopicTitle?: string;
    subtopics: string[];
    learningObjectives: string[];
  }) {
    return postJson('/api/ai/topic-content', payload);
  },

  recommendTopicResources(payload: {
    subjectOrSkill: string;
    topicTitle: string;
    subtopicTitle?: string;
    subtopics: string[];
    weakConcepts?: string[];
    feedbackNote?: string;
    lastScore?: number;
  }) {
    return postJson<{
      resources: Array<{
        title: string;
        resourceType: 'youtube' | 'documentation' | 'article' | 'tutorial' | 'reference';
        platform: string;
        url: string;
        relevantTopic: string;
        description: string;
        verificationStatus: 'verified' | 'ai_suggested' | 'unable_to_verify';
      }>;
    }>('/api/ai/topic-resources', payload);
  },

  generateAssessment(payload: {
    topicId: string;
    topicTitle: string;
    subtopics: string[];
    learningObjectives: string[];
    passingScore: number;
    questionCount?: number;
  }) {
    return postJson<{
      assessmentId: string;
      passingScore: number;
      questions: Array<{
        id: string;
        prompt: string;
        questionType: string;
        options: string[];
        conceptTag: string;
      }>;
      answerToken: string;
    }>('/api/ai/generate-assessment', payload);
  },

  gradeAssessment(payload: {
    assessmentId: string;
    topicId: string;
    answerToken: string;
    answers: Record<string, number>;
  }) {
    return postJson<{
      assessmentId: string;
      topicId: string;
      score: number;
      passingScore: number;
      passed: boolean;
      correctCount: number;
      totalQuestions: number;
      weakConcepts: string[];
      resultsSummary: Array<{
        questionId: string;
        prompt: string;
        selectedIndex: number;
        selectedText: string;
        correctIndex: number;
        correctText: string;
        isCorrect: boolean;
        explanation: string;
        conceptTag: string;
      }>;
    }>('/api/assessments/grade', payload);
  },

  askAssistant(payload: {
    roadmapTitle: string;
    roadmapMode: string;
    topicTitle: string;
    subtopicTitle?: string;
    subtopics: string[];
    topicContext: string;
    message: string;
    history: Array<{ role: 'user' | 'assistant'; text: string }>;
  }) {
    return postJson<{ reply: string }>('/api/ai/assistant', payload);
  },
};
