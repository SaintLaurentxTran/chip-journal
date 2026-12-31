"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  Sparkles,
  Tv,
  X,
} from "lucide-react";
import type { GalleryMediaItem } from "@/src/types/database";
import {
  getDriveDownloadUrl,
  getDriveStreamUrl,
  getDriveThumbnailUrl,
  getDriveVideoPreviewUrl,
  getDriveViewUrl,
} from "@/src/lib/drive-urls";
import { formatDateVi, formatVideoDuration } from "@/src/lib/date-utils";

interface MediaLightboxProps {
  items: GalleryMediaItem[];
  currentIndex: number;
  onClose: () => void;
  onNavigate: (newIndex: number) => void;
}

export function MediaLightbox({
  items,
  currentIndex,
  onClose,
  onNavigate,
}: MediaLightboxProps) {
  const touchStartX = useRef<number | null>(null);
  const item = items[currentIndex];

  // Track fallback/manual mode per drive_file_id so switching videos resets to native HD automatically
  const [driveFallbackIds, setDriveFallbackIds] = useState<Record<string, "manual" | "codec">>({});

  const hasPrev = currentIndex > 0;
  const hasNext = currentIndex < items.length - 1;

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowLeft" && hasPrev) onNavigate(currentIndex - 1);
      if (e.key === "ArrowRight" && hasNext) onNavigate(currentIndex + 1);
    }

    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [currentIndex, hasNext, hasPrev, onClose, onNavigate]);

  if (!item) return null;

  const durationLabel = formatVideoDuration(item.duration_ms);
  const fallbackReason = driveFallbackIds[item.drive_file_id];
  const useDrivePlayer = Boolean(fallbackReason);

  function toggleVideoPlayerMode() {
    if (!item) return;
    setDriveFallbackIds((prev) => {
      const next = { ...prev };
      if (next[item.drive_file_id]) {
        delete next[item.drive_file_id];
      } else {
        next[item.drive_file_id] = "manual";
      }
      return next;
    });
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-[#231915]/95 backdrop-blur-sm flex flex-col"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      {/* Top Bar */}
      <div
        className="flex items-center justify-between px-4 py-3 text-white/90 shrink-0 gap-2"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2 text-xs sm:text-sm font-bold min-w-0">
          <span className="px-2.5 py-1 rounded-full bg-white/10 shrink-0">
            {currentIndex + 1} / {items.length}
          </span>
          <span className="inline-flex items-center gap-1 text-white/80 shrink-0">
            <Calendar className="w-3.5 h-3.5" />
            {formatDateVi(item.memory_date)}
          </span>
          {durationLabel && (
            <span className="hidden sm:inline px-2 py-0.5 rounded-full bg-white/15 text-xs">
              {durationLabel}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {item.media_type === "video" && (
            <button
              type="button"
              onClick={toggleVideoPlayerMode}
              title={
                useDrivePlayer
                  ? "Chuyển sang trình phát HD gốc siêu nhanh"
                  : "Chuyển sang trình phát Google Drive dự phòng"
              }
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/15 hover:bg-white/25 text-white text-xs font-bold transition-colors cursor-pointer"
            >
              {useDrivePlayer ? (
                <>
                  <Sparkles className="w-3.5 h-3.5 text-[#FFE699]" />
                  <span>Phát HD gốc</span>
                </>
              ) : (
                <>
                  <Tv className="w-3.5 h-3.5 text-[#BAE6FD]" />
                  <span className="hidden sm:inline">Drive Player</span>
                </>
              )}
            </button>
          )}

          <a
            href={getDriveDownloadUrl(item.drive_file_id)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#FFB5C2] hover:bg-[#FFA0B1] text-[#4A3B32] text-xs font-extrabold transition-colors"
            title="Tải tệp chất lượng gốc từ Google Drive"
          >
            <Download className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Tải bản gốc</span>
          </a>
          <a
            href={getDriveViewUrl(item.drive_file_id)}
            target="_blank"
            rel="noopener noreferrer"
            className="p-2 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors"
            title="Mở trên Google Drive"
          >
            <ExternalLink className="w-4 h-4" />
          </a>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="p-2 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Main Media Area */}
      <div
        className="flex-1 relative flex flex-col items-center justify-center px-3 sm:px-14 py-2 min-h-0"
        onClick={(e) => e.stopPropagation()}
        onTouchStart={(e) => {
          touchStartX.current = e.touches[0]?.clientX ?? null;
        }}
        onTouchEnd={(e) => {
          if (touchStartX.current === null) return;
          const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
          const delta = endX - touchStartX.current;
          if (delta > 50 && hasPrev) onNavigate(currentIndex - 1);
          if (delta < -50 && hasNext) onNavigate(currentIndex + 1);
          touchStartX.current = null;
        }}
      >
        {hasPrev && (
          <button
            type="button"
            onClick={() => onNavigate(currentIndex - 1)}
            aria-label="Ảnh trước"
            className="hidden sm:flex absolute left-3 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-white/15 hover:bg-white/25 text-white items-center justify-center transition-colors cursor-pointer z-10"
          >
            <ChevronLeft className="w-6 h-6" />
          </button>
        )}

        {item.media_type === "video" ? (
          useDrivePlayer ? (
            <div className="w-full max-w-4xl flex flex-col items-center gap-2">
              {fallbackReason === "codec" && (
                <p className="text-xs font-semibold text-[#FFE699] bg-white/10 px-3 py-1 rounded-full">
                  Trình duyệt không hỗ trợ định dạng gốc của video này — đã tự chuyển sang Google Drive Player.
                </p>
              )}
              <div className="w-full aspect-video rounded-2xl overflow-hidden bg-black shadow-2xl">
                <iframe
                  key={`${item.drive_file_id}-drive`}
                  src={getDriveVideoPreviewUrl(item.drive_file_id)}
                  title={item.file_name}
                  allow="autoplay; fullscreen"
                  allowFullScreen
                  className="w-full h-full border-0"
                />
              </div>
            </div>
          ) : (
            <video
              key={`${item.drive_file_id}-native`}
              src={getDriveStreamUrl(item.drive_file_id)}
              poster={getDriveThumbnailUrl(item.drive_file_id, 1280)}
              controls
              autoPlay
              playsInline
              preload="metadata"
              onError={() => {
                setDriveFallbackIds((prev) => ({
                  ...prev,
                  [item.drive_file_id]: "codec",
                }));
              }}
              className="max-h-full max-w-full rounded-2xl bg-black shadow-2xl focus:outline-none"
            />
          )
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={item.drive_file_id}
            src={getDriveThumbnailUrl(item.drive_file_id, 1600)}
            alt={item.post_caption || item.file_name}
            className="max-h-full max-w-full object-contain rounded-2xl shadow-2xl select-none"
          />
        )}

        {hasNext && (
          <button
            type="button"
            onClick={() => onNavigate(currentIndex + 1)}
            aria-label="Ảnh tiếp theo"
            className="hidden sm:flex absolute right-3 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-white/15 hover:bg-white/25 text-white items-center justify-center transition-colors cursor-pointer z-10"
          >
            <ChevronRight className="w-6 h-6" />
          </button>
        )}
      </div>

      {/* Caption & Metadata Footer */}
      <div
        className="px-4 py-3.5 bg-black/40 border-t border-white/10 text-white shrink-0"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="max-w-3xl mx-auto space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            {item.author && (
              <span
                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-extrabold text-[#4A3B32]"
                style={{ backgroundColor: item.author.badge_color }}
              >
                <span>{item.author.avatar_emoji}</span>
                <span>{item.author.display_name}</span>
              </span>
            )}
            {item.tags.map((tag) => (
              <span
                key={tag.id}
                className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-white/15 text-white/95"
              >
                #{tag.name}
              </span>
            ))}
          </div>

          {item.post_caption && (
            <p className="text-sm text-white/90 leading-relaxed whitespace-pre-wrap line-clamp-3">
              {item.post_caption}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
