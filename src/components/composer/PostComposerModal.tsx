"use client";

import React, { useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Calendar,
  Film,
  Hash,
  ImagePlus,
  Loader2,
  Plus,
  Send,
  X,
} from "lucide-react";
import {
  SUGGESTED_TAGS,
  type FamilyMember,
  type PostMedia,
  type PostWithRelations,
  type Tag,
} from "@/src/types/database";
import { createClient } from "@/src/utils/supabase/client";
import { normalizeTagSlug, pickTagColor } from "@/src/lib/slug-utils";
import {
  uploadFileToDrive,
  type UploadedDriveMedia,
} from "@/src/lib/drive-upload-client";
import { getDriveThumbnailUrl } from "@/src/lib/drive-urls";

interface PendingFile {
  localId: string;
  file: File;
  previewUrl: string;
  isVideo: boolean;
  progress: number;
  status: "queued" | "uploading" | "done" | "error";
  error?: string;
}

interface PostComposerModalProps {
  petId: string;
  members: FamilyMember[];
  existingTags: Tag[];
  currentUserId: string;
  editingPost?: PostWithRelations | null;
  onClose: () => void;
  onSaved: () => void;
}

function toDateInputValue(iso?: string): string {
  const d = iso ? new Date(iso) : new Date();
  if (Number.isNaN(d.getTime())) return new Date().toISOString().slice(0, 10);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function PostComposerModal({
  petId,
  members,
  existingTags,
  currentUserId,
  editingPost,
  onClose,
  onSaved,
}: PostComposerModalProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const defaultMemberId = useMemo(() => {
    if (editingPost?.author_member_id) return editingPost.author_member_id;
    const linked = members.find((m) => m.user_id === currentUserId);
    return linked?.id ?? members[0]?.id ?? "";
  }, [editingPost, members, currentUserId]);

  const [caption, setCaption] = useState(editingPost?.caption ?? "");
  const [memoryDate, setMemoryDate] = useState(toDateInputValue(editingPost?.memory_date));
  const [authorMemberId, setAuthorMemberId] = useState<string>(defaultMemberId);

  const [selectedTagSlugs, setSelectedTagSlugs] = useState<string[]>(
    editingPost?.tags.map((t) => t.slug) ?? []
  );
  const [customTagInput, setCustomTagInput] = useState("");

  const [keptMedia, setKeptMedia] = useState<PostMedia[]>(editingPost?.media ?? []);
  const [removedMediaIds, setRemovedMediaIds] = useState<PostMedia[]>([]);
  const [pendingFiles, setPendingFiles] = useState<PendingFile[]>([]);

  const [submitting, setSubmitting] = useState(false);
  const [statusText, setStatusText] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Merge suggested tags + DB tags + any newly added custom slugs
  const allTagOptions = useMemo(() => {
    const map = new Map<string, { slug: string; name: string; color: string }>();
    for (const s of SUGGESTED_TAGS) {
      map.set(s.slug, s);
    }
    for (const t of existingTags) {
      map.set(t.slug, { slug: t.slug, name: t.name, color: t.color });
    }
    for (const slug of selectedTagSlugs) {
      if (!map.has(slug)) {
        map.set(slug, { slug, name: slug, color: pickTagColor(slug) });
      }
    }
    return Array.from(map.values());
  }, [existingTags, selectedTagSlugs]);

  function handleSelectFiles(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;

    const newPending: PendingFile[] = files.map((file) => ({
      localId: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
      file,
      previewUrl: URL.createObjectURL(file),
      isVideo: file.type.startsWith("video/") || /\.(mp4|mov|webm|m4v)$/i.test(file.name),
      progress: 0,
      status: "queued",
    }));

    setPendingFiles((prev) => [...prev, ...newPending]);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  function removePendingFile(localId: string) {
    setPendingFiles((prev) => {
      const target = prev.find((f) => f.localId === localId);
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((f) => f.localId !== localId);
    });
  }

  function removeKeptMedia(media: PostMedia) {
    setKeptMedia((prev) => prev.filter((m) => m.id !== media.id));
    setRemovedMediaIds((prev) => [...prev, media]);
  }

  function toggleTag(slug: string) {
    setSelectedTagSlugs((prev) =>
      prev.includes(slug) ? prev.filter((s) => s !== slug) : [...prev, slug]
    );
  }

  function handleAddCustomTag() {
    const slug = normalizeTagSlug(customTagInput);
    if (!slug) return;
    if (!selectedTagSlugs.includes(slug)) {
      setSelectedTagSlugs((prev) => [...prev, slug]);
    }
    setCustomTagInput("");
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!caption.trim() && keptMedia.length === 0 && pendingFiles.length === 0) {
      setError("Hãy viết vài dòng kỷ niệm hoặc chọn ít nhất 1 ảnh/video nhé!");
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const supabase = createClient();

      // 1. Upload all new files directly to Google Drive (original quality)
      const uploadedMediaList: UploadedDriveMedia[] = [];
      for (let i = 0; i < pendingFiles.length; i += 1) {
        const pf = pendingFiles[i];
        setStatusText(
          `Đang tải lên Google Drive (${i + 1}/${pendingFiles.length}): ${pf.file.name}`
        );
        setPendingFiles((prev) =>
          prev.map((item) =>
            item.localId === pf.localId ? { ...item, status: "uploading", progress: 1 } : item
          )
        );

        const uploaded = await uploadFileToDrive(pf.file, {
          memoryDate,
          onProgress: (pct) => {
            setPendingFiles((prev) =>
              prev.map((item) =>
                item.localId === pf.localId ? { ...item, progress: pct } : item
              )
            );
          },
        });

        uploadedMediaList.push(uploaded);
        setPendingFiles((prev) =>
          prev.map((item) =>
            item.localId === pf.localId ? { ...item, status: "done", progress: 100 } : item
          )
        );
      }

      setStatusText("Đang lưu kỷ niệm...");

      // 2. Ensure all selected tags exist in Supabase `tags` table
      const tagIds: string[] = [];
      if (selectedTagSlugs.length > 0) {
        const tagRows = selectedTagSlugs.map((slug) => {
          const found = allTagOptions.find((t) => t.slug === slug);
          return {
            slug,
            name: found?.name ?? slug,
            color: found?.color ?? pickTagColor(slug),
          };
        });

        const { data: upsertedTags, error: tagErr } = await supabase
          .from("tags")
          .upsert(tagRows, { onConflict: "slug" })
          .select("id, slug");

        if (tagErr) throw new Error(`Lỗi lưu thẻ: ${tagErr.message}`);
        for (const t of upsertedTags ?? []) {
          tagIds.push(t.id);
        }
      }

      // Build memory_date timestamp (keep noon local time so date doesn't shift across timezones)
      const memoryIso = new Date(`${memoryDate}T12:00:00`).toISOString();

      let postId = editingPost?.id ?? "";

      if (editingPost) {
        const { error: updateErr } = await supabase
          .from("posts")
          .update({
            caption: caption.trim(),
            memory_date: memoryIso,
            author_member_id: authorMemberId || null,
          })
          .eq("id", editingPost.id);

        if (updateErr) throw new Error(`Lỗi cập nhật bài viết: ${updateErr.message}`);

        // Remove deleted media from DB & move to Drive Trash
        if (removedMediaIds.length > 0) {
          const idsToDelete = removedMediaIds.map((m) => m.id);
          await supabase.from("post_media").delete().in("id", idsToDelete);
          await fetch("/api/drive/delete", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              driveFileIds: removedMediaIds.map((m) => m.drive_file_id),
            }),
          }).catch(() => {});
        }

        // Replace post tags
        await supabase.from("post_tags").delete().eq("post_id", editingPost.id);
      } else {
        const { data: createdPost, error: postErr } = await supabase
          .from("posts")
          .insert({
            pet_id: petId,
            author_member_id: authorMemberId || null,
            created_by_user_id: currentUserId,
            caption: caption.trim(),
            memory_date: memoryIso,
          })
          .select("id")
          .single();

        if (postErr || !createdPost) {
          throw new Error(postErr?.message || "Không thể tạo bài viết.");
        }
        postId = createdPost.id;
      }

      // 3. Insert newly uploaded media rows
      if (uploadedMediaList.length > 0) {
        const startOrder = keptMedia.length;
        const mediaRows = uploadedMediaList.map((m, idx) => ({
          post_id: postId,
          pet_id: petId,
          media_type: m.mediaType,
          drive_file_id: m.driveFileId,
          file_name: m.fileName,
          mime_type: m.mimeType,
          file_size: m.fileSize,
          width: m.width,
          height: m.height,
          duration_ms: m.durationMs,
          sort_order: startOrder + idx,
          captured_at: memoryIso,
        }));

        const { error: mediaErr } = await supabase.from("post_media").insert(mediaRows);
        if (mediaErr) throw new Error(`Lỗi lưu thông tin ảnh/video: ${mediaErr.message}`);
      }

      // 4. Insert post_tags
      if (tagIds.length > 0) {
        const { error: ptErr } = await supabase.from("post_tags").insert(
          tagIds.map((tagId) => ({ post_id: postId, tag_id: tagId }))
        );
        if (ptErr) throw new Error(`Lỗi gắn thẻ cho bài viết: ${ptErr.message}`);
      }

      // 5. Notify other family members when a new memory post is created (non-blocking)
      if (!editingPost && postId) {
        fetch("/api/notifications/post-created", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ postId }),
        }).catch(() => {});
      }

      // Cleanup object URLs
      pendingFiles.forEach((pf) => URL.revokeObjectURL(pf.previewUrl));
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Đã xảy ra lỗi khi lưu bài viết.");
      setSubmitting(false);
      setStatusText(null);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-[#3B2B23]/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="bg-white w-full sm:max-w-xl max-h-[92vh] rounded-t-[32px] sm:rounded-[32px] border-2 border-[#F5E6DC] shadow-2xl flex flex-col overflow-hidden">
        {/* Modal Header */}
        <div className="px-5 py-4 border-b border-[#F5E6DC] flex items-center justify-between bg-[#FFFBF5]">
          <h2 className="font-display text-lg font-extrabold text-[#4A3B32]">
            {editingPost ? "Chỉnh sửa kỷ niệm" : "Ghi lại khoảnh khắc mới 🐾"}
          </h2>
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            className="p-2 rounded-full hover:bg-[#FFE4EC] text-[#7A6458] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="overflow-y-auto p-5 space-y-5 flex-1">
          {/* Author selector */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-extrabold uppercase tracking-wide text-[#9C8275]">
                Người ghi lại khoảnh khắc
              </label>
              {members.length === 0 && (
                <Link
                  href="/settings"
                  className="text-xs font-bold text-[#D96B84] underline"
                >
                  + Thêm Ba / Mẹ trong Cài đặt
                </Link>
              )}
            </div>
            {members.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {members.map((m) => {
                  const active = authorMemberId === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setAuthorMemberId(m.id)}
                      className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-extrabold border-2 transition-all cursor-pointer ${
                        active
                          ? "border-[#4A3B32] scale-105 shadow-xs"
                          : "border-transparent opacity-70 hover:opacity-100"
                      }`}
                      style={{ backgroundColor: m.badge_color }}
                    >
                      <span>{m.avatar_emoji}</span>
                      <span className="text-[#4A3B32]">{m.display_name}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Memory Date */}
          <div>
            <label className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide text-[#9C8275] mb-1.5">
              <Calendar className="w-3.5 h-3.5" />
              Ngày kỷ niệm (có thể chọn ngày cũ để đăng bù)
            </label>
            <input
              type="date"
              required
              value={memoryDate}
              onChange={(e) => setMemoryDate(e.target.value)}
              className="px-4 py-2 rounded-2xl bg-[#FFFBF5] border border-[#F0DDD0] text-sm font-bold text-[#4A3B32] focus:outline-none focus:ring-2 focus:ring-[#FFB5C2]"
            />
          </div>

          {/* Caption */}
          <div>
            <label className="block text-xs font-extrabold uppercase tracking-wide text-[#9C8275] mb-1.5">
              Câu chuyện hôm nay
            </label>
            <textarea
              rows={3}
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder="Hôm nay bé mèo làm trò gì dễ thương nào?..."
              className="w-full px-4 py-3 rounded-2xl bg-[#FFFBF5] border border-[#F0DDD0] text-sm font-semibold text-[#4A3B32] focus:outline-none focus:ring-2 focus:ring-[#FFB5C2] resize-none"
            />
          </div>

          {/* Photos & Videos Picker */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-extrabold uppercase tracking-wide text-[#9C8275]">
                Ảnh & Video (lưu chất lượng gốc trên Google Drive)
              </label>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*,video/*"
                multiple
                onChange={handleSelectFiles}
                className="hidden"
              />
              <button
                type="button"
                disabled={submitting}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#FFE4EC] hover:bg-[#FFD1DC] text-xs font-extrabold text-[#4A3B32] transition-colors cursor-pointer"
              >
                <ImagePlus className="w-4 h-4" />
                Chọn ảnh / video
              </button>
            </div>

            {(keptMedia.length > 0 || pendingFiles.length > 0) && (
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5 mt-2">
                {keptMedia.map((media) => (
                  <div
                    key={media.id}
                    className="relative aspect-square rounded-2xl overflow-hidden bg-[#FFF0E6] border border-[#F0DDD0]"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={getDriveThumbnailUrl(media.drive_file_id, 400)}
                      alt={media.file_name}
                      className="w-full h-full object-cover"
                    />
                    {media.media_type === "video" && (
                      <span className="absolute bottom-1.5 left-1.5 px-1.5 py-0.5 rounded-md bg-black/65 text-white text-[10px] font-bold flex items-center gap-0.5">
                        <Film className="w-3 h-3" /> Video
                      </span>
                    )}
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => removeKeptMedia(media)}
                      className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-black/60 text-white flex items-center justify-center hover:bg-black/80 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}

                {pendingFiles.map((pf) => (
                  <div
                    key={pf.localId}
                    className="relative aspect-square rounded-2xl overflow-hidden bg-[#FFF0E6] border border-[#F0DDD0]"
                  >
                    {pf.isVideo ? (
                      <video
                        src={pf.previewUrl}
                        muted
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={pf.previewUrl}
                        alt={pf.file.name}
                        className="w-full h-full object-cover"
                      />
                    )}
                    {pf.isVideo && (
                      <span className="absolute bottom-1.5 left-1.5 px-1.5 py-0.5 rounded-md bg-black/65 text-white text-[10px] font-bold flex items-center gap-0.5">
                        <Film className="w-3 h-3" /> Video
                      </span>
                    )}
                    {pf.status === "uploading" && (
                      <div className="absolute inset-0 bg-black/55 flex flex-col items-center justify-center text-white text-xs font-extrabold">
                        <span>{pf.progress}%</span>
                        <div className="w-3/4 h-1.5 bg-white/30 rounded-full mt-1 overflow-hidden">
                          <div
                            className="h-full bg-[#FFB5C2] transition-all"
                            style={{ width: `${pf.progress}%` }}
                          />
                        </div>
                      </div>
                    )}
                    {!submitting && (
                      <button
                        type="button"
                        onClick={() => removePendingFile(pf.localId)}
                        className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-black/60 text-white flex items-center justify-center hover:bg-black/80 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Tags */}
          <div>
            <label className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide text-[#9C8275] mb-2">
              <Hash className="w-3.5 h-3.5" />
              Gắn thẻ (Tags)
            </label>
            <div className="flex flex-wrap gap-1.5 mb-2.5">
              {allTagOptions.map((tag) => {
                const selected = selectedTagSlugs.includes(tag.slug);
                return (
                  <button
                    key={tag.slug}
                    type="button"
                    onClick={() => toggleTag(tag.slug)}
                    className={`px-3 py-1 rounded-full text-xs font-bold border-2 transition-all cursor-pointer ${
                      selected
                        ? "border-[#4A3B32] text-[#4A3B32] shadow-2xs"
                        : "border-transparent text-[#6E5A4F] opacity-70 hover:opacity-100"
                    }`}
                    style={{ backgroundColor: selected ? tag.color : "#F7F1EB" }}
                  >
                    #{tag.name}
                  </button>
                );
              })}
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                value={customTagInput}
                onChange={(e) => setCustomTagInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleAddCustomTag();
                  }
                }}
                placeholder="Thêm thẻ mới (vd: tam-nang, ngu-nuong)..."
                className="flex-1 px-3.5 py-2 rounded-2xl bg-[#FFFBF5] border border-[#F0DDD0] text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-[#D4B5FF]"
              />
              <button
                type="button"
                onClick={handleAddCustomTag}
                className="inline-flex items-center gap-1 px-3.5 py-2 rounded-2xl bg-[#EFE4FF] hover:bg-[#E1CCFF] text-xs font-extrabold text-[#4A3B32] cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Thêm thẻ
              </button>
            </div>
          </div>

          {error && (
            <div className="p-3.5 rounded-2xl bg-[#FFF0F3] border border-[#FFB5C2] text-xs font-bold text-[#B53D56]">
              {error}
            </div>
          )}

          {statusText && (
            <div className="p-3.5 rounded-2xl bg-[#FFF8E1] border border-[#FFE699] text-xs font-bold text-[#7A5D18] flex items-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin shrink-0" />
              <span className="truncate">{statusText}</span>
            </div>
          )}

          <div className="pt-2 flex items-center justify-end gap-2.5">
            <button
              type="button"
              disabled={submitting}
              onClick={onClose}
              className="px-4 py-2.5 rounded-2xl bg-[#F7F1EB] hover:bg-[#EFE4DB] text-sm font-bold text-[#6E5A4F] cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-[#FFB5C2] hover:bg-[#FFA0B1] disabled:opacity-60 text-[#4A3B32] font-display font-extrabold text-sm shadow-xs cursor-pointer"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Đang lưu...
                </>
              ) : (
                <>
                  <Send className="w-4 h-4" />
                  {editingPost ? "Cập nhật kỷ niệm" : "Đăng kỷ niệm"}
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
