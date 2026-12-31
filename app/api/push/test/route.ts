import { NextResponse } from "next/server";
import { createClient } from "@/src/utils/supabase/server";
import { dispatchNotificationToUsers } from "@/src/lib/push-service";

export async function POST() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Bạn cần đăng nhập." }, { status: 401 });
    }

    const result = await dispatchNotificationToUsers({
      userIds: [user.id],
      type: "test",
      title: "Meo meo! Thông báo đã hoạt động 🐾",
      body: "Chip Journal sẽ nhắc lịch chăm sóc, sinh nhật và kỷ niệm mới ngay trên thiết bị này.",
      url: "/settings",
    });

    if (result.skippedReason) {
      return NextResponse.json(
        {
          ok: false,
          error: `Chưa gửi được Push: ${result.skippedReason}. Hãy kiểm tra biến môi trường trên Vercel / .env.local.`,
          result,
        },
        { status: 500 }
      );
    }

    return NextResponse.json({ ok: true, result });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Lỗi gửi thông báo thử.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
