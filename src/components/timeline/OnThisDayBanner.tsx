"use client";

import React, { useMemo, useSyncExternalStore } from "react";
import { ArrowDownRight, Film, History, Sparkles } from "lucide-react";
import type { PostWithRelations } from "@/src/types/database";
import { findOnThisDayMemories } from "@/src/lib/on-this-day";
import { getDriveThumbnailUrl } from "@/src/lib/drive-urls";
import { formatDateVi } from "@/src/lib/date-utils";

interface OnThisDayBannerProps {
  petName: string;
  posts: PostWithRelations[];
}

const emptySubscribe = () => () => {};

export function OnThisDayBanner({ petName, posts }: OnThisDayBannerProps) {
  const isClient = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  const memories = useMemo(() => {
    if (!isClient || posts.length === 0) return [];
    return findOnThisDayMemories(posts, new Date());
  }, [isClient, posts]);

  if (memories.length === 0) return null;

  function scrollToPost(postId: string) {
    const el = document.getElementById(`post-${postId}`);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }

  const hasYearly = memories.some((m) => m.kind === "year");

  return (
    <section className="mt-5 rounded-[30px] bg-gradient-to-br from-[#F6EEFF] via-[#FFF4F8] to-[#FFF7E6] border-2 border-[#E2CEFF] p-4 sm:p-5 shadow-[0_8px_24px_rgba(212,181,255,0.2)] space-y-3.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-2xl bg-white flex items-center justify-center text-[#8B5CF6] shadow-2xs shrink-0">
            <History className="w-5 h-5" />
          </div>
          <div>
            <p className="font-display font-extrabold text-sm sm:text-base text-[#4A3B32] flex items-center gap-1.5">
              {hasYearly ? "Ngày này năm xưa" : "Kỷ niệm ngày này tháng trước"}
              <Sparkles className="w-4 h-4 text-[#E6A23C]" />
            </p>
            <p className="text-xs font-semibold text-[#7C6899]">
              Cùng nhìn lại {memories.length} khoảnh khắc đáng nhớ của {petName}
            </p>
          </div>
        </div>
      </div>

      <div className="flex gap-3 overflow-x-auto no-scrollbar pb-1">
        {memories.map((mem) => {
          const cover = mem.post.media[0];
          return (
            <button
              key={mem.post.id}
              type="button"
              onClick={() => scrollToPost(mem.post.id)}
              className="group flex items-center gap-3 p-2.5 rounded-2xl bg-white/95 hover:bg-white border border-[#EBDCFF] shadow-2xs text-left shrink-0 w-[265px] sm:w-[295px] transition-all hover:scale-[1.01] cursor-pointer"
            >
              {cover ? (
                <div className="relative w-16 h-16 rounded-xl overflow-hidden bg-[#FFF0E6] shrink-0">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={getDriveThumbnailUrl(cover.drive_file_id, 300)}
                    alt={mem.post.caption || petName}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                  />
                  {cover.media_type === "video" && (
                    <span className="absolute bottom-1 right-1 w-5 h-5 rounded-full bg-black/65 text-white flex items-center justify-center">
                      <Film className="w-3 h-3" />
                    </span>
                  )}
                </div>
              ) : (
                <div className="w-16 h-16 rounded-xl bg-[#FFE4EC] flex items-center justify-center text-2xl shrink-0">
                  🐾
                </div>
              )}

              <div className="min-w-0 flex-1 space-y-1">
                <span
                  className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                    mem.kind === "year"
                      ? "bg-[#FFE699] text-[#6E5214]"
                      : "bg-[#EFE4FF] text-[#6D4CA3]"
                  }`}
                >
                  {mem.label}
                </span>
                <p className="text-xs font-bold text-[#4A3B32] line-clamp-2 leading-snug">
                  {mem.post.caption || `Khoảnh khắc ngày ${formatDateVi(mem.post.memory_date)}`}
                </p>
                <span className="inline-flex items-center gap-0.5 text-[11px] font-bold text-[#9B72E8]">
                  Xem bài viết <ArrowDownRight className="w-3 h-3" />
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
