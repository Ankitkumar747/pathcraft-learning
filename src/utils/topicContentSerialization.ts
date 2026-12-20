import type { TopicContent } from '../types/models';

export interface SerializedTopicTableRow {
  cells: string[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function serializeTopicContentForFirestore(content: TopicContent): TopicContent {
  const serialized = structuredClone(content) as TopicContent;
  const sections = serialized.lesson?.sections;
  if (!sections) return serialized;

  for (const section of sections) {
    if (!section.table) continue;
    section.table.rows = section.table.rows.map((row) =>
      ({ cells: row.map((cell) => String(cell ?? '')) } as unknown as string[])
    );
  }
  return serialized;
}

export function deserializeTopicContentFromFirestore(value: unknown): TopicContent | undefined {
  if (!isRecord(value)) return undefined;
  const deserialized = structuredClone(value) as Record<string, unknown>;
  const lesson = deserialized.lesson;
  if (!isRecord(lesson) || !Array.isArray(lesson.sections)) {
    return deserialized as unknown as TopicContent;
  }

  for (const section of lesson.sections) {
    if (!isRecord(section) || !isRecord(section.table) || !Array.isArray(section.table.rows)) continue;
    section.table.rows = section.table.rows.map((row) => {
      if (Array.isArray(row)) return row.map((cell) => String(cell ?? ''));
      if (isRecord(row) && Array.isArray(row.cells)) {
        return row.cells.map((cell) => String(cell ?? ''));
      }
      return [];
    });
  }

  return deserialized as unknown as TopicContent;
}
