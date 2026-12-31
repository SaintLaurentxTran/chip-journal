"use client";

import React from "react";
import { Calendar, Edit3, Play, Trash2 } from "lucide-react";
import type { FamilyMember, PostWithRelations } from "@/src/types/database";
import { getDriveThumbnailUrl } from "@/src/lib/drive-urls";
import {
  formatAgeAtMemory,
  formatDateVi,
  formatVideoDuration,
} from "@/src/lib/date-utils";
import { PostInteractions } from "@/src/components/timeline/PostInteractions";

interface PostCardProps {
  post: PostWithRelations;
  petBirthDate: string | null;
  canManage: boolean;
  currentUserId: string | null;
  currentFamilyMember: FamilyMember | null;
  onSelectTag: (slug: string) => void;
  onOpenMedia: (postId: string, mediaIndex: number) => void;
  onEdit: (post: PostWithRelations) => void;
  onDelete: (post: PostWithRelations) => void;
}

export function PostCard({
  post,
  petBirthDate,
  canManage,
  currentUserId,
  currentFamilyMember,
  onSelectTag,
  onOpenMedia,
  onEdit,
  onDelete,
}: PostCardProps) {
  const ageAtMemory = formatAgeAtMemory(petBirthDate, post.memory_date);
  const mediaCount = post.media.length;
  const visibleMedia = post.media.slice(0, 4);

  return (
    <article
      id={`post-${post.id}`}
      className="bg-white/95 rounded-[32px] border-2 border-[#F5E6DC] p-5 sm:p-6 shadow-[0_8px_24px_rgba(74,59,50,0.04)] hover:shadow-[0_12px_32px_rgba(255,181,194,0.16)] transition-shadow scroll-mt-24"
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-3 mb-3.5">
        <div className="flex flex-wrap items-center gap-2">
          {post.author ? (
            <span
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold text-[#4A3B32] shadow-2xs"
              style={{ backgroundColor: post.author.badge_color }}
            >
              <span>{post.author.avatar_emoji}</span>
              <span>{post.author.display_name}</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold bg-[#F5EFEA] text-[#6E5A4F]">
              🐾 Gia đình
            </span>
          )}

          <span className="inline-flex items-center gap-1 text-xs font-bold text-[#8B756A]">
            <Calendar className="w-3.5 h-3.5 text-[#D9889B]" />
            {formatDateVi(post.memory_date)}
          </span>

          {ageAtMemory && (
            <span className="px-2.5 py-0.5 rounded-full bg-[#FFF8E1] border border-[#FFE699] text-[11px] font-bold text-[#7A5D18]">
              Lúc {ageAtMemory}
            </span>
          )}
        </div>

        {canManage && (
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => onEdit(post)}
              title="Chỉnh sửa bài viết"
              className="p-2 rounded-xl text-[#8B756A] hover:bg-[#FFF0E6] hover:text-[#4A3B32] transition-colors cursor-pointer"
            >
              <Edit3 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onDelete(post)}
              title="Xóa bài viết"
              className="p-2 rounded-xl text-[#8B756A] hover:bg-[#FFF0F3] hover:text-[#D94A6B] transition-colors cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>

      {/* Caption */}
      {post.caption && (
        <p className="text-sm sm:text-base text-[#4A3B32] leading-relaxed whitespace-pre-wrap mb-4">
          {post.caption}
        </p>
      )}

      {/* Media Grid */}
      {mediaCount > 0 && (
        <div
          className={`grid gap-2 mb-4 ${
            mediaCount === 1
              ? "grid-cols-1"
              : mediaCount === 2
                ? "grid-cols-2"
                : mediaCount === 3
                  ? "grid-cols-2 sm:grid-cols-3"
                  : "grid-cols-2"
          }`}
        >
          {visibleMedia.map((media, idx) => {
            const isOverflowTile = idx === 3 && mediaCount > 4;
            const duration = formatVideoDuration(media.duration_ms);
            const aspectClass =
              mediaCount === 1 ? "aspect-[16/11] sm:aspect-[16/10]" : "aspect-square";

            return (
              <button
                key={media.id}
                type="button"
                onClick={() => onOpenMedia(post.id, idx)}
                className={`relative ${aspectClass} rounded-2xl overflow-hidden bg-[#FFF0E6] group cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#FFB5C2]`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={getDriveThumbnailUrl(media.drive_file_id, mediaCount === 1 ? 1200 : 700)}
                  alt={post.caption || media.file_name}
                  loading="lazy"
                  className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                />

                {media.media_type === "video" && (
                  <>
                    <div className="absolute inset-0 bg-black/20 flex items-center justify-center">
                      <div className="w-12 h-12 rounded-full bg-white/90 text-[#4A3B32] flex items-center justify-center shadow-md group-hover:scale-110 transition-transform">
                        <Play className="w-5 h-5 fill-[#4A3B32] ml-0.5" />
                      </div>
                    </div>
                    {duration && (
                      <span className="absolute bottom-2 right-2 px-2 py-0.5 rounded-lg bg-black/70 text-white text-[11px] font-bold">
                        {duration}
                      </span>
                    )}
                  </>
                )}

                {isOverflowTile && (
                  <div className="absolute inset-0 bg-[#3B2B23]/60 flex items-center justify-center text-white font-display font-extrabold text-2xl">
                    +{mediaCount - 4}
                  </div>
                )}
              </button>
            );
          })}
        </div>
      )}

      {/* Tags */}
      {post.tags.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {post.tags.map((tag) => (
            <button
              key={tag.id}
              type="button"
              onClick={() => onSelectTag(tag.slug)}
              className="px-3 py-1 rounded-full text-xs font-bold text-[#4A3B32] hover:brightness-95 transition-all cursor-pointer"
              style={{ backgroundColor: tag.color }}
            >
              #{tag.name}
            </button>
          ))}
        </div>
      )}

      {/* Reactions & Comments */}
      <PostInteractions
        postId={post.id}
        initialReactions={post.reactions}
        initialComments={post.comments}
        canManagePost={canManage}
        currentUserId={currentUserId}
        currentFamilyMember={currentFamilyMember}
      />
    </article>
  );
}
