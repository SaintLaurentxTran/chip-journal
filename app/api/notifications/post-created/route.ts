import { NextResponse } from "next/server";
import { createClient } from "@/src/utils/supabase/server";
import { createAdminClient } from "@/src/utils/supabase/admin";
import {
  dispatchNotificationToUsers,
  getAllFamilyUserIds,
} from "@/src/lib/push-service";

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = (await request.json().catch(() => ({}))) as { postId?: string };
    if (!body.postId) {
      return NextResponse.json({ error: "Missing postId" }, { status: 400 });
    }

    const admin = createAdminClient();
    if (!admin) {
      return NextResponse.json({ ok: true, skipped: true });
    }

    const { data: post } = await admin
      .from("posts")
      .select("id, caption, created_by_user_id, author_member_id, pet_id")
      .eq("id", body.postId)
      .single();

    if (!post || post.created_by_user_id !== user.id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const [petRes, authorRes, allUserIds] = await Promise.all([
      admin.from("pets").select("name").eq("id", post.pet_id).maybeSingle(),
      post.author_member_id
        ? admin
            .from("family_members")
            .select("display_name")
            .eq("id", post.author_member_id)
            .maybeSingle()
        : Promise.resolve({ data: null }),
      getAllFamilyUserIds(),
    ]);

    const otherFamilyIds = allUserIds.filter((id) => id !== user.id);
    if (otherFamilyIds.length === 0) {
      return NextResponse.json({ ok: true, notified: 0 });
    }

    const petName = petRes.data?.name || "bé mèo";
    const authorName = authorRes.data?.display_name || "Một thành viên";
    const snippet = post.caption?.trim()
      ? post.caption.trim().slice(0, 100)
      : `Vừa đăng ảnh/video mới đáng yêu của ${petName}!`;

    const result = await dispatchNotificationToUsers({
      userIds: otherFamilyIds,
      type: "new_post",
      title: `📸 ${authorName} vừa đăng kỷ niệm mới của ${petName}`,
      body: snippet,
      url: `/#post-${post.id}`,
      dedupeKey: `new_post:${post.id}`,
    });

    return NextResponse.json({ ok: true, result });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
