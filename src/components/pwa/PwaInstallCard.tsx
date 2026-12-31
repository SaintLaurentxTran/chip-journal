"use client";

import React, { useEffect, useState, useSyncExternalStore } from "react";
import { CheckCircle2, Download, Smartphone } from "lucide-react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const emptySubscribe = () => () => {};

function getStandaloneSnapshot(): boolean {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (window.navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

export function PwaInstallCard() {
  const isStandalone = useSyncExternalStore(
    emptySubscribe,
    getStandaloneSnapshot,
    () => false
  );

  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [installedJustNow, setInstalledJustNow] = useState(false);

  useEffect(() => {
    function handleBeforeInstall(e: Event) {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    }

    function handleInstalled() {
      setInstalledJustNow(true);
      setDeferredPrompt(null);
    }

    window.addEventListener("beforeinstallprompt", handleBeforeInstall);
    window.addEventListener("appinstalled", handleInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
      window.removeEventListener("appinstalled", handleInstalled);
    };
  }, []);

  async function handleInstallClick() {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const choice = await deferredPrompt.userChoice;
    if (choice.outcome === "accepted") {
      setInstalledJustNow(true);
    }
    setDeferredPrompt(null);
  }

  return (
    <section className="bg-white rounded-[32px] border-2 border-[#F5E6DC] p-6 sm:p-7 shadow-xs space-y-3.5">
      <div className="flex items-start gap-3.5">
        <div className="w-12 h-12 rounded-2xl bg-[#E8FAF3] border border-[#A8E6CF] flex items-center justify-center shrink-0 text-[#2D6A4F]">
          <Smartphone className="w-6 h-6" />
        </div>
        <div className="space-y-1 flex-1">
          <h2 className="font-display text-lg font-extrabold text-[#4A3B32]">
            Cài đặt Chip Journal như App điện thoại (PWA)
          </h2>
          <p className="text-xs sm:text-sm text-[#8B756A] leading-relaxed">
            Thêm biểu tượng bé mèo ra màn hình chính iPhone / Android để mở toàn màn hình và đăng ảnh nhanh như ứng dụng thật.
          </p>
        </div>
      </div>

      {isStandalone || installedJustNow ? (
        <div className="inline-flex items-center gap-2 px-4 py-2 rounded-2xl bg-[#E8FAF3] border border-[#A8E6CF] text-xs font-extrabold text-[#2D6A4F]">
          <CheckCircle2 className="w-4 h-4" />
          Bạn đang mở Chip Journal ở chế độ ứng dụng!
        </div>
      ) : deferredPrompt ? (
        <button
          type="button"
          onClick={handleInstallClick}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-[#A8E6CF] hover:bg-[#8EDBBF] text-[#234E3C] font-display font-extrabold text-sm shadow-xs transition-colors cursor-pointer"
        >
          <Download className="w-4 h-4" />
          Cài đặt ứng dụng ngay
        </button>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-[#6E5A4F]">
          <div className="p-3.5 rounded-2xl bg-[#FFFBF5] border border-[#F0DDD0]">
            <p className="font-extrabold text-[#4A3B32] mb-1">📱 Trên iPhone (Safari)</p>
            <p className="leading-relaxed">
              Bấm nút <strong>Chia sẻ (Share ⬆️)</strong> ở thanh dưới cùng → chọn{" "}
              <strong>Thêm vào MH chính (Add to Home Screen)</strong>.
            </p>
          </div>
          <div className="p-3.5 rounded-2xl bg-[#FFFBF5] border border-[#F0DDD0]">
            <p className="font-extrabold text-[#4A3B32] mb-1">🤖 Trên Android (Chrome)</p>
            <p className="leading-relaxed">
              Bấm biểu tượng <strong>⋮ (Menu)</strong> góc trên phải → chọn{" "}
              <strong>Cài đặt ứng dụng / Thêm vào màn hình chính</strong>.
            </p>
          </div>
        </div>
      )}
    </section>
  );
}
