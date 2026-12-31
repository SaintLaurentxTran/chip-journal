import type { GalleryMediaItem, PostWithRelations } from "@/src/types/database";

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
