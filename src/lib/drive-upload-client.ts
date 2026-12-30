"use client";

export interface UploadedDriveMedia {
  driveFileId: string;
  fileName: string;
  mimeType: string;
  fileSize: number | null;
  width: number | null;
  height: number | null;
  durationMs: number | null;
  mediaType: "image" | "video";
}

/**
 * Direct Resumable Upload from Browser -> Personal Google Drive.
 * 1. Requests a single-file upload session URL from /api/drive/upload-session (server-authenticated).
 * 2. Uploads original photo/video directly via XMLHttpRequest PUT with real-time progress.
 * 3. Calls /api/drive/finalize so server sets public read permission & reads media metadata.
 */
export async function uploadFileToDrive(
  file: File,
  options: {
    memoryDate?: string;
    subfolder?: "Avatar" | "Health";
    onProgress?: (percent: number) => void;
  } = {}
): Promise<UploadedDriveMedia> {
  const mimeType = file.type || (file.name.match(/\.(mp4|mov|webm|m4v)$/i) ? "video/mp4" : "image/jpeg");

  const sessionRes = await fetch("/api/drive/upload-session", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      fileName: file.name,
      mimeType,
      fileSize: file.size,
      memoryDate: options.memoryDate,
      subfolder: options.subfolder,
    }),
  });

  if (!sessionRes.ok) {
    const err = (await sessionRes.json().catch(() => ({}))) as { error?: string };
    throw new Error(err.error || "Không thể khởi tạo phiên tải lên Google Drive.");
  }

  const { uploadUrl } = (await sessionRes.json()) as { uploadUrl: string };

  const uploadedId = await new Promise<string>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", uploadUrl, true);
    xhr.setRequestHeader("Content-Type", mimeType);

    xhr.upload.onprogress = (evt) => {
      if (evt.lengthComputable && options.onProgress) {
        const pct = Math.min(99, Math.round((evt.loaded / evt.total) * 100));
        options.onProgress(pct);
      }
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          const parsed = JSON.parse(xhr.responseText) as { id?: string };
          if (!parsed.id) {
            reject(new Error("Google Drive không trả về ID tệp sau khi tải lên."));
            return;
          }
          resolve(parsed.id);
        } catch {
          reject(new Error("Phản hồi từ Google Drive không hợp lệ."));
        }
      } else {
        reject(new Error(`Tải lên Google Drive thất bại (HTTP ${xhr.status}).`));
      }
    };

    xhr.onerror = () => {
      reject(new Error("Lỗi kết nối mạng khi tải tệp lên Google Drive."));
    };

    xhr.send(file);
  });

  const finalizeRes = await fetch("/api/drive/finalize", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ driveFileId: uploadedId }),
  });

  if (!finalizeRes.ok) {
    const err = (await finalizeRes.json().catch(() => ({}))) as { error?: string };
    throw new Error(err.error || "Tải lên xong nhưng lỗi thiết lập quyền hiển thị trên Drive.");
  }

  const meta = (await finalizeRes.json()) as {
    id: string;
    name: string;
    mimeType: string;
    size: number | null;
    width: number | null;
    height: number | null;
    durationMs: number | null;
  };

  options.onProgress?.(100);

  return {
    driveFileId: meta.id,
    fileName: meta.name || file.name,
    mimeType: meta.mimeType || mimeType,
    fileSize: meta.size ?? file.size,
    width: meta.width,
    height: meta.height,
    durationMs: meta.durationMs,
    mediaType: mimeType.startsWith("video/") ? "video" : "image",
  };
}
