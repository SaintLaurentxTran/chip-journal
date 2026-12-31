import React, { Suspense } from "react";
import Link from "next/link";
import { Loader2, LogIn, Settings } from "lucide-react";
import { createClient } from "@/src/utils/supabase/server";
import { fetchJournalData } from "@/src/lib/journal-queries";
import { fetchPetHealthSchedules } from "@/src/lib/health-queries";
import { PetProfileCard } from "@/src/components/pet/PetProfileCard";
import { HealthReminderBanner } from "@/src/components/health/HealthReminderBanner";
import { OnThisDayBanner } from "@/src/components/timeline/OnThisDayBanner";
import { TimelineSection } from "@/src/components/timeline/TimelineSection";
import { CatFaceIcon, PawPrintIcon } from "@/src/components/icons/CatIcons";

async function HomeContent() {
  const supabase = await createClient();
  const [authRes, journal] = await Promise.all([
    supabase.auth.getUser(),
    fetchJournalData({ useSession: true }),
  ]);

  const currentUserId = authRes.data.user?.id ?? null;
  const isAuthenticated = Boolean(currentUserId);

  if (journal.schemaError) {
    return (
      <div className="bg-white rounded-[32px] border-2 border-[#FFB5C2] p-7 text-center space-y-3 shadow-xs">
        <div className="w-16 h-16 rounded-3xl bg-[#FFE4EC] mx-auto flex items-center justify-center">
          <CatFaceIcon className="w-11 h-11" />
        </div>
        <h1 className="font-display text-2xl font-extrabold text-[#4A3B32]">
          Chào mừng đến với Chip Journal!
        </h1>
        <p className="text-sm text-[#6E5A4F] max-w-lg mx-auto">
          Kết nối Supabase đã sẵn sàng nhưng chưa có bảng dữ liệu. Hãy chạy file{" "}
          <code className="px-1.5 py-0.5 rounded bg-[#FFF0E6] font-mono text-xs">
            supabase/migrations/001_initial_schema.sql
          </code>{" "}
          trong Supabase SQL Editor rồi tải lại trang nhé.
        </p>
        <p className="text-xs text-[#B53D56] bg-[#FFF0F3] inline-block px-3 py-1.5 rounded-xl">
          Chi tiết: {journal.schemaError}
        </p>
      </div>
    );
  }

  // Empty State Onboarding (no pet created yet)
  if (!journal.pet) {
    return (
      <div className="bg-white/95 rounded-[36px] border-2 border-[#F5E6DC] p-8 sm:p-12 text-center space-y-5 shadow-[0_12px_36px_rgba(255,181,194,0.18)]">
        <div className="w-24 h-24 rounded-[32px] bg-[#FFE4EC] border-4 border-[#FFD1DC] mx-auto flex items-center justify-center shadow-sm">
          <CatFaceIcon className="w-16 h-16" />
        </div>

        <div className="space-y-2 max-w-md mx-auto">
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#4A3B32]">
            Ngôi nhà nhỏ đang chờ bé mèo!
          </h1>
          <p className="text-sm sm:text-base text-[#7A6458] leading-relaxed">
            {isAuthenticated
              ? "Bạn đã đăng nhập rồi! Hãy thiết lập hồ sơ bé mèo (tên, ngày sinh, ngày đón về nhà...) và thêm thành viên Ba, Mẹ để bắt đầu cuốn nhật ký nhé."
              : "Gia đình đang chuẩn bị hồ sơ và những bức ảnh đầu tiên cho bé mèo. Hãy quay lại sớm nhé! 🐾"}
          </p>
        </div>

        <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
          {isAuthenticated ? (
            <Link
              href="/settings"
              className="inline-flex items-center gap-2 px-6 py-3.5 rounded-full bg-[#FFB5C2] hover:bg-[#FFA0B1] text-[#4A3B32] font-display font-extrabold text-sm shadow-sm transition-colors"
            >
              <Settings className="w-4 h-4" />
              Tạo hồ sơ bé mèo ngay
            </Link>
          ) : (
            <Link
              href="/login"
              className="inline-flex items-center gap-2 px-6 py-3.5 rounded-full bg-[#FFD6A5] hover:bg-[#FFC785] text-[#4A3B32] font-display font-extrabold text-sm shadow-sm transition-colors"
            >
              <LogIn className="w-4 h-4" />
              Gia đình đăng nhập để thiết lập
            </Link>
          )}
        </div>
      </div>
    );
  }

  const totalMedia = journal.posts.reduce((sum, p) => sum + p.media.length, 0);
  const healthSchedules = await fetchPetHealthSchedules(journal.pet.id);

  return (
    <>
      <PetProfileCard
        pet={journal.pet}
        canEdit={Boolean(
          currentUserId && journal.pet.created_by_user_id === currentUserId
        )}
        totalPosts={journal.posts.length}
        totalMedia={totalMedia}
      />

      <HealthReminderBanner
        petName={journal.pet.name}
        schedules={healthSchedules}
      />

      <OnThisDayBanner petName={journal.pet.name} posts={journal.posts} />

      <TimelineSection
        pet={journal.pet}
        members={journal.members}
        tags={journal.tags}
        posts={journal.posts}
        currentUserId={currentUserId}
      />
    </>
  );
}

export default function HomePage() {
  return (
    <main className="max-w-4xl mx-auto px-4 pt-6 sm:pt-8">
      <Suspense
        fallback={
          <div className="bg-white/80 rounded-[36px] border-2 border-[#F5E6DC] p-16 flex flex-col items-center justify-center gap-3 text-[#9C8275]">
            <div className="flex items-center gap-2 font-display font-bold">
              <Loader2 className="w-5 h-5 animate-spin text-[#FF8FA3]" />
              Đang mở cuốn nhật ký...
            </div>
            <PawPrintIcon className="w-6 h-6 text-[#FFD1DC]" />
          </div>
        }
      >
        <HomeContent />
      </Suspense>
    </main>
  );
}
