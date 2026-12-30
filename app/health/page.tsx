import React, { Suspense } from "react";
import Link from "next/link";
import { HeartPulse, Loader2, Scale, Stethoscope, Syringe } from "lucide-react";
import { createClient } from "@/src/utils/supabase/server";
import { fetchHealthBookData } from "@/src/lib/health-queries";
import { WeightTrackerSection } from "@/src/components/health/WeightTrackerSection";
import { HealthScheduleSection } from "@/src/components/health/HealthScheduleSection";
import { VetVisitsSection } from "@/src/components/health/VetVisitsSection";
import { CatFaceIcon } from "@/src/components/icons/CatIcons";

async function HealthContent() {
  const supabase = await createClient();
  const [authRes, data] = await Promise.all([
    supabase.auth.getUser(),
    fetchHealthBookData(),
  ]);

  const currentUserId = authRes.data.user?.id ?? null;
  const isAuthenticated = Boolean(currentUserId);

  if (data.schemaError) {
    return (
      <div className="bg-white rounded-[32px] border-2 border-[#FFB5C2] p-7 text-center space-y-3 shadow-xs">
        <div className="w-16 h-16 rounded-3xl bg-[#FFE4EC] mx-auto flex items-center justify-center">
          <CatFaceIcon className="w-11 h-11" />
        </div>
        <h1 className="font-display text-2xl font-extrabold text-[#4A3B32]">
          Cần chạy Migration Giai đoạn 2 cho Sổ Sức Khỏe
        </h1>
        <p className="text-sm text-[#6E5A4F] max-w-lg mx-auto">
          Hãy chạy file{" "}
          <code className="px-1.5 py-0.5 rounded bg-[#FFF0E6] font-mono text-xs">
            supabase/migrations/002_health_schema.sql
          </code>{" "}
          trong Supabase SQL Editor để tạo 3 bảng <code>weight_logs</code>,{" "}
          <code>health_schedules</code> và <code>vet_visits</code> rồi tải lại trang nhé.
        </p>
        <p className="text-xs text-[#B53D56] bg-[#FFF0F3] inline-block px-3 py-1.5 rounded-xl">
          Chi tiết: {data.schemaError}
        </p>
      </div>
    );
  }

  if (!data.pet) {
    return (
      <div className="bg-white rounded-[32px] border-2 border-[#F5E6DC] p-10 text-center space-y-4">
        <div className="w-16 h-16 rounded-3xl bg-[#FFE4EC] mx-auto flex items-center justify-center">
          <CatFaceIcon className="w-11 h-11" />
        </div>
        <h1 className="font-display text-2xl font-extrabold text-[#4A3B32]">
          Chưa có hồ sơ bé mèo
        </h1>
        <p className="text-sm text-[#8B756A]">
          Hãy tạo hồ sơ bé mèo trong trang Cài đặt trước khi sử dụng Sổ sức khỏe nhé!
        </p>
        <Link
          href="/settings"
          className="inline-block px-5 py-2.5 rounded-full bg-[#FFB5C2] text-[#4A3B32] font-display font-extrabold text-sm"
        >
          Đi tới Cài đặt
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Page Header + Quick Section Anchors */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#4A3B32] flex items-center gap-2.5">
            <HeartPulse className="w-7 h-7 text-[#FF7A95]" />
            Sổ sức khỏe của {data.pet.name}
          </h1>
          <p className="text-xs sm:text-sm text-[#8B756A] mt-0.5">
            Theo dõi cân nặng, lịch tiêm phòng/tẩy giun và hồ sơ khám thú y
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <a
            href="#weight"
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#FFF0F3] border border-[#FFD1DC] text-xs font-extrabold text-[#8A4154] hover:brightness-95"
          >
            <Scale className="w-3.5 h-3.5" /> Cân nặng
          </a>
          <a
            href="#schedules"
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#F3ECFF] border border-[#D4B5FF] text-xs font-extrabold text-[#5D4585] hover:brightness-95"
          >
            <Syringe className="w-3.5 h-3.5" /> Lịch tiêm & Tẩy giun
          </a>
          <a
            href="#vet-visits"
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#E8FAF3] border border-[#A8E6CF] text-xs font-extrabold text-[#2D6A4F] hover:brightness-95"
          >
            <Stethoscope className="w-3.5 h-3.5" /> Khám thú y
          </a>
        </div>
      </div>

      <div id="weight">
        <WeightTrackerSection
          petId={data.pet.id}
          petName={data.pet.name}
          petBirthDate={data.pet.birth_date}
          initialLogs={data.weightLogs}
          currentUserId={currentUserId}
        />
      </div>

      <HealthScheduleSection
        petId={data.pet.id}
        petName={data.pet.name}
        initialSchedules={data.schedules}
        isAuthenticated={isAuthenticated}
      />

      <VetVisitsSection
        petId={data.pet.id}
        petName={data.pet.name}
        petBirthDate={data.pet.birth_date}
        initialVisits={data.vetVisits}
        currentUserId={currentUserId}
      />
    </div>
  );
}

export default function HealthPage() {
  return (
    <main className="max-w-4xl mx-auto px-4 pt-6 sm:pt-8">
      <Suspense
        fallback={
          <div className="flex items-center justify-center py-20 text-[#9C8275] gap-2 font-bold">
            <Loader2 className="w-5 h-5 animate-spin text-[#FF8FA3]" />
            Đang mở Sổ sức khỏe...
          </div>
        }
      >
        <HealthContent />
      </Suspense>
    </main>
  );
}
