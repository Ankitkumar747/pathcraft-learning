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
