"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Calendar,
  Edit3,
  Film,
  Link2,
  Loader2,
  Plus,
  Sparkles,
  Trash2,
  Trophy,
} from "lucide-react";
import type {
  GalleryMediaItem,
  Pet,
  PostWithRelations,
} from "@/src/types/database";
import {
  MILESTONE_COLORS,
  MILESTONE_EMOJI_PRESETS,
  MILESTONE_PRESETS,
  type Milestone,
} from "@/src/types/phase3";
import { createClient } from "@/src/utils/supabase/client";
import { flattenPostsToGallery } from "@/src/lib/gallery-utils";
import { getDriveThumbnailUrl } from "@/src/lib/drive-urls";
import { formatAgeAtMemory, formatDateVi } from "@/src/lib/date-utils";
import { formatLocalDateISO } from "@/src/lib/health-utils";
import { MediaLightbox } from "@/src/components/gallery/MediaLightbox";

interface MilestonesBoardProps {
  pet: Pet;
  initialMilestones: Milestone[];
  posts: PostWithRelations[];
  currentUserId: string | null;
}

type UnifiedMilestoneItem =
  | {
      kind: "manual";
      id: string;
      date: string;
      milestone: Milestone;
      linkedPost: PostWithRelations | null;
    }
  | {
      kind: "auto-post";
      id: string;
      date: string;
      post: PostWithRelations;
      tagBadge: string;
    };

export function MilestonesBoard({
  pet,
  initialMilestones,
  posts,
  currentUserId,
}: MilestonesBoardProps) {
  const router = useRouter();
  const isAuthenticated = Boolean(currentUserId);

  const [milestones, setMilestones] = useState<Milestone[]>(initialMilestones);
  const [filterMode, setFilterMode] = useState<"all" | "manual" | "auto">("all");
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [title, setTitle] = useState("");
  const [milestoneDate, setMilestoneDate] = useState(() => formatLocalDateISO());
  const [iconEmoji, setIconEmoji] = useState("🏆");
  const [badgeColor, setBadgeColor] = useState(MILESTONE_COLORS[0].value);
  const [description, setDescription] = useState("");
  const [linkedPostId, setLinkedPostId] = useState("");

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lightboxState, setLightboxState] = useState<{
    items: GalleryMediaItem[];
    index: number;
  } | null>(null);

  const postMap = useMemo(() => new Map(posts.map((p) => [p.id, p])), [posts]);

  const unifiedItems = useMemo(() => {
    const linkedIds = new Set(
      milestones.map((m) => m.linked_post_id).filter((id): id is string => Boolean(id))
    );

    const list: UnifiedMilestoneItem[] = [];

    for (const m of milestones) {
      list.push({
        kind: "manual",
        id: `m-${m.id}`,
        date: m.milestone_date,
        milestone: m,
        linkedPost: m.linked_post_id ? postMap.get(m.linked_post_id) ?? null : null,
      });
    }

    // Automatically include posts tagged #lan-dau-tien or #sinh-nhat (if not already linked)
    for (const post of posts) {
      if (linkedIds.has(post.id)) continue;
      const matchedTag = post.tags.find(
        (t) => t.slug === "lan-dau-tien" || t.slug === "sinh-nhat"
      );
      if (!matchedTag) continue;

      const dateOnly = post.memory_date.slice(0, 10);
      list.push({
        kind: "auto-post",
        id: `p-${post.id}`,
        date: dateOnly,
        post,
        tagBadge: `#${matchedTag.name}`,
      });
    }

    return list
      .filter((item) => {
        if (filterMode === "manual") return item.kind === "manual";
        if (filterMode === "auto") return item.kind === "auto-post";
        return true;
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [milestones, posts, postMap, filterMode]);

  const autoCount = useMemo(() => {
    const linkedIds = new Set(
      milestones.map((m) => m.linked_post_id).filter((id): id is string => Boolean(id))
    );
    return posts.filter(
      (p) =>
        !linkedIds.has(p.id) &&
        p.tags.some((t) => t.slug === "lan-dau-tien" || t.slug === "sinh-nhat")
    ).length;
  }, [milestones, posts]);

  function openNewForm() {
    setEditingId(null);
    setTitle("");
    setMilestoneDate(formatLocalDateISO());
    setIconEmoji("🏆");
    setBadgeColor(MILESTONE_COLORS[0].value);
    setDescription("");
    setLinkedPostId("");
    setError(null);
    setShowForm(true);
  }

  function openEditForm(m: Milestone) {
    setEditingId(m.id);
    setTitle(m.title);
    setMilestoneDate(m.milestone_date);
    setIconEmoji(m.icon_emoji);
    setBadgeColor(m.badge_color);
    setDescription(m.description ?? "");
    setLinkedPostId(m.linked_post_id ?? "");
    setError(null);
    setShowForm(true);
  }

  function applyPreset(preset: (typeof MILESTONE_PRESETS)[number]) {
    setTitle(preset.title);
    setIconEmoji(preset.icon_emoji);
    setBadgeColor(preset.badge_color);
    setDescription(preset.description);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) {
      setError("Vui lòng nhập tên cột mốc.");
      return;
    }

    setSaving(true);
    setError(null);

    const payload = {
      pet_id: pet.id,
      title: title.trim(),
      milestone_date: milestoneDate,
      icon_emoji: iconEmoji,
      badge_color: badgeColor,
      description: description.trim() || null,
      linked_post_id: linkedPostId || null,
    };

    const supabase = createClient();

    if (editingId) {
      const { data, error: updErr } = await supabase
        .from("milestones")
        .update(payload)
        .eq("id", editingId)
        .select("*")
        .single();

      if (updErr || !data) {
        setError(updErr?.message || "Không thể cập nhật cột mốc.");
        setSaving(false);
        return;
      }

      setMilestones((prev) =>
        prev.map((m) => (m.id === editingId ? (data as Milestone) : m))
      );
    } else {
      const { data, error: insErr } = await supabase
        .from("milestones")
        .insert({
          ...payload,
          created_by_user_id: currentUserId,
        })
        .select("*")
        .single();

      if (insErr || !data) {
        setError(insErr?.message || "Không thể thêm cột mốc.");
        setSaving(false);
        return;
      }

      setMilestones((prev) => [data as Milestone, ...prev]);
    }

    setSaving(false);
    setShowForm(false);
    setEditingId(null);
    router.refresh();
  }

  async function handleDelete(m: Milestone) {
    const ok = window.confirm(`Xóa cột mốc "${m.title}"?`);
    if (!ok) return;

    const supabase = createClient();
    const { error: delErr } = await supabase.from("milestones").delete().eq("id", m.id);
    if (delErr) {
      window.alert(`Không thể xóa cột mốc: ${delErr.message}`);
      return;
    }

    setMilestones((prev) => prev.filter((item) => item.id !== m.id));
    router.refresh();
  }

  function openPostLightbox(post: PostWithRelations, index: number = 0) {
    if (post.media.length === 0) return;
    setLightboxState({ items: flattenPostsToGallery([post]), index });
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#4A3B32] flex items-center gap-2.5">
            <Trophy className="w-7 h-7 text-[#E6A23C]" />
            Cột mốc cuộc đời của {pet.name}
          </h1>
          <p className="text-xs sm:text-sm text-[#8B756A] mt-0.5">
            Lưu giữ những lần đầu tiên và dấu ấn trưởng thành đáng nhớ nhất
          </p>
        </div>

        {isAuthenticated && (
          <button
            type="button"
            onClick={openNewForm}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[#FFE699] hover:bg-[#FFD966] text-[#4A3B32] font-display font-extrabold text-sm shadow-xs transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4 stroke-[3]" />
            Thêm cột mốc mới
          </button>
        )}
      </div>

      {/* Add / Edit Form */}
      {showForm && isAuthenticated && (
        <form
          onSubmit={handleSave}
          className="bg-white rounded-[32px] border-2 border-[#FFE699] p-5 sm:p-6 shadow-xs space-y-4"
        >
          <p className="font-display font-extrabold text-base text-[#4A3B32]">
            {editingId ? "Chỉnh sửa cột mốc" : "Ghi nhận cột mốc mới 🏆"}
          </p>

          {!editingId && (
            <div>
              <p className="text-[11px] font-extrabold uppercase text-[#9C8275] mb-1.5">
                Gợi ý cột mốc nhanh:
              </p>
              <div className="flex flex-wrap gap-1.5">
                {MILESTONE_PRESETS.map((preset) => (
                  <button
                    key={preset.title}
                    type="button"
                    onClick={() => applyPreset(preset)}
                    className="px-3 py-1 rounded-full bg-[#FFFBF5] hover:bg-[#FFF6D6] border border-[#F0DDD0] text-xs font-bold text-[#5C4B42] transition-colors cursor-pointer"
                  >
                    {preset.icon_emoji} {preset.title}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-extrabold text-[#6E5A4F] mb-1">
                Tên cột mốc *
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ví dụ: Lần đầu tiên đi tắm"
                className="w-full px-3.5 py-2.5 rounded-2xl bg-[#FFFBF5] border border-[#F0DDD0] text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#FFE699]"
              />
            </div>

            <div>
              <label className="block text-xs font-extrabold text-[#6E5A4F] mb-1">
                Ngày đạt được *
              </label>
              <input
                type="date"
                required
                value={milestoneDate}
                onChange={(e) => setMilestoneDate(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-2xl bg-[#FFFBF5] border border-[#F0DDD0] text-sm font-bold focus:outline-none focus:ring-2 focus:ring-[#FFE699]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-extrabold text-[#6E5A4F] mb-1.5">
                Biểu tượng huy hiệu
              </label>
              <div className="flex flex-wrap gap-1.5">
                {MILESTONE_EMOJI_PRESETS.map((em) => (
                  <button
                    key={em}
                    type="button"
                    onClick={() => setIconEmoji(em)}
                    className={`w-9 h-9 rounded-xl text-base flex items-center justify-center border transition-all cursor-pointer ${
                      iconEmoji === em
                        ? "bg-[#FFF6D6] border-[#E6A23C] scale-105"
                        : "bg-[#FFFBF5] border-[#F0DDD0]"
                    }`}
                  >
                    {em}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-extrabold text-[#6E5A4F] mb-1.5">
                Màu huy hiệu
              </label>
              <div className="flex flex-wrap gap-2">
                {MILESTONE_COLORS.map((c) => (
                  <button
                    key={c.value}
                    type="button"
                    onClick={() => setBadgeColor(c.value)}
                    className={`px-3 py-1.5 rounded-full text-xs font-bold text-[#4A3B32] border-2 cursor-pointer ${
                      badgeColor === c.value ? "border-[#4A3B32] scale-105" : "border-transparent"
                    }`}
                    style={{ backgroundColor: c.value }}
                  >
                    {c.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-extrabold text-[#6E5A4F] mb-1">
              Mô tả ngắn (tùy chọn)
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Cảm xúc của gia đình và phản ứng của bé mèo lúc đó..."
              className="w-full px-3.5 py-2.5 rounded-2xl bg-[#FFFBF5] border border-[#F0DDD0] text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#FFE699] resize-none"
            />
          </div>

          {posts.length > 0 && (
            <div>
              <label className="block text-xs font-extrabold text-[#6E5A4F] mb-1">
                Liên kết với 1 bài viết kỷ niệm (tùy chọn — sẽ lấy ảnh đính kèm hiển thị)
              </label>
              <select
                value={linkedPostId}
                onChange={(e) => setLinkedPostId(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-2xl bg-[#FFFBF5] border border-[#F0DDD0] text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#FFE699]"
              >
                <option value="">— Không liên kết bài viết —</option>
                {posts.map((p) => (
                  <option key={p.id} value={p.id}>
                    {formatDateVi(p.memory_date)} —{" "}
                    {p.caption ? p.caption.slice(0, 60) : "(Bài viết ảnh/video)"}
                  </option>
                ))}
              </select>
            </div>
          )}

          {error && (
            <p className="text-xs font-bold text-[#B53D56] bg-[#FFF0F3] p-2.5 rounded-xl">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setShowForm(false);
                setEditingId(null);
              }}
              className="px-4 py-2 rounded-2xl bg-[#F3ECE6] text-xs font-bold text-[#6E5A4F] cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-2xl bg-[#FFE699] hover:bg-[#FFD966] text-xs font-extrabold text-[#4A3B32] cursor-pointer disabled:opacity-60"
            >
              {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              {editingId ? "Cập nhật cột mốc" : "Lưu cột mốc"}
            </button>
          </div>
        </form>
      )}

      {/* Filter Pills */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setFilterMode("all")}
          className={`px-3.5 py-1.5 rounded-full text-xs font-bold cursor-pointer transition-colors ${
            filterMode === "all"
              ? "bg-[#4A3B32] text-white"
              : "bg-white border border-[#F5E6DC] text-[#6E5A4F]"
          }`}
        >
          Tất cả ({milestones.length + autoCount})
        </button>
        <button
          type="button"
          onClick={() => setFilterMode("manual")}
          className={`px-3.5 py-1.5 rounded-full text-xs font-bold cursor-pointer transition-colors ${
            filterMode === "manual"
              ? "bg-[#FFE699] text-[#4A3B32]"
              : "bg-white border border-[#F5E6DC] text-[#6E5A4F]"
          }`}
        >
          🏆 Cột mốc gia đình tạo ({milestones.length})
        </button>
        <button
          type="button"
          onClick={() => setFilterMode("auto")}
          className={`px-3.5 py-1.5 rounded-full text-xs font-bold cursor-pointer transition-colors ${
            filterMode === "auto"
              ? "bg-[#FFE4EC] text-[#4A3B32]"
              : "bg-white border border-[#F5E6DC] text-[#6E5A4F]"
          }`}
        >
          ✨ Tự động từ #lan-dau-tien / #sinh-nhat ({autoCount})
        </button>
      </div>

      {/* Milestones Timeline List */}
      {unifiedItems.length === 0 ? (
        <div className="bg-white/90 rounded-[32px] border-2 border-dashed border-[#E8D5C8] p-10 text-center space-y-2.5">
          <div className="w-14 h-14 rounded-3xl bg-[#FFF6D6] mx-auto flex items-center justify-center text-[#D97706]">
            <Trophy className="w-7 h-7" />
          </div>
          <h3 className="font-display text-lg font-extrabold text-[#4A3B32]">
            Chưa có cột mốc nào được ghi nhận
          </h3>
          <p className="text-xs sm:text-sm text-[#8B756A] max-w-md mx-auto">
            {isAuthenticated
              ? "Thêm cột mốc mới ở trên, hoặc gắn thẻ #lan-dau-tien / #sinh-nhat cho bài viết ở trang Nhật ký để tự động xuất hiện tại đây nhé!"
              : "Gia đình sẽ sớm cập nhật những dấu mốc trưởng thành đầu tiên của bé mèo!"}
          </p>
        </div>
      ) : (
        <div className="relative pl-6 sm:pl-8 space-y-5 before:content-[''] before:absolute before:left-[11px] sm:before:left-[15px] before:top-4 before:bottom-4 before:w-0.5 before:bg-[#F0DDD0]">
          {unifiedItems.map((item) => {
            if (item.kind === "manual") {
              const m = item.milestone;
              const age = formatAgeAtMemory(pet.birth_date, m.milestone_date);
              const canManage = Boolean(
                currentUserId && m.created_by_user_id === currentUserId
              );
              const cover = item.linkedPost?.media[0];

              return (
                <article
                  key={item.id}
                  className="relative bg-white/95 rounded-[28px] border-2 border-[#F5E6DC] p-4 sm:p-5 shadow-xs"
                >
                  {/* Timeline Dot */}
                  <span
                    className="absolute -left-[31px] sm:-left-[39px] top-6 w-5 h-5 rounded-full border-4 border-[#FFFBF5] shadow-xs"
                    style={{ backgroundColor: m.badge_color }}
                  />

                  <div className="flex items-start gap-4">
                    <div
                      className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl flex items-center justify-center text-2xl shrink-0 shadow-2xs"
                      style={{ backgroundColor: m.badge_color }}
                    >
                      {m.icon_emoji}
                    </div>

                    <div className="flex-1 min-w-0 space-y-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="inline-flex items-center gap-1 text-xs font-bold text-[#8B756A]">
                            <Calendar className="w-3.5 h-3.5 text-[#E6A23C]" />
                            {formatDateVi(m.milestone_date)}
                          </span>
                          {age && (
                            <span className="px-2 py-0.5 rounded-full bg-[#FFF8E1] border border-[#FFE699] text-[11px] font-bold text-[#7A5D18]">
                              Lúc {age}
                            </span>
                          )}
                        </div>

                        {canManage && (
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => openEditForm(m)}
                              title="Chỉnh sửa cột mốc"
                              className="p-1.5 rounded-xl text-[#8B756A] hover:bg-[#FFF0E6] hover:text-[#4A3B32] cursor-pointer"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(m)}
                              title="Xóa cột mốc"
                              className="p-1.5 rounded-xl text-[#8B756A] hover:bg-[#FFF0F3] hover:text-[#D94A6B] cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        )}
                      </div>

                      <h3 className="font-display font-extrabold text-base sm:text-lg text-[#4A3B32]">
                        {m.title}
                      </h3>

                      {m.description && (
                        <p className="text-xs sm:text-sm text-[#6E5A4F] leading-relaxed whitespace-pre-wrap">
                          {m.description}
                        </p>
                      )}

                      {item.linkedPost && (
                        <div className="pt-2 flex items-center gap-3">
                          {cover && (
                            <button
                              type="button"
                              onClick={() => openPostLightbox(item.linkedPost!, 0)}
                              className="relative w-16 h-16 rounded-2xl overflow-hidden bg-[#FFF0E6] border border-[#F0DDD0] shrink-0 cursor-pointer hover:scale-105 transition-transform"
                            >
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={getDriveThumbnailUrl(cover.drive_file_id, 300)}
                                alt={m.title}
                                className="w-full h-full object-cover"
                              />
                              {cover.media_type === "video" && (
                                <span className="absolute bottom-1 right-1 w-4 h-4 rounded-full bg-black/65 text-white flex items-center justify-center">
                                  <Film className="w-2.5 h-2.5" />
                                </span>
                              )}
                            </button>
                          )}
                          <Link
                            href={`/#post-${item.linkedPost.id}`}
                            className="inline-flex items-center gap-1 text-xs font-extrabold text-[#D96B84] hover:underline"
                          >
                            <Link2 className="w-3.5 h-3.5" />
                            Xem bài viết kỷ niệm gốc
                          </Link>
                        </div>
                      )}
                    </div>
                  </div>
                </article>
              );
            }

            // Auto-aggregated milestone from #lan-dau-tien or #sinh-nhat post
            const post = item.post;
            const age = formatAgeAtMemory(pet.birth_date, post.memory_date);
            const cover = post.media[0];
            const isBirthday = item.tagBadge === "#sinh-nhat";

            return (
              <article
                key={item.id}
                className="relative bg-gradient-to-br from-white to-[#FFF8FA] rounded-[28px] border-2 border-[#FFD1DC] p-4 sm:p-5 shadow-xs"
              >
                <span className="absolute -left-[31px] sm:-left-[39px] top-6 w-5 h-5 rounded-full border-4 border-[#FFFBF5] bg-[#FFB5C2] shadow-xs" />

                <div className="flex items-start gap-4">
                  <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-[#FFE4EC] flex items-center justify-center text-2xl shrink-0 shadow-2xs">
                    {isBirthday ? "🎂" : "✨"}
                  </div>

                  <div className="flex-1 min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-[#8B756A]">
                        <Calendar className="w-3.5 h-3.5 text-[#FF8FA3]" />
                        {formatDateVi(post.memory_date)}
                      </span>
                      {age && (
                        <span className="px-2 py-0.5 rounded-full bg-[#FFF8E1] border border-[#FFE699] text-[11px] font-bold text-[#7A5D18]">
                          Lúc {age}
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FFE4EC] text-[11px] font-extrabold text-[#8A4154]">
                        <Sparkles className="w-3 h-3" />
                        Tự động từ {item.tagBadge}
                      </span>
                    </div>

                    <p className="text-sm sm:text-base font-bold text-[#4A3B32] leading-snug whitespace-pre-wrap">
                      {post.caption || `Kỷ niệm ${item.tagBadge} ngày ${formatDateVi(post.memory_date)}`}
                    </p>

                    <div className="pt-1.5 flex items-center gap-3">
                      {cover && (
                        <button
                          type="button"
                          onClick={() => openPostLightbox(post, 0)}
                          className="relative w-16 h-16 rounded-2xl overflow-hidden bg-[#FFF0E6] border border-[#F0DDD0] shrink-0 cursor-pointer hover:scale-105 transition-transform"
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={getDriveThumbnailUrl(cover.drive_file_id, 300)}
                            alt={post.caption || pet.name}
                            className="w-full h-full object-cover"
                          />
                          {cover.media_type === "video" && (
                            <span className="absolute bottom-1 right-1 w-4 h-4 rounded-full bg-black/65 text-white flex items-center justify-center">
                              <Film className="w-2.5 h-2.5" />
                            </span>
                          )}
                        </button>
                      )}
                      <Link
                        href={`/#post-${post.id}`}
                        className="inline-flex items-center gap-1 text-xs font-extrabold text-[#D96B84] hover:underline"
                      >
                        <Link2 className="w-3.5 h-3.5" />
                        Mở trong Nhật ký
                      </Link>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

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
    </div>
  );
}
