import { NextResponse } from "next/server";
import { createClient } from "@/src/utils/supabase/server";
import { trashDriveFile } from "@/src/lib/google-drive";

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Bạn cần đăng nhập." }, { status: 401 });
    }

    const body = (await request.json()) as { driveFileIds?: string[] };
    const ids = Array.isArray(body.driveFileIds) ? body.driveFileIds : [];

    await Promise.allSettled(ids.map((id) => trashDriveFile(id)));
    return NextResponse.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Lỗi xóa tệp trên Google Drive.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
