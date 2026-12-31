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
    const ids = Array.isArray(body.driveFileIds)
      ? body.driveFileIds.filter((id): id is string => typeof id === "string" && id.length > 0)
      : [];

    if (ids.length === 0) {
      return NextResponse.json({ ok: true });
    }

    // Refuse to trash any Drive file still referenced by another user's pet, post, or vet visit
    const [mediaRes, petsRes, visitsRes] = await Promise.all([
      supabase
        .from("post_media")
        .select("drive_file_id, posts!inner(created_by_user_id)")
        .in("drive_file_id", ids),
      supabase
        .from("pets")
        .select("avatar_drive_id, created_by_user_id")
        .in("avatar_drive_id", ids),
      supabase
        .from("vet_visits")
        .select("created_by_user_id, attachments")
        .neq("created_by_user_id", user.id),
    ]);

    const protectedIds = new Set<string>();

    for (const row of mediaRes.data ?? []) {
      const postRel = row.posts as
        | { created_by_user_id: string | null }
        | Array<{ created_by_user_id: string | null }>
        | null;
      const ownerId = Array.isArray(postRel)
        ? postRel[0]?.created_by_user_id
        : postRel?.created_by_user_id;
      if (ownerId && ownerId !== user.id) {
        protectedIds.add(row.drive_file_id);
      }
    }

    for (const pet of petsRes.data ?? []) {
      if (pet.avatar_drive_id && pet.created_by_user_id && pet.created_by_user_id !== user.id) {
        protectedIds.add(pet.avatar_drive_id);
      }
    }

    for (const visit of visitsRes.data ?? []) {
      if (Array.isArray(visit.attachments)) {
        for (const att of visit.attachments as Array<{ drive_file_id?: string }>) {
          if (att?.drive_file_id && ids.includes(att.drive_file_id)) {
            protectedIds.add(att.drive_file_id);
          }
        }
      }
    }

    const allowedIds = ids.filter((id) => !protectedIds.has(id));
    await Promise.allSettled(allowedIds.map((id) => trashDriveFile(id)));

    return NextResponse.json({
      ok: true,
      deletedCount: allowedIds.length,
      skippedProtectedCount: protectedIds.size,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Lỗi xóa tệp trên Google Drive.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
