export interface RoadmapPrerequisiteTopic {
  title: string;
  prerequisiteTitles?: string[];
}

export interface RoadmapPrerequisiteStage<T extends RoadmapPrerequisiteTopic> {
  topics: T[];
}

export interface RoadmapPrerequisiteIssue {
  topicTitle: string;
  prerequisiteTitle: string;
  reason: 'missing' | 'not-earlier' | 'ambiguous' | 'duplicate';
}

function prerequisiteKey(value: string): string {
  return value
    .normalize('NFKD')
    .replace(/\p{Diacritic}/gu, '')
    .toLocaleLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^\p{Letter}\p{Number}]+/gu, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .join(' ');
}

const commonPrerequisiteWords = new Set([
  'the',
  'and',
  'or',
  'of',
  'for',
  'with',
  'fundamentals',
  'fundamental',
  'basics',
  'basic',
  'introduction',
  'intro',
  'building',
  'build',
  'tools',
  'testing',
  'test',
  'development',
]);

function distinctivePrerequisiteWords(value: string): Set<string> {
  return new Set(
    prerequisiteKey(value)
      .split(' ')
      .filter((word) => word.length >= 3 && !commonPrerequisiteWords.has(word)),
  );
}

function resolveEarlierTopicReference<
  T extends { title: string },
>(reference: string, topics: readonly T[], topicIndex: number): T | null {
  const earlierTopics = topics
    .slice(0, topicIndex)
    .filter((topic) => prerequisiteKey(topic.title));
  const referenceKey = prerequisiteKey(reference);
  if (!referenceKey) return null;

  const exact = earlierTopics.filter(
    (topic) => prerequisiteKey(topic.title) === referenceKey,
  );
  if (exact.length === 1) return exact[0];

  const referenceWords = distinctivePrerequisiteWords(reference);
  if (referenceWords.size > 0) {
    const distinctiveMatches = earlierTopics.filter((topic) => {
      const topicWords = distinctivePrerequisiteWords(topic.title);
      return Array.from(referenceWords).every((word) => topicWords.has(word));
    });
    if (distinctiveMatches.length === 1) return distinctiveMatches[0];

    const partialMatches = earlierTopics.filter((topic) => {
      const topicWords = distinctivePrerequisiteWords(topic.title);
      return Array.from(referenceWords).some((word) => topicWords.has(word));
    });
    if (partialMatches.length === 1) return partialMatches[0];
  }

  return null;
}

export function normalizeRoadmapPrerequisites<
  T extends RoadmapPrerequisiteTopic,
  S extends RoadmapPrerequisiteStage<T>,
>(stages: readonly S[]): {
  stages: S[];
  issues: RoadmapPrerequisiteIssue[];
} {
  const flatTopics = stages.flatMap((stage) => stage.topics);
  const topicIndexesByKey = new Map<string, number[]>();

  flatTopics.forEach((topic, index) => {
    const key = prerequisiteKey(topic.title);
    if (!key) return;
    const indexes = topicIndexesByKey.get(key) || [];
    indexes.push(index);
    topicIndexesByKey.set(key, indexes);
  });

  const issues: RoadmapPrerequisiteIssue[] = [];
  const normalizedTopics = flatTopics.map((topic, topicIndex) => {
    const seenPrerequisites = new Set<string>();
    const prerequisiteTitles = (topic.prerequisiteTitles || []).map((title) => {
      const exactOrResolved = resolveEarlierTopicReference(title, flatTopics, topicIndex);
      const matchingIndexes = topicIndexesByKey.get(prerequisiteKey(title)) || [];
      let reason: RoadmapPrerequisiteIssue['reason'] | null = null;
      if (!exactOrResolved) {
        if (matchingIndexes.length > 1) {
          reason = 'ambiguous';
        } else if (matchingIndexes.length === 1 && matchingIndexes[0] >= topicIndex) {
          reason = 'not-earlier';
        } else {
          reason = 'missing';
        }
      }

      if (reason) {
        issues.push({
          topicTitle: topic.title,
          prerequisiteTitle: title,
          reason,
        });
        return title;
      }

      if (!exactOrResolved) {
        return title;
      }
      const resolvedTitle = exactOrResolved.title;
      const resolvedKey = prerequisiteKey(resolvedTitle);
      if (seenPrerequisites.has(resolvedKey)) {
        issues.push({
          topicTitle: topic.title,
          prerequisiteTitle: title,
          reason: 'duplicate',
        });
        return title;
      }
      seenPrerequisites.add(resolvedKey);
      return resolvedTitle;
    });

    return {
      ...topic,
      prerequisiteTitles,
    };
  });

  let topicIndex = 0;
  const normalizedStages = stages.map((stage) => ({
    ...stage,
    topics: stage.topics.map(() => normalizedTopics[topicIndex++]),
  }));

  return { stages: normalizedStages, issues };
}

export function describePrerequisiteIssue(issue: RoadmapPrerequisiteIssue): string {
  const reason =
    issue.reason === 'missing'
      ? 'does not match a topic in this roadmap'
      : issue.reason === 'not-earlier'
        ? 'must refer to an earlier topic'
        : issue.reason === 'ambiguous'
          ? 'matches more than one topic'
          : 'is listed more than once';
  return `Prerequisite "${issue.prerequisiteTitle}" for "${issue.topicTitle}" ${reason}. Edit it to match one earlier topic, or remove it only if it is not required.`;
}

export interface LegacyRoadmapTopic {
  id: string;
  title: string;
  orderIndex: number;
  prerequisites: string[];
  prerequisiteTitles?: string[];
}

export interface LegacyPrerequisiteResolution<T extends LegacyRoadmapTopic> {
  topics: T[];
  issues: RoadmapPrerequisiteIssue[];
  repairedCount: number;
}

export function resolveLegacyRoadmapPrerequisites<T extends LegacyRoadmapTopic>(
  sourceTopics: readonly T[],
): LegacyPrerequisiteResolution<T> {
  const topics = [...sourceTopics].sort((left, right) =>
    (left.orderIndex ?? 0) - (right.orderIndex ?? 0),
  );
  const issues: RoadmapPrerequisiteIssue[] = [];
  let repairedCount = 0;

  const resolvedTopics = topics.map((topic, topicIndex) => {
    const existingPrerequisites = Array.isArray(topic.prerequisites)
      ? topic.prerequisites.filter((id): id is string => typeof id === 'string')
      : [];
    const titleReferences = Array.isArray(topic.prerequisiteTitles)
      ? topic.prerequisiteTitles.filter((title): title is string =>
          typeof title === 'string' && prerequisiteKey(title).length > 0,
        )
      : [];
    const resolvedPrerequisites: string[] = [];

    for (let referenceIndex = 0; referenceIndex < Math.max(existingPrerequisites.length, titleReferences.length); referenceIndex += 1) {
      const existingId = existingPrerequisites[referenceIndex];
      const existingTopic =
        typeof existingId === 'string'
          ? topics
              .slice(0, topicIndex)
              .find((candidate) => candidate.id === existingId)
          : undefined;
      if (existingTopic) {
        if (!resolvedPrerequisites.includes(existingTopic.id)) {
          resolvedPrerequisites.push(existingTopic.id);
        }
        continue;
      }

      const titleReference =
        titleReferences[referenceIndex] ||
        (titleReferences.length === 1 ? titleReferences[0] : undefined);
      if (!titleReference) {
        if (existingId) {
          issues.push({
            topicTitle: topic.title,
            prerequisiteTitle: existingId,
            reason: 'missing',
          });
          resolvedPrerequisites.push(existingId);
        }
        continue;
      }

      const resolvedTopic = resolveEarlierTopicReference(titleReference, topics, topicIndex);
      if (!resolvedTopic) {
        issues.push({
          topicTitle: topic.title,
          prerequisiteTitle: titleReference,
          reason: 'missing',
        });
        if (existingId) resolvedPrerequisites.push(existingId);
        continue;
      }
      if (!resolvedPrerequisites.includes(resolvedTopic.id)) {
        resolvedPrerequisites.push(resolvedTopic.id);
        if (!existingId || existingId !== resolvedTopic.id) repairedCount += 1;
      }
    }

    return {
      ...topic,
      prerequisites: resolvedPrerequisites,
      prerequisiteTitles:
        titleReferences.length > 0
          ? titleReferences.map((title) =>
              resolveEarlierTopicReference(title, topics, topicIndex)?.title || title,
            )
          : topic.prerequisiteTitles,
    } as T;
  });

  return { topics: resolvedTopics, issues, repairedCount };
}
