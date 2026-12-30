import { io } from "next/cache";
import { createPublicClient } from "@/src/utils/supabase/public";
import type {
  FamilyMember,
  GalleryMediaItem,
  Pet,
  PostMedia,
  PostWithRelations,
  Tag,
} from "@/src/types/database";

export interface JournalInitialData {
  pet: Pet | null;
  members: FamilyMember[];
  tags: Tag[];
  posts: PostWithRelations[];
  schemaError?: string;
}

export async function fetchJournalData(): Promise<JournalInitialData> {
  await io();
  const supabase = createPublicClient();

  const [petsRes, membersRes, tagsRes] = await Promise.all([
    supabase
      .from("pets")
      .select("*")
      .order("is_primary", { ascending: false })
      .order("created_at", { ascending: true })
      .limit(1),
    supabase
      .from("family_members")
      .select("*")
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true }),
    supabase.from("tags").select("*").order("name", { ascending: true }),
  ]);

  if (petsRes.error) {
    return {
      pet: null,
      members: [],
      tags: [],
      posts: [],
      schemaError: petsRes.error.message,
    };
  }

  const pet = (petsRes.data?.[0] as Pet | undefined) ?? null;
  const members = (membersRes.data ?? []) as FamilyMember[];
  const tags = (tagsRes.data ?? []) as Tag[];

  if (!pet) {
    return { pet: null, members, tags, posts: [] };
  }

  const postsRes = await supabase
    .from("posts")
    .select(
      `
      id,
      pet_id,
      author_member_id,
      created_by_user_id,
      caption,
      memory_date,
      created_at,
      updated_at,
      post_media (
        id,
        post_id,
        pet_id,
        media_type,
        drive_file_id,
        file_name,
        mime_type,
        file_size,
        width,
        height,
        duration_ms,
        sort_order,
        captured_at,
        created_at
      ),
      post_tags (
        tag_id
      )
    `
    )
    .eq("pet_id", pet.id)
    .order("memory_date", { ascending: false })
    .order("created_at", { ascending: false });

  if (postsRes.error) {
    return { pet, members, tags, posts: [], schemaError: postsRes.error.message };
  }

  const memberMap = new Map(members.map((m) => [m.id, m]));
  const tagMap = new Map(tags.map((t) => [t.id, t]));

  const posts: PostWithRelations[] = (postsRes.data ?? []).map((row) => {
    const rawMedia = (row.post_media ?? []) as PostMedia[];
    const sortedMedia = [...rawMedia].sort((a, b) => a.sort_order - b.sort_order);

    const rawPostTags = (row.post_tags ?? []) as Array<{ tag_id: string }>;
    const postTags = rawPostTags
      .map((pt) => tagMap.get(pt.tag_id))
      .filter((t): t is Tag => Boolean(t));

    return {
      id: row.id,
      pet_id: row.pet_id,
      author_member_id: row.author_member_id,
      created_by_user_id: row.created_by_user_id,
      caption: row.caption,
      memory_date: row.memory_date,
      created_at: row.created_at,
      updated_at: row.updated_at,
      author: row.author_member_id ? memberMap.get(row.author_member_id) ?? null : null,
      media: sortedMedia,
      tags: postTags,
    };
  });

  return { pet, members, tags, posts };
}

export function flattenPostsToGallery(posts: PostWithRelations[]): GalleryMediaItem[] {
  const items: GalleryMediaItem[] = [];
  for (const post of posts) {
    for (const media of post.media) {
      items.push({
        ...media,
        post_caption: post.caption,
        memory_date: post.memory_date,
        author: post.author,
        tags: post.tags,
      });
    }
  }
  return items;
}
