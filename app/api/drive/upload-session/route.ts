import { NextResponse } from "next/server";
import { createClient } from "@/src/utils/supabase/server";
import { createResumableUploadSession } from "@/src/lib/google-drive";

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Bạn cần đăng nhập để tải lên tệp." }, { status: 401 });
    }

    const body = (await request.json()) as {
      fileName?: string;
      mimeType?: string;
      fileSize?: number;
      memoryDate?: string;
      subfolder?: "Avatar" | "Health";
    };

    if (!body.fileName || !body.mimeType) {
      return NextResponse.json({ error: "Thiếu tên tệp hoặc định dạng MIME." }, { status: 400 });
    }

    if (!body.mimeType.startsWith("image/") && !body.mimeType.startsWith("video/")) {
      return NextResponse.json({ error: "Chỉ hỗ trợ tải lên ảnh hoặc video." }, { status: 400 });
    }

    const origin =
      request.headers.get("origin") ||
      new URL(request.url).origin;

    const { uploadUrl } = await createResumableUploadSession({
      fileName: body.fileName,
      mimeType: body.mimeType,
      fileSize: body.fileSize,
      memoryDate: body.memoryDate,
      origin,
      subfolder: body.subfolder,
    });

    return NextResponse.json({ uploadUrl });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Lỗi khởi tạo phiên upload.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
