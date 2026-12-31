"use client";

import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  BellOff,
  BellRing,
  CheckCircle2,
  Loader2,
  Send,
} from "lucide-react";

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

type PushEnvStatus =
  | "checking"
  | "ios-needs-pwa"
  | "unsupported"
  | "missing-key"
  | "denied"
  | "ready";

export function PushNotificationCard() {
  const vapidPublicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim() || "";

  const [envStatus, setEnvStatus] = useState<PushEnvStatus>("checking");
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [testing, setTesting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(
    null
  );

  useEffect(() => {
    let active = true;

    async function inspectSupport() {
      if (typeof window === "undefined") return;

      const ua = window.navigator.userAgent || "";
      const isIos = /iPad|iPhone|iPod/.test(ua);
      const isStandalone =
        window.matchMedia("(display-mode: standalone)").matches ||
        (window.navigator as Navigator & { standalone?: boolean }).standalone === true;

      if (isIos && !isStandalone) {
        if (active) setEnvStatus("ios-needs-pwa");
        return;
      }

      if (
        !("serviceWorker" in navigator) ||
        !("PushManager" in window) ||
        !("Notification" in window)
      ) {
        if (active) setEnvStatus("unsupported");
        return;
      }

      if (!vapidPublicKey) {
        if (active) setEnvStatus("missing-key");
        return;
      }

      if (Notification.permission === "denied") {
        if (active) setEnvStatus("denied");
        return;
      }

      try {
        const reg = await navigator.serviceWorker.ready;
        const sub = await reg.pushManager.getSubscription();
        if (sub) {
          // Ensure the current browser subscription is always synced to the logged-in account in DB
          const json = sub.toJSON();
          if (json.endpoint && json.keys?.p256dh && json.keys?.auth) {
            await fetch("/api/push/subscribe", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ endpoint: json.endpoint, keys: json.keys }),
            }).catch(() => {});
          }
        }
        if (active) {
          setIsSubscribed(Boolean(sub));
          setEnvStatus("ready");
        }
      } catch {
        if (active) setEnvStatus("unsupported");
      }
    }

    void inspectSupport();
    return () => {
      active = false;
    };
  }, [vapidPublicKey]);

  async function handleEnablePush() {
    setBusy(true);
    setFeedback(null);

    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setEnvStatus(permission === "denied" ? "denied" : "ready");
        setFeedback({
          type: "err",
          text: "Bạn chưa cấp quyền hiển thị thông báo cho trình duyệt.",
        });
        setBusy(false);
        return;
      }

      const reg = await navigator.serviceWorker.ready;
      const existing = await reg.pushManager.getSubscription();
      const sub =
        existing ||
        (await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
        }));

      const json = sub.toJSON();
      const res = await fetch("/api/push/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          endpoint: json.endpoint,
          keys: json.keys,
        }),
      });

      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(err.error || "Không thể lưu đăng ký thông báo trên máy chủ.");
      }

      setIsSubscribed(true);
      setFeedback({
        type: "ok",
        text: "Đã bật Push Notification trên thiết bị này! Hãy bấm Gửi thử để kiểm tra ngay.",
      });
    } catch (err) {
      setFeedback({
        type: "err",
        text: err instanceof Error ? err.message : "Lỗi bật thông báo đẩy.",
      });
    } finally {
      setBusy(false);
    }
  }

  async function handleDisablePush() {
    setBusy(true);
    setFeedback(null);

    try {
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      if (sub) {
        await fetch("/api/push/subscribe", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ endpoint: sub.endpoint }),
        }).catch(() => {});
        await sub.unsubscribe();
      }

      setIsSubscribed(false);
      setFeedback({
        type: "ok",
        text: "Đã tắt Push Notification trên thiết bị này.",
      });
    } catch (err) {
      setFeedback({
        type: "err",
        text: err instanceof Error ? err.message : "Lỗi tắt thông báo đẩy.",
      });
    } finally {
      setBusy(false);
    }
  }

  async function handleSendTest() {
    setTesting(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/push/test", { method: "POST" });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        result?: { pushSent?: number; pushFailed?: number; pushErrors?: string[] };
      };
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Không thể gửi thông báo thử.");
      }
      if ((data.result?.pushFailed ?? 0) > 0 && (data.result?.pushSent ?? 0) === 0) {
        throw new Error(
          `Gửi Push thất bại (${data.result?.pushErrors?.join(" | ") || "lỗi không xác định"}). Hãy thử Tắt rồi Bật lại thông báo trên thiết bị này.`
        );
      }
      setFeedback({
        type: "ok",
        text:
          (data.result?.pushSent ?? 0) > 0
            ? `Đã gửi thông báo thử tới ${data.result?.pushSent} thiết bị và lưu vào Chuông 🔔!`
            : "Đã lưu vào Chuông 🔔 (hãy bật Push trên ít nhất 1 thiết bị để nhận thông báo đẩy ngoài màn hình).",
      });
    } catch (err) {
      setFeedback({
        type: "err",
        text: err instanceof Error ? err.message : "Lỗi gửi thông báo thử.",
      });
    } finally {
      setTesting(false);
    }
  }

  return (
    <section
      id="push-notifications"
      className="bg-white rounded-[32px] border-2 border-[#F5E6DC] p-6 sm:p-7 shadow-xs space-y-4 scroll-mt-24"
    >
      <div className="flex items-start gap-3.5">
        <div className="w-12 h-12 rounded-2xl bg-[#FFF0F3] border border-[#FFCAD4] flex items-center justify-center shrink-0 text-[#D94A6B]">
          <BellRing className="w-6 h-6" />
        </div>
        <div className="space-y-1 flex-1">
          <h2 className="font-display text-lg font-extrabold text-[#4A3B32]">
            Thông báo đẩy về điện thoại (Push Notification)
          </h2>
          <p className="text-xs sm:text-sm text-[#8B756A] leading-relaxed">
            Tự động nhắc lịch tiêm phòng/tẩy giun, sinh nhật &amp; Ngày này năm xưa lúc{" "}
            <strong>8:00 sáng mỗi ngày</strong>, kèm thông báo tức thì khi có kỷ niệm mới hoặc lời chúc mới.
          </p>
        </div>
      </div>

      {envStatus === "checking" && (
        <p className="text-xs font-bold text-[#9C8275] inline-flex items-center gap-1.5">
          <Loader2 className="w-3.5 h-3.5 animate-spin" />
          Đang kiểm tra hỗ trợ thiết bị...
        </p>
      )}

      {envStatus === "ios-needs-pwa" && (
        <div className="p-3.5 rounded-2xl bg-[#FFF8E1] border border-[#FFE699] text-xs font-bold text-[#7A5D18] flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>
            Trên iPhone, bạn cần cài Chip Journal ra màn hình chính trước (Safari → Chia sẻ ⬆️ → Thêm vào MH chính), sau đó mở app từ icon ngoài màn hình chính để bật Push Notification nhé!
          </span>
        </div>
      )}

      {envStatus === "unsupported" && (
        <div className="p-3.5 rounded-2xl bg-[#F7F3EF] border border-[#E8D5C8] text-xs font-bold text-[#7A6458]">
          Trình duyệt hiện tại chưa hỗ trợ Web Push Notification. Bạn vẫn xem được toàn bộ thông báo trong biểu tượng Chuông 🔔 trên thanh menu.
        </div>
      )}

      {envStatus === "missing-key" && (
        <div className="p-3.5 rounded-2xl bg-[#FFF8E1] border border-[#FFE699] text-xs font-bold text-[#7A5D18]">
          Chưa cấu hình khóa <code>NEXT_PUBLIC_VAPID_PUBLIC_KEY</code>. Hãy chạy{" "}
          <code>node scripts/generate-push-keys.mjs</code> và thêm vào <code>.env.local</code> / Vercel rồi redeploy.
        </div>
      )}

      {envStatus === "denied" && (
        <div className="p-3.5 rounded-2xl bg-[#FFF0F3] border border-[#FFB5C2] text-xs font-bold text-[#B53D56]">
          Trình duyệt đang chặn quyền Thông báo cho trang web này. Hãy mở phần Cài đặt trang web (biểu tượng ổ khóa trên thanh địa chỉ) và chuyển Thông báo sang <strong>Cho phép</strong>.
        </div>
      )}

      {envStatus === "ready" && (
        <div className="flex flex-wrap items-center gap-2.5">
          {isSubscribed ? (
            <>
              <span className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl bg-[#E8FAF3] border border-[#A8E6CF] text-xs font-extrabold text-[#2D6A4F]">
                <CheckCircle2 className="w-4 h-4" />
                Đang bật trên thiết bị này
              </span>
              <button
                type="button"
                disabled={testing}
                onClick={handleSendTest}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-2xl bg-[#FFE699] hover:bg-[#FFD966] text-xs font-extrabold text-[#4A3B32] transition-colors cursor-pointer disabled:opacity-60"
              >
                {testing ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Send className="w-3.5 h-3.5" />
                )}
                Gửi thử thông báo ngay
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={handleDisablePush}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-2xl bg-[#F7F1EB] hover:bg-[#FFE8EC] text-xs font-bold text-[#7A6458] hover:text-[#B53D56] transition-colors cursor-pointer disabled:opacity-60"
              >
                {busy ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <BellOff className="w-3.5 h-3.5" />
                )}
                Tắt trên thiết bị này
              </button>
            </>
          ) : (
            <button
              type="button"
              disabled={busy}
              onClick={handleEnablePush}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-[#FFB5C2] hover:bg-[#FFA0B1] text-[#4A3B32] font-display font-extrabold text-sm shadow-xs transition-colors cursor-pointer disabled:opacity-60"
            >
              {busy ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <BellRing className="w-4 h-4" />
              )}
              Bật thông báo đẩy trên thiết bị này
            </button>
          )}
        </div>
      )}

      {feedback && (
        <div
          className={`p-3 rounded-2xl text-xs font-bold ${
            feedback.type === "ok"
              ? "bg-[#E8FAF3] border border-[#A8E6CF] text-[#2D6A4F]"
              : "bg-[#FFF0F3] border border-[#FFB5C2] text-[#B53D56]"
          }`}
        >
          {feedback.text}
        </div>
      )}
    </section>
  );
}
