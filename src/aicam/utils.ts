import { VideoFormat, VideoQuality } from './types';

export function safeJsonParse<T>(value: string | null): T | null {
  if (!value) return null;
  try {
    return JSON.parse(value) as T;
  } catch {
    return null;
  }
}

export function nowId(prefix: string) {
  return `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export function downloadObjectUrl(objectUrl: string, filename: string) {
  const a = document.createElement('a');
  a.href = objectUrl;
  a.download = filename;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  a.remove();
}

export function formatMs(ms: number) {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds.toString().padStart(2, '0')}`;
}

export function qualityToConstraints(quality: VideoQuality): MediaTrackConstraints {
  switch (quality) {
    case 'low':
      return { width: { ideal: 854 }, height: { ideal: 480 } };
    case 'medium':
      return { width: { ideal: 1280 }, height: { ideal: 720 } };
    case 'high':
      return { width: { ideal: 1920 }, height: { ideal: 1080 } };
    case 'ultra':
      return { width: { ideal: 3840 }, height: { ideal: 2160 } };
    default:
      return {};
  }
}

export function preferredMimeType(format: VideoFormat): string {
  if (format === 'mp4') return 'video/mp4';
  return 'video/webm;codecs=vp9,opus';
}

