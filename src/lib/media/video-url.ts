const LOCAL_VIDEO_PATH_REGEX = /^\/(?:media|videos)\/[a-z0-9/_-]+\.mp4$/i;

export function extractYouTubeVideoId(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl.trim());
    const host = parsed.hostname.toLowerCase();
    if (host === 'youtu.be') {
      const id = parsed.pathname.replace(/^\/+/, '').split('/')[0] ?? '';
      return /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
    }
    if (
      host === 'www.youtube.com' ||
      host === 'youtube.com' ||
      host === 'm.youtube.com' ||
      host === 'www.youtube-nocookie.com'
    ) {
      if (parsed.pathname === '/watch') {
        const id = parsed.searchParams.get('v') ?? '';
        return /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
      }
      const segments = parsed.pathname.split('/').filter(Boolean);
      if (
        (segments[0] === 'shorts' || segments[0] === 'embed' || segments[0] === 'live') &&
        segments[1] &&
        /^[A-Za-z0-9_-]{11}$/.test(segments[1])
      ) {
        return segments[1];
      }
    }
    return null;
  } catch {
    return null;
  }
}

export function buildYouTubeNoCookieEmbedUrl(videoId: string): string {
  return `https://www.youtube-nocookie.com/embed/${videoId}?rel=0&modestbranding=1`;
}

export function isInstagramVideoUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    return host === 'www.instagram.com' || host === 'instagram.com';
  } catch {
    return false;
  }
}

export function isLocalMp4VideoUrl(rawUrl: string): boolean {
  const trimmed = rawUrl.trim();
  if (trimmed.includes('..')) return false;
  return LOCAL_VIDEO_PATH_REGEX.test(trimmed);
}

export function isValidClinicVideoUrl(rawUrl: string): boolean {
  const trimmed = rawUrl.trim();
  if (!trimmed) return false;
  return (
    Boolean(extractYouTubeVideoId(trimmed)) ||
    isInstagramVideoUrl(trimmed) ||
    isLocalMp4VideoUrl(trimmed)
  );
}
