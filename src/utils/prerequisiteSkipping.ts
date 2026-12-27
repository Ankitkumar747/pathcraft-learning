export type PrerequisiteTopicStatus = 'locked' | 'unlocked' | 'completed' | 'skipped';

export interface PrerequisiteSkipTopic {
  id: string;
  prerequisites: string[];
  status: PrerequisiteTopicStatus;
  isPrerequisiteBridge?: boolean;
}

export function getSkippablePrerequisiteTopicIds(
  roadmapMode: 'skill' | 'academic',
  topics: readonly PrerequisiteSkipTopic[],
): Set<string> {
  if (roadmapMode === 'academic') {
    return new Set(topics.filter((topic) => topic.isPrerequisiteBridge).map((topic) => topic.id));
  }

  const prerequisiteIds = new Set(topics.flatMap((topic) => topic.prerequisites));
  return new Set(topics.filter((topic) => prerequisiteIds.has(topic.id)).map((topic) => topic.id));
}

export function resolvePrerequisiteSkipUpdates(
  topics: readonly PrerequisiteSkipTopic[],
  requestedTopicIds: readonly string[],
): { skippedTopicIds: string[]; unlockedTopicIds: string[] } {
  const requested = new Set(requestedTopicIds);
  const statuses = new Map(topics.map((topic) => [topic.id, topic.status]));
  const skippedTopicIds: string[] = [];

  for (const topic of topics) {
    if (
      requested.has(topic.id) &&
      topic.status !== 'completed' &&
      topic.status !== 'skipped'
    ) {
      statuses.set(topic.id, 'skipped');
      skippedTopicIds.push(topic.id);
    }
  }

  const unlockedTopicIds = topics
    .filter((topic) =>
      topic.status === 'locked' &&
      !requested.has(topic.id) &&
      topic.prerequisites.length > 0 &&
      topic.prerequisites.every((id) => {
        const status = statuses.get(id);
        return status === 'completed' || status === 'skipped';
      })
    )
    .map((topic) => topic.id);

  return { skippedTopicIds, unlockedTopicIds };
}
