"use client";

import React, { useMemo, useState } from "react";
import { Film, Filter, Image as ImageIcon, Images, Play } from "lucide-react";
import type {
  FamilyMember,
  GalleryMediaItem,
  Tag,
} from "@/src/types/database";
import { getDriveThumbnailUrl } from "@/src/lib/drive-urls";
import { formatMonthYearVi, formatVideoDuration } from "@/src/lib/date-utils";
import { MediaLightbox } from "@/src/components/gallery/MediaLightbox";

interface GalleryGridProps {
  petName: string;
  items: GalleryMediaItem[];
  members: FamilyMember[];
  tags: Tag[];
}

export function GalleryGrid({
  petName,
  items,
  members,
  tags,
}: GalleryGridProps) {
  const [mediaFilter, setMediaFilter] = useState<"all" | "image" | "video">("all");
  const [selectedTag, setSelectedTag] = useState<string>("all");
  const [selectedMember, setSelectedMember] = useState<string>("all");
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      if (mediaFilter !== "all" && item.media_type !== mediaFilter) return false;
      if (selectedTag !== "all" && !item.tags.some((t) => t.slug === selectedTag)) {
        return false;
      }
      if (selectedMember !== "all" && item.author?.id !== selectedMember) {
        return false;
      }
      return true;
    });
  }, [items, mediaFilter, selectedTag, selectedMember]);

  // Group filtered items by Month/Year preserving index in `filteredItems` for Lightbox navigation
  const grouped = useMemo(() => {
    const map = new Map<
      string,
      Array<{ item: GalleryMediaItem; flatIndex: number }>
    >();

    filteredItems.forEach((item, flatIndex) => {
      const label = formatMonthYearVi(item.memory_date);
      const bucket = map.get(label) ?? [];
      bucket.push({ item, flatIndex });
      map.set(label, bucket);
    });

    return Array.from(map.entries());
  }, [filteredItems]);

  const photoCount = items.filter((i) => i.media_type === "image").length;
  const videoCount = items.filter((i) => i.media_type === "video").length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#4A3B32] flex items-center gap-2.5">
            <Images className="w-7 h-7 text-[#FF8FA3]" />
            Thư viện ảnh của {petName}
          </h1>
          <p className="text-xs sm:text-sm text-[#8B756A] mt-0.5">
            {photoCount} ảnh • {videoCount} video chất lượng gốc lưu trên Google Drive
          </p>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="bg-white/90 rounded-3xl border border-[#F5E6DC] p-3.5 space-y-3 shadow-2xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1 text-xs font-extrabold text-[#9C8275] mr-1">
            <Filter className="w-3.5 h-3.5" />
            Xem:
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
            Tất cả ({items.length})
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
            <ImageIcon className="w-3.5 h-3.5" /> Ảnh ({photoCount})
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
            <Film className="w-3.5 h-3.5" /> Video ({videoCount})
          </button>

          {members.length > 0 && (
            <>
              <span className="text-[#E2CFC3] mx-0.5">|</span>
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

        {tags.length > 0 && (
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            <button
              type="button"
              onClick={() => setSelectedTag("all")}
              className={`px-3 py-1 rounded-full text-xs font-bold shrink-0 cursor-pointer ${
                selectedTag === "all"
                  ? "bg-[#FFB5C2] text-[#4A3B32]"
                  : "bg-[#F7F1EB] text-[#6E5A4F]"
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
                className={`px-3 py-1 rounded-full text-xs font-bold shrink-0 border cursor-pointer ${
                  selectedTag === tag.slug
                    ? "border-[#4A3B32] text-[#4A3B32]"
                    : "border-transparent text-[#6E5A4F] opacity-85"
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

      {/* Empty State */}
      {filteredItems.length === 0 ? (
        <div className="bg-white/90 rounded-[32px] border-2 border-dashed border-[#E8D5C8] p-12 text-center space-y-2">
          <p className="font-display font-extrabold text-lg text-[#4A3B32]">
            Chưa có ảnh hoặc video nào ở đây
          </p>
          <p className="text-sm text-[#8B756A]">
            Đăng bài viết kèm ảnh/video ở trang Nhật ký để lấp đầy thư viện kỷ niệm nhé!
          </p>
        </div>
      ) : (
        <div className="space-y-8">
          {grouped.map(([monthLabel, bucket]) => (
            <section key={monthLabel} className="space-y-3">
              <div className="flex items-center gap-2">
                <h2 className="font-display font-extrabold text-base sm:text-lg text-[#4A3B32]">
                  {monthLabel}
                </h2>
                <span className="px-2.5 py-0.5 rounded-full bg-[#FFE4EC] text-[11px] font-extrabold text-[#8A4154]">
                  {bucket.length}
                </span>
              </div>

              <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-2 sm:gap-2.5">
                {bucket.map(({ item, flatIndex }) => {
                  const duration = formatVideoDuration(item.duration_ms);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setLightboxIndex(flatIndex)}
                      className="relative aspect-square rounded-2xl overflow-hidden bg-[#FFF0E6] border border-[#F5E6DC] group cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#FFB5C2]"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={getDriveThumbnailUrl(item.drive_file_id, 500)}
                        alt={item.post_caption || item.file_name}
                        loading="lazy"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />

                      {item.media_type === "video" && (
                        <>
                          <div className="absolute inset-0 bg-black/15 flex items-center justify-center">
                            <div className="w-9 h-9 rounded-full bg-white/90 text-[#4A3B32] flex items-center justify-center shadow-sm">
                              <Play className="w-4 h-4 fill-[#4A3B32] ml-0.5" />
                            </div>
                          </div>
                          {duration && (
                            <span className="absolute bottom-1.5 right-1.5 px-1.5 py-0.5 rounded-md bg-black/70 text-white text-[10px] font-bold">
                              {duration}
                            </span>
                          )}
                        </>
                      )}

                      {item.author && (
                        <span
                          className="absolute top-1.5 left-1.5 w-6 h-6 rounded-full flex items-center justify-center text-xs shadow-xs opacity-90"
                          style={{ backgroundColor: item.author.badge_color }}
                          title={item.author.display_name}
                        >
                          {item.author.avatar_emoji}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}

      {/* Lightbox */}
      {lightboxIndex !== null && (
        <MediaLightbox
          items={filteredItems}
          currentIndex={lightboxIndex}
          onClose={() => setLightboxIndex(null)}
          onNavigate={setLightboxIndex}
        />
      )}
    </div>
  );
}
