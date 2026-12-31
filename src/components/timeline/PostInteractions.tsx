"use client";

import React, { useMemo, useState, useSyncExternalStore } from "react";
import {
  Eye,
  EyeOff,
  Loader2,
  MessageCircleHeart,
  Send,
  Trash2,
} from "lucide-react";
import type { FamilyMember } from "@/src/types/database";
import {
  REACTION_META,
  type PostComment,
  type ReactionCounts,
  type ReactionType,
} from "@/src/types/phase3";
import { createClient } from "@/src/utils/supabase/client";
import { formatDateVi } from "@/src/lib/date-utils";

const DEVICE_ID_KEY = "chip_journal_device_id";
const REACTIONS_STORE_KEY = "chip_journal_reactions_v1";
const GUEST_NAME_KEY = "chip_journal_guest_name";

// Tiny client store to sync localStorage reactions across cards without setState-in-effect
const reactionListeners = new Set<() => void>();
function subscribeReactions(cb: () => void) {
  reactionListeners.add(cb);
  return () => {
    reactionListeners.delete(cb);
  };
}
function notifyReactions() {
  reactionListeners.forEach((cb) => cb());
}
function getReactionsSnapshot(): string {
  if (typeof window === "undefined") return "{}";
  try {
    return window.localStorage.getItem(REACTIONS_STORE_KEY) || "{}";
  } catch {
    return "{}";
  }
}
function getServerReactionsSnapshot(): string {
  return "{}";
}

function getOrCreateDeviceId(): string {
  if (typeof window === "undefined") return "server-device";
  try {
    const existing = window.localStorage.getItem(DEVICE_ID_KEY);
    if (existing && existing.length >= 8) return existing;
    const generated =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : `dev-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
    window.localStorage.setItem(DEVICE_ID_KEY, generated);
    return generated;
  } catch {
    return `dev-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  }
}

function setStoredReaction(postId: string, type: ReactionType, active: boolean) {
  if (typeof window === "undefined") return;
  try {
    const raw = window.localStorage.getItem(REACTIONS_STORE_KEY);
    const parsed = raw ? (JSON.parse(raw) as Record<string, string[]>) : {};
    const list = new Set(parsed[postId] ?? []);
    if (active) {
      list.add(type);
    } else {
      list.delete(type);
    }
    parsed[postId] = Array.from(list);
    window.localStorage.setItem(REACTIONS_STORE_KEY, JSON.stringify(parsed));
    notifyReactions();
  } catch {
    // Ignore storage quota / private mode errors
  }
}

interface PostInteractionsProps {
  postId: string;
  initialReactions: ReactionCounts;
  initialComments: PostComment[];
  canManagePost: boolean;
  currentUserId: string | null;
  currentFamilyMember: FamilyMember | null;
}

export function PostInteractions({
  postId,
  initialReactions,
  initialComments,
  canManagePost,
  currentUserId,
  currentFamilyMember,
}: PostInteractionsProps) {
  const reactionsJson = useSyncExternalStore(
    subscribeReactions,
    getReactionsSnapshot,
    getServerReactionsSnapshot
  );

  const activeReactions = useMemo(() => {
    try {
      const parsed = JSON.parse(reactionsJson) as Record<string, ReactionType[]>;
      return new Set<ReactionType>(parsed[postId] ?? []);
    } catch {
      return new Set<ReactionType>();
    }
  }, [reactionsJson, postId]);

  const [counts, setCounts] = useState<ReactionCounts>(initialReactions);
  const [reactingType, setReactingType] = useState<ReactionType | null>(null);

  const [comments, setComments] = useState<PostComment[]>(initialComments);
  const [commentsOpen, setCommentsOpen] = useState(initialComments.length > 0);
  const [authorName, setAuthorName] = useState<string>(() => {
    if (currentFamilyMember) return currentFamilyMember.display_name;
    if (typeof window !== "undefined") {
      return window.localStorage.getItem(GUEST_NAME_KEY) ?? "";
    }
    return "";
  });
  const [commentText, setCommentText] = useState("");
  const [honeypot, setHoneypot] = useState("");
  const [lastSubmittedAt, setLastSubmittedAt] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [busyCommentId, setBusyCommentId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const visibleCount = comments.filter((c) => !c.is_hidden).length;
  const hiddenCount = comments.filter((c) => c.is_hidden).length;

  async function handleToggleReaction(type: ReactionType) {
    if (reactingType) return;
    const deviceId = getOrCreateDeviceId();
    const currentlyActive = activeReactions.has(type);
    const nextActive = !currentlyActive;

    // Optimistic update
    setReactingType(type);
    setStoredReaction(postId, type, nextActive);
    setCounts((prev) => ({
      ...prev,
      [type]: Math.max(0, prev[type] + (nextActive ? 1 : -1)),
    }));

    const supabase = createClient();
    const { data, error: rpcErr } = await supabase.rpc("toggle_post_reaction", {
      p_post_id: postId,
      p_device_id: deviceId,
      p_reaction_type: type,
    });

    setReactingType(null);

    if (rpcErr) {
      // Revert optimistic update on error
      setStoredReaction(postId, type, currentlyActive);
      setCounts((prev) => ({
        ...prev,
        [type]: Math.max(0, prev[type] + (currentlyActive ? 1 : -1)),
      }));
      return;
    }

    const result = data as { reacted?: boolean; count?: number } | null;
    if (result && typeof result.count === "number") {
      setStoredReaction(postId, type, Boolean(result.reacted));
      setCounts((prev) => ({
        ...prev,
        [type]: result.count!,
      }));
    }
  }

  async function handleSubmitComment(e: React.FormEvent) {
    e.preventDefault();
    if (honeypot.trim()) return; // Silent bot trap

    const nowMs = Date.now();
    if (nowMs - lastSubmittedAt < 5000) {
      setError("Bạn thao tác hơi nhanh, đợi vài giây rồi gửi tiếp nhé!");
      return;
    }

    const finalName = (
      currentFamilyMember ? currentFamilyMember.display_name : authorName
    ).trim();
    const finalContent = commentText.trim();

    if (!finalName) {
      setError("Hãy nhập tên của bạn để gia đình biết ai gửi lời chúc nhé!");
      return;
    }
    if (!finalContent) {
      setError("Hãy viết vài dòng lời chúc hoặc bình luận nhé!");
      return;
    }

    setSubmitting(true);
    setError(null);

    if (!currentFamilyMember && typeof window !== "undefined") {
      try {
        window.localStorage.setItem(GUEST_NAME_KEY, finalName);
      } catch {
        // ignore
      }
    }

    const supabase = createClient();
    const { data, error: insErr } = await supabase
      .from("post_comments")
      .insert({
        post_id: postId,
        author_name: finalName.slice(0, 60),
        author_emoji: currentFamilyMember?.avatar_emoji ?? "💬",
        content: finalContent.slice(0, 500),
        is_family: Boolean(currentUserId),
        author_user_id: currentUserId,
        is_hidden: false,
      })
      .select("*")
      .single();

    setSubmitting(false);

    if (insErr || !data) {
      setError(
        insErr?.message ||
          "Chưa gửi được lời chúc (hãy đảm bảo đã chạy migration 004 trên Supabase)."
      );
      return;
    }

    setComments((prev) => [...prev, data as PostComment]);
    setCommentText("");
    setLastSubmittedAt(Date.now());

    // Notify post owner about the new comment (non-blocking)
    fetch("/api/notifications/comment-created", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ commentId: data.id }),
    }).catch(() => {});
  }

  async function handleToggleHideComment(comment: PostComment) {
    setBusyCommentId(comment.id);
    const supabase = createClient();
    const nextHidden = !comment.is_hidden;

    const { error: updErr } = await supabase
      .from("post_comments")
      .update({ is_hidden: nextHidden })
      .eq("id", comment.id);

    setBusyCommentId(null);

    if (updErr) {
      window.alert(`Không thể cập nhật bình luận: ${updErr.message}`);
      return;
    }

    setComments((prev) =>
      prev.map((c) => (c.id === comment.id ? { ...c, is_hidden: nextHidden } : c))
    );
  }

  async function handleDeleteComment(comment: PostComment) {
    const ok = window.confirm(`Xóa bình luận của "${comment.author_name}"?`);
    if (!ok) return;

    setBusyCommentId(comment.id);
    const supabase = createClient();
    const { error: delErr } = await supabase
      .from("post_comments")
      .delete()
      .eq("id", comment.id);
    setBusyCommentId(null);

    if (delErr) {
      window.alert(`Không thể xóa bình luận: ${delErr.message}`);
      return;
    }

    setComments((prev) => prev.filter((c) => c.id !== comment.id));
  }

  return (
    <div className="mt-4 pt-3.5 border-t border-[#F7EAE1] space-y-3">
      {/* Reactions + Comments Toggle Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {REACTION_META.map((meta) => {
            const isActive = activeReactions.has(meta.type);
            const count = counts[meta.type];
            return (
              <button
                key={meta.type}
                type="button"
                onClick={() => handleToggleReaction(meta.type)}
                title={meta.label}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-extrabold border transition-all cursor-pointer active:scale-95 ${
                  isActive
                    ? "text-[#4A3B32] shadow-2xs scale-[1.02]"
                    : "bg-[#FFFBF5] border-[#F0DDD0] text-[#7A6458] hover:bg-[#FFF0E6]"
                }`}
                style={
                  isActive
                    ? {
                        backgroundColor: meta.activeBg,
                        borderColor: meta.activeBorder,
                      }
                    : undefined
                }
              >
                <span className="text-sm leading-none">{meta.emoji}</span>
                {count > 0 && <span>{count}</span>}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => setCommentsOpen((v) => !v)}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-extrabold transition-colors cursor-pointer ${
            commentsOpen
              ? "bg-[#FFE4EC] text-[#4A3B32]"
              : "bg-[#FFFBF5] border border-[#F0DDD0] text-[#7A6458] hover:bg-[#FFF0E6]"
          }`}
        >
          <MessageCircleHeart className="w-4 h-4 text-[#E06C88]" />
          <span>
            {visibleCount > 0 ? `${visibleCount} lời chúc` : "Gửi lời chúc"}
          </span>
          {canManagePost && hiddenCount > 0 && (
            <span className="px-1.5 py-0.2 rounded-full bg-white/80 text-[10px] text-[#9C8275]">
              +{hiddenCount} ẩn
            </span>
          )}
        </button>
      </div>

      {/* Expandable Comments Section */}
      {commentsOpen && (
        <div className="space-y-3 pt-1">
          {comments.length > 0 && (
            <div className="space-y-2">
              {comments.map((comment) => {
                const isBusy = busyCommentId === comment.id;
                return (
                  <div
                    key={comment.id}
                    className={`rounded-2xl px-3.5 py-2.5 border text-xs sm:text-sm transition-opacity ${
                      comment.is_hidden
                        ? "bg-[#F7F3EF]/80 border-dashed border-[#DFCFC4] opacity-65"
                        : "bg-[#FFFBF5] border-[#F3E5DC]"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                        <span className="font-extrabold text-[#4A3B32]">
                          {comment.author_emoji} {comment.author_name}
                        </span>
                        {comment.is_family && (
                          <span className="px-2 py-0.5 rounded-full bg-[#FFE4EC] text-[10px] font-extrabold text-[#8A4154]">
                            Gia đình
                          </span>
                        )}
                        <span className="text-[11px] font-semibold text-[#A68E82]">
                          • {formatDateVi(comment.created_at)}
                        </span>
                        {comment.is_hidden && (
                          <span className="px-2 py-0.5 rounded-full bg-[#EFE4DB] text-[10px] font-bold text-[#7A6458]">
                            Đã ẩn với khách
                          </span>
                        )}
                      </div>

                      {canManagePost && (
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleToggleHideComment(comment)}
                            title={
                              comment.is_hidden
                                ? "Hiện lại bình luận này"
                                : "Ẩn bình luận này với khách"
                            }
                            className="p-1 rounded-lg text-[#8B756A] hover:bg-white hover:text-[#4A3B32] transition-colors cursor-pointer disabled:opacity-50"
                          >
                            {comment.is_hidden ? (
                              <Eye className="w-3.5 h-3.5" />
                            ) : (
                              <EyeOff className="w-3.5 h-3.5" />
                            )}
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleDeleteComment(comment)}
                            title="Xóa bình luận"
                            className="p-1 rounded-lg text-[#8B756A] hover:bg-[#FFF0F3] hover:text-[#D94A6B] transition-colors cursor-pointer disabled:opacity-50"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>

                    <p className="text-[#5C4B42] mt-1 whitespace-pre-wrap leading-relaxed">
                      {comment.content}
                    </p>
                  </div>
                );
              })}
            </div>
          )}

          {/* Add Comment Form */}
          <form onSubmit={handleSubmitComment} className="space-y-2">
            {/* Hidden honeypot against spam bots */}
            <input
              type="text"
              tabIndex={-1}
              autoComplete="off"
              value={honeypot}
              onChange={(e) => setHoneypot(e.target.value)}
              className="hidden"
              aria-hidden="true"
            />

            <div className="flex flex-col sm:flex-row gap-2">
              {!currentFamilyMember && (
                <input
                  type="text"
                  maxLength={60}
                  value={authorName}
                  onChange={(e) => setAuthorName(e.target.value)}
                  placeholder="Tên của bạn (vd: Cô Lan)..."
                  className="sm:w-44 px-3.5 py-2 rounded-2xl bg-[#FFFBF5] border border-[#F0DDD0] text-xs font-bold text-[#4A3B32] focus:outline-none focus:ring-2 focus:ring-[#FFB5C2]"
                />
              )}

              <div className="flex-1 flex gap-2">
                <input
                  type="text"
                  maxLength={500}
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  placeholder={
                    currentFamilyMember
                      ? `Bình luận với tên ${currentFamilyMember.display_name}...`
                      : "Gửi lời chúc dễ thương cho bé mèo..."
                  }
                  className="flex-1 px-3.5 py-2 rounded-2xl bg-[#FFFBF5] border border-[#F0DDD0] text-xs font-semibold text-[#4A3B32] focus:outline-none focus:ring-2 focus:ring-[#FFB5C2]"
                />
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-1 px-3.5 py-2 rounded-2xl bg-[#FFB5C2] hover:bg-[#FFA0B1] disabled:opacity-60 text-xs font-extrabold text-[#4A3B32] transition-colors cursor-pointer shrink-0"
                >
                  {submitting ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Send className="w-3.5 h-3.5" />
                  )}
                  <span className="hidden sm:inline">Gửi</span>
                </button>
              </div>
            </div>

            {error && (
              <p className="text-[11px] font-bold text-[#B53D56]">{error}</p>
            )}
          </form>
        </div>
      )}
    </div>
  );
}
