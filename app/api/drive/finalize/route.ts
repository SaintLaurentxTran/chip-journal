import { NextResponse } from "next/server";
import { createClient } from "@/src/utils/supabase/server";
import { finalizeUploadedFile } from "@/src/lib/google-drive";

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Bạn cần đăng nhập." }, { status: 401 });
    }

    const body = (await request.json()) as { driveFileId?: string };
    if (!body.driveFileId) {
      return NextResponse.json({ error: "Thiếu driveFileId." }, { status: 400 });
    }

    const meta = await finalizeUploadedFile(body.driveFileId);
    return NextResponse.json(meta);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Lỗi hoàn tất tệp Google Drive.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
