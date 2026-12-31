import { NextResponse } from "next/server";
import { createAdminClient } from "@/src/utils/supabase/admin";
import { dispatchNotificationToUsers } from "@/src/lib/push-service";

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as { commentId?: string };
    if (!body.commentId) {
      return NextResponse.json({ error: "Missing commentId" }, { status: 400 });
    }

    const admin = createAdminClient();
    if (!admin) {
      return NextResponse.json({ ok: true, skipped: true });
    }

    const { data: comment } = await admin
      .from("post_comments")
      .select("id, post_id, author_name, content, author_user_id, is_hidden, created_at")
      .eq("id", body.commentId)
      .single();

    if (!comment || comment.is_hidden) {
      return NextResponse.json({ ok: true, skipped: true });
    }

    // Only dispatch for fresh comments (within 5 minutes) to prevent replay spam
    const ageMs = Date.now() - new Date(comment.created_at).getTime();
    if (ageMs > 5 * 60 * 1000) {
      return NextResponse.json({ ok: true, skipped: true });
    }

    const { data: post } = await admin
      .from("posts")
      .select("id, created_by_user_id")
      .eq("id", comment.post_id)
      .single();

    if (!post?.created_by_user_id) {
      return NextResponse.json({ ok: true, skipped: true });
    }

    // Don't notify if the post owner commented on their own post
    if (comment.author_user_id && comment.author_user_id === post.created_by_user_id) {
      return NextResponse.json({ ok: true, skipped: true });
    }

    const result = await dispatchNotificationToUsers({
      userIds: [post.created_by_user_id],
      type: "new_comment",
      title: `💬 ${comment.author_name} vừa gửi lời chúc mới`,
      body: comment.content.slice(0, 110),
      url: `/#post-${post.id}`,
      dedupeKey: `new_comment:${comment.id}`,
    });

    return NextResponse.json({ ok: true, result });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
