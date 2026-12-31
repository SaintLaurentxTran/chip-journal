"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bell, CheckCheck, Settings, Trash2 } from "lucide-react";
import { createClient } from "@/src/utils/supabase/client";
import {
  NOTIFICATION_TYPE_EMOJI,
  type AppNotification,
} from "@/src/types/notifications";
import { formatDateVi } from "@/src/lib/date-utils";

interface NotificationBellProps {
  userId: string;
}

export function NotificationBell({ userId }: NotificationBellProps) {
  const router = useRouter();
  const containerRef = useRef<HTMLDivElement>(null);

  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<AppNotification[]>([]);
  const [loaded, setLoaded] = useState(false);

  const loadNotifications = useCallback(async () => {
    const supabase = createClient();
    const { data, error } = await supabase
      .from("notifications")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(30);

    if (!error && data) {
      setItems(data as AppNotification[]);
    }
    setLoaded(true);
  }, [userId]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadNotifications();
    }, 0);

    function handleFocus() {
      void loadNotifications();
    }

    window.addEventListener("focus", handleFocus);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("focus", handleFocus);
    };
  }, [loadNotifications]);

  // Close popover when clicking outside
  useEffect(() => {
    if (!open) return;
    function handleOutsideClick(e: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, [open]);

  const unreadCount = items.filter((n) => !n.is_read).length;

  async function handleOpenItem(notif: AppNotification) {
    setOpen(false);
    if (!notif.is_read) {
      setItems((prev) =>
        prev.map((n) => (n.id === notif.id ? { ...n, is_read: true } : n))
      );
      const supabase = createClient();
      await supabase
        .from("notifications")
        .update({ is_read: true })
        .eq("id", notif.id);
    }
    router.push(notif.url || "/");
  }

  async function handleMarkAllRead() {
    const unreadIds = items.filter((n) => !n.is_read).map((n) => n.id);
    if (unreadIds.length === 0) return;

    setItems((prev) => prev.map((n) => ({ ...n, is_read: true })));
    const supabase = createClient();
    await supabase
      .from("notifications")
      .update({ is_read: true })
      .in("id", unreadIds);
  }

  async function handleDelete(e: React.MouseEvent, id: string) {
    e.stopPropagation();
    setItems((prev) => prev.filter((n) => n.id !== id));
    const supabase = createClient();
    await supabase.from("notifications").delete().eq("id", id);
  }

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => {
          const next = !open;
          setOpen(next);
          if (next) void loadNotifications();
        }}
        aria-label="Thông báo"
        title="Thông báo"
        className="relative w-9 h-9 rounded-full bg-white border border-[#F5E6DC] hover:bg-[#FFF0E6] text-[#6E5A4F] hover:text-[#4A3B32] flex items-center justify-center transition-colors cursor-pointer"
      >
        <Bell className="w-4 h-4" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#FF6B8B] text-white text-[10px] font-extrabold flex items-center justify-center border-2 border-[#FFFBF5]">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-[320px] sm:w-[360px] max-w-[calc(100vw-2rem)] bg-white rounded-[28px] border-2 border-[#F5E6DC] shadow-[0_16px_44px_rgba(74,59,50,0.14)] overflow-hidden z-50">
          {/* Header */}
          <div className="px-4 py-3 bg-[#FFFBF5] border-b border-[#F5E6DC] flex items-center justify-between gap-2">
            <h3 className="font-display font-extrabold text-sm text-[#4A3B32]">
              Thông báo {unreadCount > 0 && `(${unreadCount} mới)`}
            </h3>
            <div className="flex items-center gap-1.5">
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={handleMarkAllRead}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#E8FAF3] hover:bg-[#D1F5E6] text-[11px] font-extrabold text-[#2D6A4F] cursor-pointer"
                >
                  <CheckCheck className="w-3.5 h-3.5" />
                  Đọc hết
                </button>
              )}
              <Link
                href="/settings#push-notifications"
                onClick={() => setOpen(false)}
                title="Cài đặt Push Notification"
                className="p-1.5 rounded-full hover:bg-[#FFE4EC] text-[#7A6458] transition-colors"
              >
                <Settings className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>

          {/* Notification List */}
          <div className="max-h-[380px] overflow-y-auto divide-y divide-[#F7EAE1]">
            {!loaded ? (
              <p className="p-6 text-center text-xs font-bold text-[#9C8275]">
                Đang tải thông báo...
              </p>
            ) : items.length === 0 ? (
              <div className="p-7 text-center space-y-1.5">
                <p className="text-2xl">🐾</p>
                <p className="text-xs font-extrabold text-[#4A3B32]">
                  Chưa có thông báo nào
                </p>
                <p className="text-[11px] text-[#8B756A]">
                  Bạn sẽ nhận được tin nhắc lịch sức khỏe, sinh nhật, bài viết mới và lời chúc tại đây.
                </p>
              </div>
            ) : (
              items.map((notif) => (
                <div
                  key={notif.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => handleOpenItem(notif)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      void handleOpenItem(notif);
                    }
                  }}
                  className={`p-3.5 flex items-start gap-2.5 hover:bg-[#FFFBF5] transition-colors cursor-pointer ${
                    notif.is_read ? "opacity-75" : "bg-[#FFF6F8]/70"
                  }`}
                >
                  <span className="w-8 h-8 rounded-xl bg-white border border-[#F0DDD0] flex items-center justify-center text-base shrink-0">
                    {NOTIFICATION_TYPE_EMOJI[notif.type] ?? "🔔"}
                  </span>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-1.5">
                      <p className="text-xs font-extrabold text-[#4A3B32] leading-snug">
                        {notif.title}
                      </p>
                      {!notif.is_read && (
                        <span className="w-2 h-2 rounded-full bg-[#FF6B8B] shrink-0 mt-1" />
                      )}
                    </div>
                    <p className="text-xs text-[#6E5A4F] line-clamp-2 mt-0.5 leading-relaxed">
                      {notif.body}
                    </p>
                    <p className="text-[10px] font-bold text-[#A68E82] mt-1">
                      {formatDateVi(notif.created_at)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => handleDelete(e, notif.id)}
                    title="Xóa thông báo"
                    className="p-1 rounded-lg text-[#B8A296] hover:bg-[#FFF0F3] hover:text-[#D94A6B] transition-colors shrink-0 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
