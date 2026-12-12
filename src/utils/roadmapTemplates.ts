import { generateSafeId } from '../firebase/schemaConstants';
import type { ExtractedSyllabus, RoadmapTemplate } from '../types/models';

export function getTemplateTopicCount(template: RoadmapTemplate): number {
  return template.stagesOrUnits.reduce((total, stage) => total + stage.topics.length, 0);
}

export function getTemplateSubtopicCount(template: RoadmapTemplate): number {
  return template.stagesOrUnits.reduce(
    (total, stage) =>
      total + stage.topics.reduce((topicTotal, topic) => topicTotal + topic.subtopics.length, 0),
    0
  );
}

export function mapAcademicTemplateToSyllabus(template: RoadmapTemplate): ExtractedSyllabus {
  const prerequisiteConcepts = template.stagesOrUnits.flatMap((stage) =>
    stage.topics
      .filter((topic) => topic.isPrerequisiteBridge)
      .map((topic) => ({
        id: generateSafeId('pre'),
        title: topic.title,
        description: topic.description || '',
        subtopics: topic.subtopics || [],
        learningObjectives: topic.learningObjectives || [],
        included: true,
        prerequisiteTitles: topic.prerequisiteTitles || [],
        practicalTasks: topic.practicalTasks || [],
        suggestedProjects: topic.suggestedProjects || [],
      }))
  );

  const units = template.stagesOrUnits
    .map((stage) => ({
      id: generateSafeId('unit'),
      title: stage.title,
      description: stage.description || '',
      order: stage.order,
      topics: stage.topics
        .filter((topic) => !topic.isPrerequisiteBridge)
        .map((topic) => ({
          id: generateSafeId('top'),
          title: topic.title,
          description: topic.description || '',
          subtopics: topic.subtopics || [],
          learningObjectives: topic.learningObjectives || [],
          prerequisiteTitles: topic.prerequisiteTitles || [],
          practicalTasks: topic.practicalTasks || [],
          suggestedProjects: topic.suggestedProjects || [],
        })),
    }))
    .filter((unit) => unit.topics.length > 0);

  return {
    subjectName: template.subjectOrSkill,
    units,
    prerequisiteConcepts,
  };
}
