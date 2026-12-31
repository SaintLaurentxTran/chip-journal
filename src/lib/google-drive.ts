import "server-only";

interface TokenCache {
  accessToken: string;
  expiresAt: number;
}

let cachedToken: TokenCache | null = null;

function requireGoogleEnv() {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const refreshToken = process.env.GOOGLE_REFRESH_TOKEN;

  if (!clientId || !clientSecret || !refreshToken) {
    throw new Error(
      "Thiếu cấu hình Google Drive OAuth2 (GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_REFRESH_TOKEN) trong biến môi trường."
    );
  }

  return { clientId, clientSecret, refreshToken };
}

export async function getGoogleAccessToken(): Promise<string> {
  if (cachedToken && Date.now() < cachedToken.expiresAt - 60_000) {
    return cachedToken.accessToken;
  }

  const { clientId, clientSecret, refreshToken } = requireGoogleEnv();

  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: refreshToken,
      grant_type: "refresh_token",
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Không thể làm mới Google access token: ${res.status} ${errText}`);
  }

  const data = (await res.json()) as { access_token: string; expires_in: number };
  cachedToken = {
    accessToken: data.access_token,
    expiresAt: Date.now() + (data.expires_in ?? 3600) * 1000,
  };

  return cachedToken.accessToken;
}

async function findOrCreateFolder(
  accessToken: string,
  folderName: string,
  parentId?: string
): Promise<string> {
  const escapedName = folderName.replace(/'/g, "\\'");
  const parentFilter = parentId ? ` and '${parentId}' in parents` : "";
  const q = `mimeType='application/vnd.google-apps.folder' and name='${escapedName}' and trashed=false${parentFilter}`;

  const searchUrl = new URL("https://www.googleapis.com/drive/v3/files");
  searchUrl.searchParams.set("q", q);
  searchUrl.searchParams.set("fields", "files(id,name)");
  searchUrl.searchParams.set("pageSize", "1");

  const searchRes = await fetch(searchUrl.toString(), {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (!searchRes.ok) {
    throw new Error(`Lỗi tìm thư mục Google Drive (${folderName}): ${searchRes.status}`);
  }

  const searchData = (await searchRes.json()) as { files?: Array<{ id: string }> };
  if (searchData.files && searchData.files.length > 0) {
    return searchData.files[0].id;
  }

  const createRes = await fetch("https://www.googleapis.com/drive/v3/files?fields=id", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      name: folderName,
      mimeType: "application/vnd.google-apps.folder",
      ...(parentId ? { parents: [parentId] } : {}),
    }),
  });

  if (!createRes.ok) {
    const errText = await createRes.text();
    throw new Error(`Lỗi tạo thư mục Google Drive (${folderName}): ${createRes.status} ${errText}`);
  }

  const created = (await createRes.json()) as { id: string };
  return created.id;
}

/**
 * Ensures folder structure: ChipJournal / YYYY / MM (or custom root folder if GOOGLE_DRIVE_ROOT_FOLDER_ID is set).
 */
export async function ensureMonthFolder(
  accessToken: string,
  dateInput?: string,
  subfolder?: "Avatar" | "Health"
): Promise<string> {
  const configuredRootId = process.env.GOOGLE_DRIVE_ROOT_FOLDER_ID?.trim();
  const rootId = configuredRootId
    ? configuredRootId
    : await findOrCreateFolder(accessToken, "ChipJournal");

  if (subfolder === "Avatar") {
    return findOrCreateFolder(accessToken, "Avatars", rootId);
  }

  if (subfolder === "Health") {
    return findOrCreateFolder(accessToken, "Health", rootId);
  }

  const d = dateInput ? new Date(dateInput) : new Date();
  const validDate = Number.isNaN(d.getTime()) ? new Date() : d;
  const yearStr = String(validDate.getFullYear());
  const monthStr = String(validDate.getMonth() + 1).padStart(2, "0");

  const yearFolderId = await findOrCreateFolder(accessToken, yearStr, rootId);
  return findOrCreateFolder(accessToken, monthStr, yearFolderId);
}

export async function createResumableUploadSession(params: {
  fileName: string;
  mimeType: string;
  fileSize?: number;
  memoryDate?: string;
  origin: string;
  subfolder?: "Avatar" | "Health";
}): Promise<{ uploadUrl: string }> {
  const accessToken = await getGoogleAccessToken();
  const folderId = await ensureMonthFolder(accessToken, params.memoryDate, params.subfolder);

  const headers: Record<string, string> = {
    Authorization: `Bearer ${accessToken}`,
    "Content-Type": "application/json; charset=UTF-8",
    "X-Upload-Content-Type": params.mimeType,
    Origin: params.origin,
  };

  if (params.fileSize && params.fileSize > 0) {
    headers["X-Upload-Content-Length"] = String(params.fileSize);
  }

  const res = await fetch(
    "https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&fields=id,name,mimeType,size",
    {
      method: "POST",
      headers,
      body: JSON.stringify({
        name: params.fileName,
        parents: [folderId],
      }),
    }
  );

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Không thể tạo phiên upload Google Drive: ${res.status} ${errText}`);
  }

  const uploadUrl = res.headers.get("location");
  if (!uploadUrl) {
    throw new Error("Google Drive không trả về Location header cho resumable upload.");
  }

  return { uploadUrl };
}

export interface DriveFileMeta {
  id: string;
  name: string;
  mimeType: string;
  size: number | null;
  width: number | null;
  height: number | null;
  durationMs: number | null;
}

export async function finalizeUploadedFile(driveFileId: string): Promise<DriveFileMeta> {
  const accessToken = await getGoogleAccessToken();

  // Set public read permission ("anyone with the link can view")
  const permRes = await fetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(driveFileId)}/permissions`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        role: "reader",
        type: "anyone",
      }),
    }
  );

  if (!permRes.ok) {
    const errText = await permRes.text();
    throw new Error(`Không thể mở quyền xem công khai trên Google Drive: ${permRes.status} ${errText}`);
  }

  // Fetch file metadata (dimensions, duration, size)
  const metaUrl = new URL(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(driveFileId)}`
  );
  metaUrl.searchParams.set(
    "fields",
    "id,name,mimeType,size,imageMediaMetadata(width,height),videoMediaMetadata(width,height,durationMillis)"
  );

  const metaRes = await fetch(metaUrl.toString(), {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (!metaRes.ok) {
    const errText = await metaRes.text();
    throw new Error(`Không thể đọc metadata file từ Google Drive: ${metaRes.status} ${errText}`);
  }

  const meta = (await metaRes.json()) as {
    id: string;
    name: string;
    mimeType: string;
    size?: string;
    imageMediaMetadata?: { width?: number; height?: number };
    videoMediaMetadata?: { width?: number; height?: number; durationMillis?: string };
  };

  return {
    id: meta.id,
    name: meta.name,
    mimeType: meta.mimeType,
    size: meta.size ? Number(meta.size) : null,
    width: meta.imageMediaMetadata?.width ?? meta.videoMediaMetadata?.width ?? null,
    height: meta.imageMediaMetadata?.height ?? meta.videoMediaMetadata?.height ?? null,
    durationMs: meta.videoMediaMetadata?.durationMillis
      ? Number(meta.videoMediaMetadata.durationMillis)
      : null,
  };
}

/**
 * Moves a file to Google Drive Trash (safer than permanent delete so precious memories can be recovered).
 */
export async function trashDriveFile(driveFileId: string): Promise<void> {
  const accessToken = await getGoogleAccessToken();

  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(driveFileId)}`,
    {
      method: "PATCH",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ trashed: true }),
    }
  );

  if (!res.ok && res.status !== 404) {
    const errText = await res.text();
    throw new Error(`Không thể chuyển file vào thùng rác Google Drive: ${res.status} ${errText}`);
  }
}

interface StreamMetaCacheEntry {
  size: number;
  mimeType: string;
  name: string;
  expiresAt: number;
}

const streamMetaCache = new Map<string, StreamMetaCacheEntry>();
const STREAM_META_TTL_MS = 10 * 60 * 1000;

export async function getDriveFileStreamMeta(
  driveFileId: string
): Promise<{ size: number; mimeType: string; name: string }> {
  const cached = streamMetaCache.get(driveFileId);
  if (cached && Date.now() < cached.expiresAt) {
    return { size: cached.size, mimeType: cached.mimeType, name: cached.name };
  }

  const accessToken = await getGoogleAccessToken();
  const url = new URL(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(driveFileId)}`
  );
  url.searchParams.set("fields", "id,name,mimeType,size");

  const res = await fetch(url.toString(), {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (!res.ok) {
    throw new Error(`Không tìm thấy tệp trên Google Drive (${res.status})`);
  }

  const data = (await res.json()) as {
    name?: string;
    mimeType?: string;
    size?: string;
  };

  const size = data.size ? Number(data.size) : 0;
  if (!size || size <= 0) {
    throw new Error("Tệp trên Google Drive không có dung lượng hợp lệ để stream.");
  }

  const entry: StreamMetaCacheEntry = {
    size,
    mimeType: data.mimeType || "video/mp4",
    name: data.name || "video.mp4",
    expiresAt: Date.now() + STREAM_META_TTL_MS,
  };

  streamMetaCache.set(driveFileId, entry);
  return { size: entry.size, mimeType: entry.mimeType, name: entry.name };
}

export async function fetchDriveFileRange(
  driveFileId: string,
  start: number,
  end: number
): Promise<Response> {
  const accessToken = await getGoogleAccessToken();

  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(driveFileId)}?alt=media`,
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Range: `bytes=${start}-${end}`,
      },
    }
  );

  if (!res.ok && res.status !== 206) {
    throw new Error(`Google Drive trả về lỗi khi stream (${res.status})`);
  }

  return res;
}
