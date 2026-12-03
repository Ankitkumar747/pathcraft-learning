import type { RoadmapMode, RoadmapTemplate } from '../types/models';

export function buildStandardLearningPlan(params: {
  mode: RoadmapMode;
  subjectOrSkill: string;
  stageTitle: string;
  topic: {
    title: string;
    subtopics?: string[];
    learningObjectives?: string[];
    practicalTasks?: string[];
    suggestedProjects?: string[];
  };
}): {
  subtopics: string[];
  learningObjectives: string[];
  practicalTasks: string[];
  suggestedProjects: string[];
} {
  const topicTitle = params.topic.title.trim() || 'Core concepts';
  const subtopics = (params.topic.subtopics || []).filter((item) => item.trim());
  if (params.mode === 'skill') {
    const practiceSubtopics = [
      `Worked example: ${topicTitle}`,
      `Hands-on practice and verification: ${topicTitle}`,
      `Common pitfalls and edge cases: ${topicTitle}`,
      `Review and explain: ${topicTitle}`,
    ];
    for (const practiceSubtopic of practiceSubtopics) {
      if (subtopics.length >= 4) break;
      if (!subtopics.some((item) => item.toLowerCase() === practiceSubtopic.toLowerCase())) {
        subtopics.push(practiceSubtopic);
      }
    }
  }

  const learningObjectives = (params.topic.learningObjectives || []).filter((item) => item.trim());
  const fallbackObjectives = [
    `Explain the main concepts and terminology in ${topicTitle}.`,
    `Apply ${topicTitle} to a problem in ${params.subjectOrSkill}.`,
  ];
  for (const objective of fallbackObjectives) {
    if (learningObjectives.length >= 2) break;
    if (!learningObjectives.some((item) => item.toLowerCase() === objective.toLowerCase())) {
      learningObjectives.push(objective);
    }
  }

  const practicalTasks = (params.topic.practicalTasks || []).filter((item) => item.trim());
  if (practicalTasks.length === 0) {
    practicalTasks.push(
      params.mode === 'academic'
        ? `Solve a representative exercise involving ${topicTitle}, show the reasoning, and verify the result.`
        : `Build a focused ${topicTitle} example for ${params.subjectOrSkill} and test normal and edge cases.`,
    );
  }

  const suggestedProjects = (params.topic.suggestedProjects || []).filter((item) => item.trim());
  if (suggestedProjects.length === 0) {
    suggestedProjects.push(
      params.mode === 'academic'
        ? `Create a worked-example set or concept map for ${topicTitle} within ${params.stageTitle}.`
        : `Add ${topicTitle} as a tested feature in a progressively built ${params.subjectOrSkill} project.`,
    );
  }

  return { subtopics, learningObjectives, practicalTasks, suggestedProjects };
}

export function standardizeRoadmapTemplate(template: RoadmapTemplate): RoadmapTemplate {
  return {
    ...template,
    stagesOrUnits: template.stagesOrUnits.map((stage) => ({
      ...stage,
      description:
        stage.description ||
        `Study ${stage.title} in the context of ${template.subjectOrSkill}, building from concepts into applied practice.`,
      topics: stage.topics.map((topic) => ({
        ...topic,
        ...buildStandardLearningPlan({
          mode: template.mode,
          subjectOrSkill: template.subjectOrSkill,
          stageTitle: stage.title,
          topic,
        }),
      })),
    })),
  };
}
