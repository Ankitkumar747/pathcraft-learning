import type { AssessmentAttempt, Roadmap, Subtopic, Topic } from '../types/models';

export type RoadmapSortOption =
  | 'recent'
  | 'newest'
  | 'oldest'
  | 'title'
  | 'progress-high'
  | 'progress-low';

export type RoadmapLearningStatus = 'not-started' | 'in-progress' | 'completed';

export interface ContinueRoadmapSelection {
  roadmap: Roadmap;
  topic: Topic | null;
}

export function getTimestampMillis(value: unknown): number {
  let timestamp: number | null = null;
  if (value instanceof Date) {
    timestamp = value.getTime();
  } else if (typeof value === 'string' || typeof value === 'number') {
    timestamp = new Date(value).getTime();
  } else if (typeof value === 'object' && value !== null) {
    if ('toMillis' in value && typeof value.toMillis === 'function') {
      const millis: unknown = value.toMillis();
      if (typeof millis === 'number' && Number.isFinite(millis)) timestamp = millis;
    }

    if (timestamp === null && 'toDate' in value && typeof value.toDate === 'function') {
      const date: unknown = value.toDate();
      if (date instanceof Date) timestamp = date.getTime();
    }

    if (timestamp === null) {
      const seconds = 'seconds' in value ? value.seconds : '_seconds' in value ? value._seconds : null;
      const nanoseconds =
        'nanoseconds' in value
          ? value.nanoseconds
          : '_nanoseconds' in value
            ? value._nanoseconds
            : 0;
      if (typeof seconds === 'number' && Number.isFinite(seconds)) {
        timestamp =
          seconds * 1000 +
          (typeof nanoseconds === 'number' && Number.isFinite(nanoseconds)
            ? nanoseconds / 1_000_000
            : 0);
      }
    }
  }
  return timestamp !== null && Number.isFinite(timestamp) ? timestamp : 0;
}

export function getRoadmapActivityTimes(
  attempts: AssessmentAttempt[],
  subtopics: Subtopic[]
): Map<string, number> {
  const activityByRoadmap = new Map<string, number>();
  const recordActivity = (roadmapId: string, timestamp: number) => {
    if (timestamp > 0 && timestamp > (activityByRoadmap.get(roadmapId) || 0)) {
      activityByRoadmap.set(roadmapId, timestamp);
    }
  };

  attempts.forEach((attempt) => {
    recordActivity(attempt.roadmapId, getTimestampMillis(attempt.createdAt));
  });
  subtopics.forEach((subtopic) => {
    if (subtopic.status !== 'current' && subtopic.status !== 'completed') return;
    const updatedAt = getTimestampMillis(subtopic.updatedAt);
    const createdAt = getTimestampMillis(subtopic.createdAt);
    if (updatedAt > createdAt) recordActivity(subtopic.roadmapId, updatedAt);
  });

  return activityByRoadmap;
}

export function getRoadmapLearningStatus(
  roadmap: Roadmap,
  activityByRoadmap: Map<string, number>
): RoadmapLearningStatus {
  if (
    roadmap.progressPercent >= 100 ||
    (roadmap.totalTopics > 0 && roadmap.completedTopics >= roadmap.totalTopics)
  ) {
    return 'completed';
  }
  if (
    activityByRoadmap.has(roadmap.id) ||
    roadmap.completedTopics > 0 ||
    roadmap.progressPercent > 0
  ) {
    return 'in-progress';
  }
  return 'not-started';
}

export function getAvailableLearningTopic(
  roadmapId: string,
  topics: Topic[],
  subtopics: Subtopic[]
): Topic | null {
  const availableTopics = topics
    .filter((topic) => topic.roadmapId === roadmapId && topic.status === 'unlocked')
    .sort((a, b) => a.orderIndex - b.orderIndex);

  const activeTopic = availableTopics
    .map((topic) => {
      const currentSubtopic = subtopics
        .filter((subtopic) => subtopic.topicId === topic.id && subtopic.status === 'current')
        .sort(
          (a, b) =>
            getTimestampMillis(b.updatedAt) - getTimestampMillis(a.updatedAt) ||
            a.orderIndex - b.orderIndex
        )[0];
      return {
        topic,
        activityTime:
          currentSubtopic &&
          getTimestampMillis(currentSubtopic.updatedAt) > getTimestampMillis(currentSubtopic.createdAt)
            ? getTimestampMillis(currentSubtopic.updatedAt)
            : 0,
      };
    })
    .filter((item) => item.activityTime > 0)
    .sort(
      (a, b) =>
        b.activityTime - a.activityTime || a.topic.orderIndex - b.topic.orderIndex
    )[0];

  return activeTopic?.topic || availableTopics[0] || null;
}

function getCreatedAt(roadmap: Roadmap): number {
  return getTimestampMillis(roadmap.createdAt);
}

function compareByRecentActivity(
  a: Roadmap,
  b: Roadmap,
  activityByRoadmap: Map<string, number>
): number {
  const aActivity = activityByRoadmap.get(a.id);
  const bActivity = activityByRoadmap.get(b.id);
  if (aActivity && bActivity && aActivity !== bActivity) return bActivity - aActivity;
  if (aActivity) return -1;
  if (bActivity) return 1;
  return getCreatedAt(b) - getCreatedAt(a) || a.title.localeCompare(b.title);
}

function compareByCreation(a: Roadmap, b: Roadmap, direction: 'newest' | 'oldest'): number {
  const aCreated = getCreatedAt(a);
  const bCreated = getCreatedAt(b);
  if (aCreated === 0 && bCreated !== 0) return 1;
  if (bCreated === 0 && aCreated !== 0) return -1;
  return direction === 'newest'
    ? bCreated - aCreated || a.title.localeCompare(b.title)
    : aCreated - bCreated || a.title.localeCompare(b.title);
}

export function sortRoadmapsByRecentActivity(
  roadmaps: Roadmap[],
  activityByRoadmap: Map<string, number>
): Roadmap[] {
  return [...roadmaps].sort((a, b) => {
    const aCreated = getCreatedAt(a);
    const bCreated = getCreatedAt(b);
    const aRecentActivity = Math.max(aCreated, activityByRoadmap.get(a.id) || 0);
    const bRecentActivity = Math.max(bCreated, activityByRoadmap.get(b.id) || 0);

    return (
      bRecentActivity - aRecentActivity ||
      bCreated - aCreated ||
      a.title.localeCompare(b.title) ||
      a.id.localeCompare(b.id)
    );
  });
}

export function sortRoadmaps(
  roadmaps: Roadmap[],
  sort: RoadmapSortOption,
  activityByRoadmap: Map<string, number>
): Roadmap[] {
  return [...roadmaps].sort((a, b) => {
    if (sort === 'recent') return compareByRecentActivity(a, b, activityByRoadmap);
    if (sort === 'newest' || sort === 'oldest') return compareByCreation(a, b, sort);
    if (sort === 'title') return a.title.localeCompare(b.title);
    const progressDifference = (a.progressPercent || 0) - (b.progressPercent || 0);
    return sort === 'progress-high'
      ? progressDifference * -1 || a.title.localeCompare(b.title)
      : progressDifference || a.title.localeCompare(b.title);
  });
}

export function selectContinueRoadmap(
  roadmaps: Roadmap[],
  topics: Topic[],
  subtopics: Subtopic[],
  activityByRoadmap: Map<string, number>
): ContinueRoadmapSelection | null {
  const incompleteWithTopic = roadmaps
    .filter((roadmap) => getRoadmapLearningStatus(roadmap, activityByRoadmap) !== 'completed')
    .map((roadmap) => ({
      roadmap,
      topic: getAvailableLearningTopic(roadmap.id, topics, subtopics),
    }))
    .filter((item): item is ContinueRoadmapSelection => item.topic !== null);

  const recentlyStudied = incompleteWithTopic
    .filter((item) => activityByRoadmap.has(item.roadmap.id))
    .sort((a, b) => compareByRecentActivity(a.roadmap, b.roadmap, activityByRoadmap))[0];
  if (recentlyStudied) return recentlyStudied;

  const started = incompleteWithTopic
    .filter(
      (item) => getRoadmapLearningStatus(item.roadmap, activityByRoadmap) === 'in-progress'
    )
    .sort((a, b) => compareByRecentActivity(a.roadmap, b.roadmap, activityByRoadmap))[0];
  if (started) return started;

  const notStarted = incompleteWithTopic
    .filter(
      (item) => getRoadmapLearningStatus(item.roadmap, activityByRoadmap) === 'not-started'
    )
    .sort((a, b) => getCreatedAt(b.roadmap) - getCreatedAt(a.roadmap))[0];
  if (notStarted) return notStarted;

  const completed = sortRoadmaps(
    roadmaps.filter(
      (roadmap) => getRoadmapLearningStatus(roadmap, activityByRoadmap) === 'completed'
    ),
    'recent',
    activityByRoadmap
  )[0];
  if (completed) return { roadmap: completed, topic: null };

  const fallback = sortRoadmaps(roadmaps, 'recent', activityByRoadmap)[0];
  return fallback ? {
    roadmap: fallback,
    topic: getAvailableLearningTopic(fallback.id, topics, subtopics),
  } : null;
}

export function getRoadmapMetadata(roadmap: Roadmap, topics: Topic[]): string {
  if (roadmap.mode === 'skill') {
    const topicCount = roadmap.totalTopics;
    return `${roadmap.skillLevel} · ${roadmap.stagesOrUnits.length} ${
      roadmap.stagesOrUnits.length === 1 ? 'stage' : 'stages'
    } · ${topicCount} ${topicCount === 1 ? 'topic' : 'topics'}`;
  }

  const roadmapTopics = topics.filter((topic) => topic.roadmapId === roadmap.id);
  const isBridgeStage = (title: string) =>
    /prerequisite.*bridge|bridge.*prerequisite/i.test(title);
  const bridgeTopics = roadmapTopics.filter((topic) => topic.isPrerequisiteBridge);
  const originalTopics = roadmapTopics.filter((topic) => !topic.isPrerequisiteBridge);
  const originalStageIds = new Set(originalTopics.map((topic) => topic.stageOrUnitId));
  const titledBridgeStageIds = new Set(
    roadmap.stagesOrUnits
      .filter((stage) => isBridgeStage(stage.title))
      .map((stage) => stage.id)
  );
  const bridgeStageIds = new Set([
    ...bridgeTopics.map((topic) => topic.stageOrUnitId),
    ...titledBridgeStageIds,
  ]);
  const hasTopicData = roadmapTopics.length > 0;
  const unitCount = hasTopicData
    ? originalStageIds.size
    : roadmap.stagesOrUnits.filter(
        (stage) => !titledBridgeStageIds.has(stage.id) && !isBridgeStage(stage.title)
      ).length;
  const hasBridge = bridgeStageIds.size > 0;

  if (hasBridge) {
    if (!hasTopicData) {
      const bridgeUnitCount = titledBridgeStageIds.size;
      return `Syllabus: ${unitCount} ${
        unitCount === 1 ? 'unit' : 'units'
      } · ${roadmap.totalTopics} total topics · Bridge: ${bridgeUnitCount} ${
        bridgeUnitCount === 1 ? 'unit' : 'units'
      }, topic count unavailable · progress includes both`;
    }

    const bridgeUnitCount = bridgeStageIds.size;
    return `Syllabus: ${unitCount} ${
      unitCount === 1 ? 'unit' : 'units'
    } · ${originalTopics.length} ${
      originalTopics.length === 1 ? 'topic' : 'topics'
    } · Bridge: ${bridgeUnitCount} ${
      bridgeUnitCount === 1 ? 'unit' : 'units'
    } · ${bridgeTopics.length} ${
      bridgeTopics.length === 1 ? 'topic' : 'topics'
    } · progress includes both`;
  }

  const topicCount = hasTopicData ? originalTopics.length : roadmap.totalTopics;
  return `${unitCount} syllabus ${unitCount === 1 ? 'unit' : 'units'} · ${topicCount} syllabus ${
    topicCount === 1 ? 'topic' : 'topics'
  }`;
}
