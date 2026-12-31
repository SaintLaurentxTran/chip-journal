import type { PostComment, ReactionCounts } from "@/src/types/phase3";

export type PetGender = "male" | "female" | "unknown";

export interface Pet {
  id: string;
  slug: string;
  name: string;
  nickname: string | null;
  species: string;
  breed: string | null;
  fur_color: string | null;
  gender: PetGender;
  birth_date: string | null; // YYYY-MM-DD
  adopted_date: string | null; // YYYY-MM-DD
  personality: string[];
  favorite_foods: string[];
  bio: string | null;
  avatar_drive_id: string | null;
  is_primary: boolean;
  created_by_user_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface FamilyMember {
  id: string;
  user_id: string | null;
  display_name: string;
  role_label: string | null;
  avatar_emoji: string;
  badge_color: string;
  sort_order: number;
  created_by_user_id: string | null;
  created_at: string;
}

export interface Tag {
  id: string;
  slug: string;
  name: string;
  color: string;
  created_at: string;
}

export type MediaType = "image" | "video";

export interface PostMedia {
  id: string;
  post_id: string;
  pet_id: string;
  media_type: MediaType;
  drive_file_id: string;
  file_name: string;
  mime_type: string;
  file_size: number | null;
  width: number | null;
  height: number | null;
  duration_ms: number | null;
  sort_order: number;
  captured_at: string | null;
  created_at: string;
}

export interface PostWithRelations {
  id: string;
  pet_id: string;
  author_member_id: string | null;
  created_by_user_id: string | null;
  caption: string;
  memory_date: string;
  created_at: string;
  updated_at: string;
  author: FamilyMember | null;
  media: PostMedia[];
  tags: Tag[];
  reactions: ReactionCounts;
  comments: PostComment[];
}

export interface GalleryMediaItem extends PostMedia {
  post_caption: string;
  memory_date: string;
  author: FamilyMember | null;
  tags: Tag[];
}

export const SUGGESTED_TAGS: Array<{ slug: string; name: string; color: string }> = [
  { slug: "lan-dau-tien", name: "lan-dau-tien", color: "#FFB5C2" },
  { slug: "ngay-ngo", name: "ngay-ngo", color: "#FFD6A5" },
  { slug: "di-choi", name: "di-choi", color: "#A8E6CF" },
  { slug: "sinh-nhat", name: "sinh-nhat", color: "#D4B5FF" },
  { slug: "suc-khoe", name: "suc-khoe", color: "#BAE6FD" },
];

export const MEMBER_BADGE_COLORS = [
  { label: "Hồng đào", value: "#FFD1DC" },
  { label: "Cam mơ", value: "#FFE0B5" },
  { label: "Xanh bạc hà", value: "#C7F2E3" },
  { label: "Tím oải hương", value: "#E4D4FF" },
  { label: "Xanh trời", value: "#CBEAFF" },
  { label: "Vàng bơ", value: "#FFF0B3" },
];
