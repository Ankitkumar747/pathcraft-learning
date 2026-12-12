import React, { createContext, useContext, useEffect, useState } from 'react';
import { useAuth } from './AuthContext';
import type { ExtractedSyllabus, RoadmapTemplate } from '../types/models';
import type { GeneratedSkillRoadmapResponse } from '../services/apiClient';

export type CreationStep = 'configure' | 'review';

export interface SkillRoadmapDraft {
  skill: string;
  skillLevel: 'Beginner' | 'Intermediate' | 'Advanced';
  learningGoal: string;
  preferredLanguage: string;
  preview: GeneratedSkillRoadmapResponse | null;
  cacheNotice: string | null;
  step: CreationStep;
}

export interface SyllabusRoadmapDraft {
  subjectName: string;
  inputMode: 'pdf' | 'text';
  syllabusText: string;
  pdfFile: File | null;
  pdfBase64: string | null;
  reviewed: ExtractedSyllabus | null;
  cacheNotice: string | null;
  step: CreationStep;
  templateToLoad: RoadmapTemplate | null;
}

interface RoadmapCreationDraftContextValue {
  skillDraft: SkillRoadmapDraft;
  setSkillDraft: React.Dispatch<React.SetStateAction<SkillRoadmapDraft>>;
  syllabusDraft: SyllabusRoadmapDraft;
  setSyllabusDraft: React.Dispatch<React.SetStateAction<SyllabusRoadmapDraft>>;
}

const RoadmapCreationDraftContext = createContext<RoadmapCreationDraftContextValue | undefined>(
  undefined
);

export function createInitialSkillRoadmapDraft(): SkillRoadmapDraft {
  return {
    skill: '',
    skillLevel: 'Beginner',
    learningGoal: '',
    preferredLanguage: 'English',
    preview: null,
    cacheNotice: null,
    step: 'configure',
  };
}

export function createInitialSyllabusRoadmapDraft(): SyllabusRoadmapDraft {
  return {
    subjectName: '',
    inputMode: 'pdf',
    syllabusText: '',
    pdfFile: null,
    pdfBase64: null,
    reviewed: null,
    cacheNotice: null,
    step: 'configure',
    templateToLoad: null,
  };
}

export function RoadmapCreationDraftProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [skillDraft, setSkillDraft] = useState(createInitialSkillRoadmapDraft);
  const [syllabusDraft, setSyllabusDraft] = useState(createInitialSyllabusRoadmapDraft);

  useEffect(() => {
    setSkillDraft(createInitialSkillRoadmapDraft());
    setSyllabusDraft(createInitialSyllabusRoadmapDraft());
  }, [user?.uid]);

  return (
    <RoadmapCreationDraftContext.Provider
      value={{ skillDraft, setSkillDraft, syllabusDraft, setSyllabusDraft }}
    >
      {children}
    </RoadmapCreationDraftContext.Provider>
  );
}

export function useRoadmapCreationDrafts() {
  const context = useContext(RoadmapCreationDraftContext);
  if (!context) {
    throw new Error('useRoadmapCreationDrafts must be used inside RoadmapCreationDraftProvider');
  }
  return context;
}
