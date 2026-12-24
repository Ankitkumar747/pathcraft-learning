export function createCacheRequestDeduplicator() {
  const inProgressRequests = new Map<string, Promise<unknown>>();
  return {
    run<T>(key: string, operation: () => Promise<T>): Promise<T> {
      const existingRequest = inProgressRequests.get(key);
      if (existingRequest) return existingRequest as Promise<T>;
      const request = operation();
      inProgressRequests.set(key, request);
      request.then(
        () => {
          inProgressRequests.delete(key);
        },
        () => {
          inProgressRequests.delete(key);
        },
      );
      return request;
    },
  };
}

// The roadmap copy is authoritative. A reusable cache entry is a separate optimization.
export function lessonSaveNotice(
  result: { cacheHit: boolean; cacheWarning?: string },
  subtopicSaved: boolean,
): string | null {
  if (subtopicSaved) {
    return result.cacheHit ? 'Loaded saved lesson content; no AI regeneration was needed.' : null;
  }
  return result.cacheWarning
    ? 'This lesson could not be saved to your roadmap or cache. Keep this page open.'
    : 'This lesson is cached but could not be saved to your roadmap.';
}
