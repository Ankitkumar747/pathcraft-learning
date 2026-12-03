// Synchronized with firebase-blueprint.json & firestore.rules
export const SCHEMA_LIMITS = {
  ID_PATTERN: /^[a-zA-Z0-9_-]+$/,
  MAX_ID_LENGTH: 128,
  MAX_DISPLAY_NAME: 120,
  MAX_EMAIL: 254,
  MAX_TITLE: 160,
  MAX_TOPIC_TITLE: 200,
  MAX_DESCRIPTION: 1000,
  MAX_GOAL: 400,
  MAX_BIO: 600,
  MAX_URL: 1000,
  MAX_STAGES: 25,
  MAX_TOPICS_PER_ROADMAP: 100,
  MAX_SUBTOPICS: 20,
  MAX_PREREQUISITES: 10,
  MAX_OBJECTIVES: 15,
  MAX_MESSAGES: 50,
} as const;

export function generateSafeId(prefix: string): string {
  const cleanPrefix = prefix.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 12) || 'doc';
  const rand =
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 18)
      : `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
  return `${cleanPrefix}_${rand}`;
}

export function sanitizeString(val: unknown, maxLength: number): string {
  return String(val ?? '').trim().slice(0, maxLength);
}
