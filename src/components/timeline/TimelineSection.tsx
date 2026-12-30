"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Film, Filter, Image as ImageIcon, Plus, Sparkles } from "lucide-react";
import type {
  FamilyMember,
  GalleryMediaItem,
  Pet,
  PostWithRelations,
  Tag,
} from "@/src/types/database";
import { createClient } from "@/src/utils/supabase/client";
import { flattenPostsToGallery } from "@/src/lib/journal-queries";
import { PostCard } from "@/src/components/timeline/PostCard";
import { PostComposerModal } from "@/src/components/composer/PostComposerModal";
import { MediaLightbox } from "@/src/components/gallery/MediaLightbox";
import { PawPrintIcon } from "@/src/components/icons/CatIcons";

interface TimelineSectionProps {
  pet: Pet;
  members: FamilyMember[];
  tags: Tag[];
  posts: PostWithRelations[];
  currentUserId: string | null;
}

export function TimelineSection({
  pet,
  members,
  tags,
  posts,
  currentUserId,
}: TimelineSectionProps) {
  const router = useRouter();
  const isAuthenticated = Boolean(currentUserId);

  const [selectedTag, setSelectedTag] = useState<string>("all");
  const [selectedMember, setSelectedMember] = useState<string>("all");
  const [mediaFilter, setMediaFilter] = useState<"all" | "image" | "video">("all");

  const [composerOpen, setComposerOpen] = useState(false);
  const [editingPost, setEditingPost] = useState<PostWithRelations | null>(null);

  const [lightboxState, setLightboxState] = useState<{
    items: GalleryMediaItem[];
    index: number;
  } | null>(null);

  const filteredPosts = useMemo(() => {
    return posts.filter((post) => {
      if (selectedTag !== "all" && !post.tags.some((t) => t.slug === selectedTag)) {
        return false;
      }
      if (selectedMember !== "all" && post.author_member_id !== selectedMember) {
        return false;
      }
      if (mediaFilter !== "all" && !post.media.some((m) => m.media_type === mediaFilter)) {
        return false;
      }
      return true;
    });
  }, [posts, selectedTag, selectedMember, mediaFilter]);

  function handleOpenMedia(postId: string, mediaIndex: number) {
    const post = posts.find((p) => p.id === postId);
    if (!post) return;
    const items = flattenPostsToGallery([post]);
    setLightboxState({ items, index: mediaIndex });
  }

  async function handleDeletePost(post: PostWithRelations) {
    const ok = window.confirm(
      "Bạn có chắc muốn xóa kỷ niệm này không? Ảnh/video trên Google Drive sẽ được chuyển vào thùng rác."
    );
    if (!ok) return;

    const supabase = createClient();
    const driveIds = post.media.map((m) => m.drive_file_id);

    const { error } = await supabase.from("posts").delete().eq("id", post.id);
    if (error) {
      window.alert(`Không thể xóa bài viết: ${error.message}`);
      return;
    }

    if (driveIds.length > 0) {
      await fetch("/api/drive/delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ driveFileIds: driveIds }),
      }).catch(() => {});
    }

    router.refresh();
  }

  const hasActiveFilters =
    selectedTag !== "all" || selectedMember !== "all" || mediaFilter !== "all";

  return (
    <section className="mt-8 space-y-5">
      {/* Section Heading + New Post CTA */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-extrabold text-[#4A3B32] flex items-center gap-2">
            <PawPrintIcon className="w-6 h-6 text-[#FF8FA3]" />
            Dòng thời gian kỷ niệm
          </h2>
          <p className="text-xs sm:text-sm text-[#8B756A]">
            {filteredPosts.length} khoảnh khắc đáng nhớ của {pet.name}
          </p>
        </div>

        {isAuthenticated && (
          <button
            type="button"
            onClick={() => {
              setEditingPost(null);
              setComposerOpen(true);
            }}
            className="inline-flex items-center gap-2 px-5 py-3 rounded-full bg-[#FFB5C2] hover:bg-[#FFA0B1] text-[#4A3B32] font-display font-extrabold text-sm shadow-[0_6px_18px_rgba(255,143,163,0.35)] transition-all hover:scale-[1.02] cursor-pointer"
          >
            <Plus className="w-4 h-4 stroke-[3]" />
            Viết kỷ niệm mới
          </button>
        )}
      </div>

      {/* Filter Bar */}
      <div className="bg-white/90 rounded-3xl border border-[#F5E6DC] p-3.5 space-y-3 shadow-2xs">
        {/* Media Type + Author Row */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1 text-xs font-extrabold text-[#9C8275] mr-1">
            <Filter className="w-3.5 h-3.5" />
            Lọc:
          </span>

          <button
            type="button"
            onClick={() => setMediaFilter("all")}
            className={`px-3 py-1 rounded-full text-xs font-bold transition-colors cursor-pointer ${
              mediaFilter === "all"
                ? "bg-[#4A3B32] text-white"
                : "bg-[#F7F1EB] text-[#6E5A4F] hover:bg-[#EFE4DB]"
            }`}
          >
            Tất cả
          </button>
          <button
            type="button"
            onClick={() => setMediaFilter("image")}
            className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold transition-colors cursor-pointer ${
              mediaFilter === "image"
                ? "bg-[#4A3B32] text-white"
                : "bg-[#F7F1EB] text-[#6E5A4F] hover:bg-[#EFE4DB]"
            }`}
          >
            <ImageIcon className="w-3.5 h-3.5" /> Ảnh
          </button>
          <button
            type="button"
            onClick={() => setMediaFilter("video")}
            className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold transition-colors cursor-pointer ${
              mediaFilter === "video"
                ? "bg-[#4A3B32] text-white"
                : "bg-[#F7F1EB] text-[#6E5A4F] hover:bg-[#EFE4DB]"
            }`}
          >
            <Film className="w-3.5 h-3.5" /> Video
          </button>

          {members.length > 0 && (
            <>
              <span className="text-[#E2CFC3] mx-0.5">|</span>
              <button
                type="button"
                onClick={() => setSelectedMember("all")}
                className={`px-3 py-1 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                  selectedMember === "all"
                    ? "bg-[#FFD6A5] text-[#4A3B32]"
                    : "bg-[#F7F1EB] text-[#6E5A4F] hover:bg-[#EFE4DB]"
                }`}
              >
                Mọi người
              </button>
              {members.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() =>
                    setSelectedMember((prev) => (prev === m.id ? "all" : m.id))
                  }
                  className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold border transition-all cursor-pointer ${
                    selectedMember === m.id
                      ? "border-[#4A3B32] text-[#4A3B32]"
                      : "border-transparent text-[#6E5A4F] opacity-80 hover:opacity-100"
                  }`}
                  style={{
                    backgroundColor:
                      selectedMember === m.id ? m.badge_color : "#F7F1EB",
                  }}
                >
                  <span>{m.avatar_emoji}</span>
                  <span>{m.display_name}</span>
                </button>
              ))}
            </>
          )}
        </div>

        {/* Tag Pills Row */}
        {tags.length > 0 && (
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            <button
              type="button"
              onClick={() => setSelectedTag("all")}
              className={`px-3 py-1 rounded-full text-xs font-bold shrink-0 transition-colors cursor-pointer ${
                selectedTag === "all"
                  ? "bg-[#FFB5C2] text-[#4A3B32]"
                  : "bg-[#F7F1EB] text-[#6E5A4F] hover:bg-[#EFE4DB]"
              }`}
            >
              #tất-cả-thẻ
            </button>
            {tags.map((tag) => (
              <button
                key={tag.id}
                type="button"
                onClick={() =>
                  setSelectedTag((prev) => (prev === tag.slug ? "all" : tag.slug))
                }
                className={`px-3 py-1 rounded-full text-xs font-bold shrink-0 border transition-all cursor-pointer ${
                  selectedTag === tag.slug
                    ? "border-[#4A3B32] text-[#4A3B32]"
                    : "border-transparent text-[#6E5A4F] opacity-85 hover:opacity-100"
                }`}
                style={{
                  backgroundColor: selectedTag === tag.slug ? tag.color : "#F7F1EB",
                }}
              >
                #{tag.name}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Posts Feed */}
      {filteredPosts.length === 0 ? (
        <div className="bg-white/90 rounded-[32px] border-2 border-dashed border-[#E8D5C8] p-10 text-center space-y-3">
          <div className="w-14 h-14 rounded-3xl bg-[#FFF0E6] mx-auto flex items-center justify-center text-[#E5984E]">
            <Sparkles className="w-7 h-7" />
          </div>
          <h3 className="font-display text-lg font-extrabold text-[#4A3B32]">
            {hasActiveFilters
              ? "Không tìm thấy kỷ niệm nào khớp bộ lọc"
              : `Chưa có kỷ niệm nào của ${pet.name}`}
          </h3>
          <p className="text-sm text-[#8B756A] max-w-md mx-auto">
            {hasActiveFilters
              ? "Thử bỏ bớt điều kiện lọc để xem lại tất cả khoảnh khắc nhé!"
              : isAuthenticated
                ? "Hãy bấm nút “Viết kỷ niệm mới” để đăng bức ảnh hoặc video đầu tiên của bé mèo!"
                : "Gia đình đang chuẩn bị những bức ảnh đáng yêu đầu tiên."}
          </p>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={() => {
                setSelectedTag("all");
                setSelectedMember("all");
                setMediaFilter("all");
              }}
              className="px-4 py-2 rounded-full bg-[#FFD6A5] hover:bg-[#FFC785] text-xs font-extrabold text-[#4A3B32] cursor-pointer"
            >
              Xóa bộ lọc
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-5">
          {filteredPosts.map((post) => (
            <PostCard
              key={post.id}
              post={post}
              petBirthDate={pet.birth_date}
              isAuthenticated={isAuthenticated}
              onSelectTag={(slug) => setSelectedTag(slug)}
              onOpenMedia={handleOpenMedia}
              onEdit={(p) => {
                setEditingPost(p);
                setComposerOpen(true);
              }}
              onDelete={handleDeletePost}
            />
          ))}
        </div>
      )}

      {/* Composer Modal */}
      {composerOpen && currentUserId && (
        <PostComposerModal
          petId={pet.id}
          members={members}
          existingTags={tags}
          currentUserId={currentUserId}
          editingPost={editingPost}
          onClose={() => {
            setComposerOpen(false);
            setEditingPost(null);
          }}
          onSaved={() => {
            setComposerOpen(false);
            setEditingPost(null);
            router.refresh();
          }}
        />
      )}

      {/* Lightbox */}
      {lightboxState && (
        <MediaLightbox
          items={lightboxState.items}
          currentIndex={lightboxState.index}
          onClose={() => setLightboxState(null)}
          onNavigate={(idx) =>
            setLightboxState((prev) => (prev ? { ...prev, index: idx } : null))
          }
        />
      )}
    </section>
  );
}
