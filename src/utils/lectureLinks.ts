export function isYouTubeUrl(value: string): boolean {
  try {
    return /(^|\.)(youtube\.com|youtu\.be|youtube-nocookie\.com)$/i.test(new URL(value).hostname);
  } catch {
    return false;
  }
}

export function directLectureUrl(value: string): string | null {
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.username || url.password || url.port) return null;
    const host = url.hostname.replace(/^(www|m)\./, '');
    const id = host === 'youtu.be' ? url.pathname.slice(1) :
      host === 'youtube.com' ? (url.pathname === '/watch'
        ? url.searchParams.get('v')
        : url.pathname.match(/^\/(?:shorts|embed|live)\/([\w-]{11})\/?$/)?.[1]) : null;
    return id && /^[\w-]{11}$/.test(id) ? 'https://www.youtube.com/watch?v=' + id : null;
  } catch {
    return null;
  }
}

export function verifiedLectureUrl(item: {
  resourceType: string; verificationStatus?: string; url: string;
}): string | null {
  return item.resourceType === 'youtube' && item.verificationStatus === 'verified'
    ? directLectureUrl(item.url) : null;
}
