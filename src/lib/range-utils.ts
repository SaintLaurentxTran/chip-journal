export const DEFAULT_VIDEO_CHUNK_BYTES = Math.floor(2.5 * 1024 * 1024); // 2.5 MB (safe under Vercel 4.5MB limit, fast startup)

export type ParsedByteRange =
  | {
      valid: true;
      start: number;
      end: number;
      status: 200 | 206;
    }
  | {
      valid: false;
    };

/**
 * Parses an HTTP `Range` header against a known `fileSize` and caps each response
 * to `maxChunkBytes` so serverless streaming starts quickly and never hits payload limits.
 */
export function parseByteRange(
  rangeHeader: string | null,
  fileSize: number,
  maxChunkBytes: number = DEFAULT_VIDEO_CHUNK_BYTES
): ParsedByteRange {
  if (!Number.isFinite(fileSize) || fileSize <= 0) {
    return { valid: false };
  }

  // No Range header: return full file if small, otherwise first chunk as 206
  if (!rangeHeader) {
    if (fileSize <= maxChunkBytes) {
      return { valid: true, start: 0, end: fileSize - 1, status: 200 };
    }
    return {
      valid: true,
      start: 0,
      end: Math.min(fileSize - 1, maxChunkBytes - 1),
      status: 206,
    };
  }

  const match = /^bytes=(\d*)-(\d*)$/i.exec(rangeHeader.trim());
  if (!match) {
    return { valid: false };
  }

  const [, startStr, endStr] = match;

  if (startStr === "" && endStr === "") {
    return { valid: false };
  }

  let start: number;
  let requestedEnd: number;

  if (startStr === "") {
    // Suffix range: bytes=-500 (last 500 bytes)
    const suffixLength = Number(endStr);
    if (!Number.isFinite(suffixLength) || suffixLength <= 0) {
      return { valid: false };
    }
    start = Math.max(0, fileSize - suffixLength);
    requestedEnd = fileSize - 1;
  } else {
    start = Number(startStr);
    if (!Number.isFinite(start) || start < 0 || start >= fileSize) {
      return { valid: false };
    }
    if (endStr === "") {
      // Open-ended range: bytes=0-
      requestedEnd = fileSize - 1;
    } else {
      requestedEnd = Number(endStr);
      if (!Number.isFinite(requestedEnd) || requestedEnd < start) {
        return { valid: false };
      }
      requestedEnd = Math.min(requestedEnd, fileSize - 1);
    }
  }

  const cappedEnd = Math.min(requestedEnd, start + maxChunkBytes - 1, fileSize - 1);

  return {
    valid: true,
    start,
    end: cappedEnd,
    status: 206,
  };
}
