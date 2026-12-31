"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Link2, Loader2, Plus, Trash2, Users } from "lucide-react";
import { MEMBER_BADGE_COLORS, type FamilyMember } from "@/src/types/database";
import { createClient } from "@/src/utils/supabase/client";

interface FamilyMembersManagerProps {
  initialMembers: FamilyMember[];
  currentUserId: string;
}

const EMOJI_PRESETS = ["👨", "👩", "🧑", "👧", "👦", "🐾", "💖", "📸"];

export function FamilyMembersManager({
  initialMembers,
  currentUserId,
}: FamilyMembersManagerProps) {
  const router = useRouter();
  const [members, setMembers] = useState<FamilyMember[]>(initialMembers);
  const [displayName, setDisplayName] = useState("");
  const [avatarEmoji, setAvatarEmoji] = useState("👨");
  const [badgeColor, setBadgeColor] = useState(MEMBER_BADGE_COLORS[0].value);
  const [linkToMe, setLinkToMe] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleAddMember(e: React.FormEvent) {
    e.preventDefault();
    if (!displayName.trim()) return;

    setSubmitting(true);
    setError(null);

    const supabase = createClient();

    // If linking to current user, clear previous link on members owned by this user first
    if (linkToMe) {
      await supabase
        .from("family_members")
        .update({ user_id: null })
        .eq("user_id", currentUserId)
        .eq("created_by_user_id", currentUserId);
    }

    const { data, error: insertError } = await supabase
      .from("family_members")
      .insert({
        display_name: displayName.trim(),
        avatar_emoji: avatarEmoji,
        badge_color: badgeColor,
        user_id: linkToMe ? currentUserId : null,
        created_by_user_id: currentUserId,
        sort_order: members.length,
      })
      .select()
      .single();

    if (insertError || !data) {
      setError(insertError?.message || "Không thể thêm thành viên.");
      setSubmitting(false);
      return;
    }

    setMembers((prev) => {
      const updated = linkToMe
        ? prev.map((m) => (m.user_id === currentUserId ? { ...m, user_id: null } : m))
        : prev;
      return [...updated, data as FamilyMember];
    });
    setDisplayName("");
    setLinkToMe(false);
    setSubmitting(false);
    router.refresh();
  }

  async function handleLinkToCurrentAccount(memberId: string) {
    const supabase = createClient();
    await supabase
      .from("family_members")
      .update({ user_id: null })
      .eq("user_id", currentUserId)
      .eq("created_by_user_id", currentUserId);

    const { error: updateError } = await supabase
      .from("family_members")
      .update({ user_id: currentUserId })
      .eq("id", memberId);

    if (updateError) {
      setError(updateError.message);
      return;
    }

    setMembers((prev) =>
      prev.map((m) => ({
        ...m,
        user_id:
          m.id === memberId
            ? currentUserId
            : m.user_id === currentUserId
              ? null
              : m.user_id,
      }))
    );
    router.refresh();
  }

  async function handleDeleteMember(memberId: string) {
    const supabase = createClient();
    const { error: delError } = await supabase
      .from("family_members")
      .delete()
      .eq("id", memberId);

    if (delError) {
      setError(delError.message);
      return;
    }

    setMembers((prev) => prev.filter((m) => m.id !== memberId));
    router.refresh();
  }

  return (
    <section className="bg-white rounded-[32px] border-2 border-[#F5E6DC] p-6 sm:p-7 shadow-xs space-y-5">
      <div>
        <h2 className="font-display text-xl font-extrabold text-[#4A3B32] flex items-center gap-2">
          <Users className="w-5 h-5 text-[#D9779B]" />
          Thành viên gia đình (Người đăng)
        </h2>
        <p className="text-xs sm:text-sm text-[#8B756A] mt-0.5">
          Thêm Ba, Mẹ hoặc các thành viên khác để chọn nhanh khi đăng bài. Bạn có thể gắn 1
          thành viên làm mặc định cho tài khoản đang đăng nhập này.
        </p>
      </div>

      {/* Existing members list */}
      {members.length === 0 ? (
        <div className="p-4 rounded-2xl bg-[#FFFBF5] border border-dashed border-[#E8D5C8] text-sm text-[#8B756A] text-center">
          Chưa có thành viên nào. Hãy thêm ví dụ <strong>Ba</strong>, <strong>Mẹ</strong> ở bên dưới nhé!
        </div>
      ) : (
        <div className="space-y-2.5">
          {members.map((member) => {
            const isLinkedToMe = member.user_id === currentUserId;
            const isOwner = member.created_by_user_id === currentUserId;
            return (
              <div
                key={member.id}
                className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-[#FFFBF5] border border-[#F0DDD0]"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className="w-10 h-10 rounded-2xl flex items-center justify-center text-lg shrink-0 shadow-2xs"
                    style={{ backgroundColor: member.badge_color }}
                  >
                    {member.avatar_emoji}
                  </span>
                  <div className="min-w-0">
                    <p className="font-bold text-sm text-[#4A3B32] truncate">
                      {member.display_name}
                    </p>
                    {isLinkedToMe && (
                      <span className="inline-block text-[11px] font-bold text-[#2D6A4F] bg-[#E8FAF3] px-2 py-0.5 rounded-full">
                        Mặc định cho tài khoản này
                      </span>
                    )}
                  </div>
                </div>

                {isOwner && (
                  <div className="flex items-center gap-1.5 shrink-0">
                    {!isLinkedToMe && (
                      <button
                        type="button"
                        onClick={() => handleLinkToCurrentAccount(member.id)}
                        title="Đặt làm người đăng mặc định cho tài khoản đang đăng nhập"
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white border border-[#E8D5C8] hover:bg-[#E8FAF3] text-xs font-bold text-[#5C4B42] transition-colors cursor-pointer"
                      >
                        <Link2 className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">Gắn tài khoản này</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleDeleteMember(member.id)}
                      title="Xóa thành viên"
                      className="p-2 rounded-xl text-[#A68E82] hover:bg-[#FFF0F3] hover:text-[#D94A6B] transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Add new member form */}
      <form
        onSubmit={handleAddMember}
        className="pt-4 border-t border-[#F7EAE1] space-y-4"
      >
        <p className="text-xs font-extrabold uppercase tracking-wide text-[#9C8275]">
          Thêm thành viên mới
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label className="block text-xs font-bold text-[#6E5A4F] mb-1">
              Tên hiển thị *
            </label>
            <input
              type="text"
              required
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="Ví dụ: Ba, Mẹ, Chị Hai..."
              className="w-full px-4 py-2.5 rounded-2xl bg-[#FFFBF5] border border-[#F0DDD0] text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#D4B5FF]"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#6E5A4F] mb-1">
              Biểu tượng đại diện
            </label>
            <div className="flex flex-wrap gap-1.5">
              {EMOJI_PRESETS.map((em) => (
                <button
                  key={em}
                  type="button"
                  onClick={() => setAvatarEmoji(em)}
                  className={`w-9 h-9 rounded-xl text-base flex items-center justify-center border transition-all cursor-pointer ${
                    avatarEmoji === em
                      ? "bg-[#FFE4EC] border-[#FFB5C2] scale-105 shadow-xs"
                      : "bg-[#FFFBF5] border-[#F0DDD0] hover:bg-[#FFF0E6]"
                  }`}
                >
                  {em}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-[#6E5A4F] mb-1.5">
            Màu thẻ người đăng
          </label>
          <div className="flex flex-wrap gap-2">
            {MEMBER_BADGE_COLORS.map((c) => (
              <button
                key={c.value}
                type="button"
                onClick={() => setBadgeColor(c.value)}
                className={`px-3 py-1.5 rounded-full text-xs font-bold text-[#4A3B32] border-2 transition-all cursor-pointer ${
                  badgeColor === c.value
                    ? "border-[#4A3B32] scale-105"
                    : "border-transparent"
                }`}
                style={{ backgroundColor: c.value }}
              >
                {c.label}
              </button>
            ))}
          </div>
        </div>

        <label className="inline-flex items-center gap-2 text-xs font-bold text-[#6E5A4F] cursor-pointer">
          <input
            type="checkbox"
            checked={linkToMe}
            onChange={(e) => setLinkToMe(e.target.checked)}
            className="rounded accent-[#FF8FA3] w-4 h-4"
          />
          Đặt làm người đăng mặc định cho tài khoản đang đăng nhập này
        </label>

        {error && (
          <p className="text-xs font-bold text-[#B53D56] bg-[#FFF0F3] p-3 rounded-2xl">
            {error}
          </p>
        )}

        <div>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-[#D4B5FF] hover:bg-[#C39CFF] disabled:opacity-60 text-[#4A3B32] font-display font-extrabold text-sm shadow-xs transition-colors cursor-pointer"
          >
            {submitting ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Plus className="w-4 h-4" />
            )}
            Thêm thành viên
          </button>
        </div>
      </form>
    </section>
  );
}
