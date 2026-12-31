import { NextResponse } from "next/server";
import { io } from "next/cache";
import { createPublicClient } from "@/src/utils/supabase/public";
import {
  fetchDriveFileRange,
  getDriveFileStreamMeta,
} from "@/src/lib/google-drive";
import {
  DEFAULT_VIDEO_CHUNK_BYTES,
  parseByteRange,
} from "@/src/lib/range-utils";

const ALLOWED_ID_CACHE = new Map<string, number>();
const ALLOWLIST_TTL_MS = 10 * 60 * 1000;

async function isRegisteredAppMedia(fileId: string): Promise<boolean> {
  const cachedExpiry = ALLOWED_ID_CACHE.get(fileId);
  if (cachedExpiry && Date.now() < cachedExpiry) {
    return true;
  }

  const supabase = createPublicClient();

  const { data: postMediaRow } = await supabase
    .from("post_media")
    .select("drive_file_id")
    .eq("drive_file_id", fileId)
    .limit(1)
    .maybeSingle();

  if (postMediaRow) {
    ALLOWED_ID_CACHE.set(fileId, Date.now() + ALLOWLIST_TTL_MS);
    return true;
  }

  // Also allow vet visit video/image attachments stored in jsonb
  const { data: vetRows } = await supabase
    .from("vet_visits")
    .select("id")
    .contains("attachments", [{ drive_file_id: fileId }])
    .limit(1);

  if (vetRows && vetRows.length > 0) {
    ALLOWED_ID_CACHE.set(fileId, Date.now() + ALLOWLIST_TTL_MS);
    return true;
  }

  return false;
}

function isValidDriveId(fileId: string): boolean {
  return /^[a-zA-Z0-9_-]{10,120}$/.test(fileId);
}

export async function HEAD(
  _request: Request,
  context: { params: Promise<{ fileId: string }> }
) {
  await io();
  const { fileId } = await context.params;

  if (!isValidDriveId(fileId)) {
    return new NextResponse(null, { status: 400 });
  }

  const allowed = await isRegisteredAppMedia(fileId);
  if (!allowed) {
    return new NextResponse(null, { status: 404 });
  }

  try {
    const meta = await getDriveFileStreamMeta(fileId);
    return new NextResponse(null, {
      status: 200,
      headers: {
        "Content-Type": meta.mimeType,
        "Content-Length": String(meta.size),
        "Accept-Ranges": "bytes",
        "Cache-Control": "public, max-age=3600, s-maxage=86400",
      },
    });
  } catch {
    return new NextResponse(null, { status: 404 });
  }
}

export async function GET(
  request: Request,
  context: { params: Promise<{ fileId: string }> }
) {
  await io();
  const { fileId } = await context.params;

  if (!isValidDriveId(fileId)) {
    return NextResponse.json({ error: "Mã tệp không hợp lệ." }, { status: 400 });
  }

  const allowed = await isRegisteredAppMedia(fileId);
  if (!allowed) {
    return NextResponse.json({ error: "Không tìm thấy tệp media." }, { status: 404 });
  }

  try {
    const meta = await getDriveFileStreamMeta(fileId);
    const rangeHeader = request.headers.get("range");
    const parsed = parseByteRange(rangeHeader, meta.size, DEFAULT_VIDEO_CHUNK_BYTES);

    if (!parsed.valid) {
      return new NextResponse(null, {
        status: 416,
        headers: {
          "Content-Range": `bytes */${meta.size}`,
          "Accept-Ranges": "bytes",
        },
      });
    }

    const driveRes = await fetchDriveFileRange(fileId, parsed.start, parsed.end);
    const contentLength = parsed.end - parsed.start + 1;

    const headers = new Headers({
      "Content-Type": meta.mimeType,
      "Content-Length": String(contentLength),
      "Accept-Ranges": "bytes",
      "Cache-Control": "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800",
      Vary: "Range",
    });

    if (parsed.status === 206) {
      headers.set("Content-Range", `bytes ${parsed.start}-${parsed.end}/${meta.size}`);
    }

    return new NextResponse(driveRes.body, {
      status: parsed.status,
      headers,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Lỗi phát video.";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
