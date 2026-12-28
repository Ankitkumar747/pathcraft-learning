export type RoadmapMode = 'skill' | 'academic';
export type SkillLevel = 'Beginner' | 'Intermediate' | 'Advanced' | 'Academic';
export type TopicStatus = 'locked' | 'unlocked' | 'completed' | 'skipped';
export type SubtopicStatus = 'pending' | 'current' | 'completed';
export type ResourceType = 'youtube' | 'documentation' | 'article' | 'tutorial' | 'reference';
export type VerificationStatus = 'verified' | 'ai_suggested' | 'unable_to_verify';
export type ReportStatus = 'open' | 'reviewing' | 'resolved' | 'dismissed';

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  photoURL?: string;
  preferredLanguage?: string;
  learningGoal?: string;
  bio?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface StageOrUnitMeta {
  id: string;
  title: string;
  description?: string;
  order: number;
}

export interface Roadmap {
  id: string;
  userId: string;
  title: string;
  mode: RoadmapMode;
  subjectOrSkill: string;
  skillLevel: SkillLevel;
  learningGoal?: string;
  preferredLanguage?: string;
  syllabusFileName?: string;
  syllabusStorageUrl?: string;
  syllabusStoragePath?: string;
  deletionStatus?: 'deleting' | 'cleanup_pending';
  totalTopics: number;
  completedTopics: number;
  progressPercent: number;
  stagesOrUnits: StageOrUnitMeta[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PracticalExample {
  title: string;
  explanation: string;
  codeLanguage?: string;
  codeSnippet?: string;
  codeExplanation?: string;
  expectedOutput?: string;
  scenarioContext?: string;
  workedSteps?: string[];
}

export interface TopicLessonSection {
  title: string;
  explanation: string;
  steps?: string[];
  formula?: string;
  table?: {
    headers: string[];
    rows: string[][];
  };
}

export interface TopicLessonMistake {
  mistake: string;
  correction: string;
  explanation: string;
}

export interface TopicLesson {
  title: string;
  description: string;
  learningObjectives: string[];
  prerequisites: string[];
  sections: TopicLessonSection[];
  commonMistakes: TopicLessonMistake[];
}

export interface PracticeExercise {
  title: string;
  prompt: string;
  hint: string;
  sampleSolution: string;
}

export interface TopicContent {
  contentVersion?: number;
  lesson?: TopicLesson;
  overview: {
    curiosityHook?: string;
    introduction: string;
    detailedExplanation: string;
    importantConcepts: string[];
  };
  whyLearn: {
    importance: string;
    knowledgeProvided: string;
    goalContribution: string;
    dependentFutureTopics: string[];
    problemItSolves?: string;
    whyItWasNeeded?: string;
    whatIfMissing?: string;
  };
  realLifeApplications: {
    useCases: string[];
    industryApplications: string;
    projectExamples: string;
  };
  practicalExamples: {
    isProgramming: boolean;
    examples: PracticalExample[];
  };
  studyMaterials: {
    topicNotes: string;
    revisionPoints: string[];
  };
  practiceExercises: PracticeExercise[];
}

export interface Topic {
  id: string;
  userId: string;
  roadmapId: string;
  stageOrUnitId: string;
  stageOrUnitTitle: string;
  orderIndex: number;
  title: string;
  description?: string;
  subtopics: string[];
  prerequisites: string[];
  prerequisiteTitles?: string[];
  isPrerequisiteBridge: boolean;
  learningObjectives: string[];
  practicalTasks?: string[];
  suggestedProjects?: string[];
  status: TopicStatus;
  passingScore: number;
  bestScore: number;
  attemptsCount: number;
  passedAttemptId?: string;
  contentCached: boolean;
  content?: TopicContent;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Subtopic {
  id: string;
  userId: string;
  roadmapId: string;
  topicId: string;
  orderIndex: number;
  title: string;
  status: SubtopicStatus;
  contentCached: boolean;
  content?: TopicContent;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AssessmentQuestion {
  id: string;
  prompt: string;
  questionType: string;
  options: string[];
  conceptTag: string;
}

export interface GradedQuestionResult {
  questionId: string;
  prompt: string;
  selectedIndex: number;
  selectedText: string;
  correctIndex: number;
  correctText: string;
  isCorrect: boolean;
  explanation: string;
  conceptTag: string;
}

export interface AssessmentAttempt {
  id: string;
  userId: string;
  roadmapId: string;
  topicId: string;
  assessmentId: string;
  score: number;
  passed: boolean;
  attemptNumber: number;
  weakConcepts: string[];
  resultsSummary: GradedQuestionResult[];
  createdAt?: unknown;
}

export interface LearningProgress {
  id: string;
  userId: string;
  totalRoadmaps: number;
  totalTopics: number;
  completedTopics: number;
  totalAttempts: number;
  averageScore: number;
  lastActivityTitle?: string;
  updatedAt?: unknown;
}

export interface LearningResource {
  id: string;
  userId: string;
  roadmapId?: string;
  topicId?: string;
  subtopicId?: string;
  title: string;
  resourceType: ResourceType;
  platform: string;
  url: string;
  relevantTopic: string;
  description: string;
  verificationStatus: VerificationStatus;
  verificationDetail?: string;
  thumbnailUrl?: string;
  channelTitle?: string;
  duration?: string;
  viewCount?: number;
  likeCount?: number;
  commentCount?: number;
  publishedAt?: string;
  coveredConcepts?: string[];
  missingConcepts?: string[];
  recommendationVersion?: string;
  youtubeDataExpiresAt?: unknown;
  isCatalogItem: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ChatMessage {
  role: 'user' | 'assistant';
  text: string;
  timestamp: string;
}

export interface Conversation {
  id: string;
  userId: string;
  roadmapId: string;
  topicId: string;
  topicTitle: string;
  messages: ChatMessage[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ResourceReport {
  id: string;
  userId: string;
  reporterEmail: string;
  resourceId?: string;
  resourceTitle: string;
  resourceUrl?: string;
  topicId?: string;
  roadmapId?: string;
  reason: string;
  details?: string;
  status: ReportStatus;
  adminNotes?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CatalogTopic {
  id: string;
  title: string;
  category: string;
  skillLevel: 'Beginner' | 'Intermediate' | 'Advanced';
  prerequisites: string[];
  description: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ExtractedSyllabus {
  subjectName: string;
  units: Array<{
    id: string;
    title: string;
    description?: string;
    order?: number;
    topics: Array<{
      id: string;
      title: string;
      description: string;
      subtopics: string[];
      learningObjectives: string[];
      prerequisiteTitles?: string[];
      practicalTasks?: string[];
      suggestedProjects?: string[];
    }>;
  }>;
  prerequisiteConcepts: Array<{
    id: string;
    title: string;
    description: string;
    subtopics: string[];
    learningObjectives: string[];
    included: boolean;
    prerequisiteTitles?: string[];
    practicalTasks?: string[];
    suggestedProjects?: string[];
  }>;
}

export interface PrebuiltResourceItem {
  title: string;
  resourceType: ResourceType;
  platform: string;
  url: string;
  relevantTopic: string;
  description: string;
  verificationStatus: VerificationStatus;
}

export interface RoadmapTemplateTopic {
  id: string;
  title: string;
  description: string;
  subtopics: string[];
  prerequisiteTitles?: string[];
  isPrerequisiteBridge?: boolean;
  learningObjectives: string[];
  practicalTasks?: string[];
  suggestedProjects?: string[];
}

export interface RoadmapTemplateStage {
  id: string;
  title: string;
  description?: string;
  order: number;
  topics: RoadmapTemplateTopic[];
}

export interface RoadmapTemplate {
  id: string;
  title: string;
  mode: RoadmapMode;
  subjectOrSkill: string;
  skillLevel: SkillLevel;
  category: string;
  description: string;
  learningGoal?: string;
  preferredLanguage?: string;
  estimatedHours?: number;
  topicsCount: number;
  stagesOrUnits: RoadmapTemplateStage[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface StudyPlannerPreferences {
  availableDays: number[]; // 0=Sunday, 1=Monday, ..., 6=Saturday
  studyHoursPerDay: number; // total hours available per day
  preferredTimeSlots: string[]; // e.g., ["09:00-11:00", "14:00-16:00"]
  sessionDuration: number; // in minutes (e.g., 30, 45, 60, 90, 120)
  roadmapPriorities: Record<string, number>; // roadmapId -> priority (1=highest)
  breakDuration: number; // in minutes between sessions
  startDate: string; // ISO date string
  selectedRoadmaps: string[]; // roadmapIds included in timetable generation
  timeSlotStarts: string[]; // Start times for each time slot (HH:mm)
  timeSlotEnds: string[]; // End times for each time slot (HH:mm)
}

export interface StudySession {
  id: string;
  date?: string; // ISO date key (YYYY-MM-DD) for the scheduled local day
  roadmapId: string;
  topicId: string;
  dayOfWeek: number; // 0-6
  startTime: string; // HH:mm format
  endTime: string; // HH:mm format
  duration: number; // in minutes
  topicTitle: string;
  roadmapTitle: string;
  status: 'scheduled' | 'in-progress' | 'completed' | 'skipped';
  isCustomized?: boolean;
  completedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface StudyPlannerData {
  userId: string;
  preferences: StudyPlannerPreferences;
  sessions: StudySession[];
  weekStartDate: string; // ISO date string for the week this planner covers
  createdAt: string;
  updatedAt: string;
}

export interface StudyPlannerWeek {
  weekStartDate: string;
  weekEndDate: string;
  sessionsByDay: Record<number, StudySession[]>;
  totalHours: number;
  roadmapsCovered: string[];
}

