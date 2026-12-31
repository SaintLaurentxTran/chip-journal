/**
 * Client-safe Google Drive URL helpers for displaying photos & videos.
 * Files are uploaded into personal Google Drive and marked "anyone with link can view".
 */

export function getDriveThumbnailUrl(fileId: string, width: number = 800): string {
  return `https://drive.google.com/thumbnail?id=${encodeURIComponent(fileId)}&sz=w${width}`;
}

export function getDriveVideoPreviewUrl(fileId: string): string {
  return `https://drive.google.com/file/d/${encodeURIComponent(fileId)}/preview`;
}

export function getDriveStreamUrl(fileId: string): string {
  return `/api/drive/stream/${encodeURIComponent(fileId)}`;
}

export function getDriveDownloadUrl(fileId: string): string {
  return `https://drive.google.com/uc?export=download&id=${encodeURIComponent(fileId)}`;
}

export function getDriveViewUrl(fileId: string): string {
  return `https://drive.google.com/file/d/${encodeURIComponent(fileId)}/view`;
}
