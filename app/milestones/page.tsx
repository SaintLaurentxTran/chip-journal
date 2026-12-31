import React, { Suspense } from "react";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import { createClient } from "@/src/utils/supabase/server";
import { fetchMilestonesData } from "@/src/lib/milestone-queries";
import { MilestonesBoard } from "@/src/components/milestones/MilestonesBoard";
import { CatFaceIcon } from "@/src/components/icons/CatIcons";

async function MilestonesContent() {
  const supabase = await createClient();
  const [authRes, data] = await Promise.all([
    supabase.auth.getUser(),
    fetchMilestonesData(),
  ]);

  const currentUserId = authRes.data.user?.id ?? null;

  if (data.schemaError) {
    return (
      <div className="bg-white rounded-[32px] border-2 border-[#FFB5C2] p-7 text-center space-y-3 shadow-xs">
        <div className="w-16 h-16 rounded-3xl bg-[#FFE4EC] mx-auto flex items-center justify-center">
          <CatFaceIcon className="w-11 h-11" />
        </div>
        <h1 className="font-display text-2xl font-extrabold text-[#4A3B32]">
          Cần chạy Migration Giai đoạn 3
        </h1>
        <p className="text-sm text-[#6E5A4F] max-w-lg mx-auto">
          Hãy chạy file{" "}
          <code className="px-1.5 py-0.5 rounded bg-[#FFF0E6] font-mono text-xs">
            supabase/migrations/004_phase3_social_milestones.sql
          </code>{" "}
          trong Supabase SQL Editor để tạo bảng <code>milestones</code>,{" "}
          <code>post_reactions</code> và <code>post_comments</code> rồi tải lại trang nhé.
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
    <MilestonesBoard
      pet={data.pet}
      initialMilestones={data.milestones}
      posts={data.posts}
      currentUserId={currentUserId}
    />
  );
}

export default function MilestonesPage() {
  return (
    <main className="max-w-4xl mx-auto px-4 pt-6 sm:pt-8">
      <Suspense
        fallback={
          <div className="flex items-center justify-center py-20 text-[#9C8275] gap-2 font-bold">
            <Loader2 className="w-5 h-5 animate-spin text-[#E6A23C]" />
            Đang mở Cột mốc cuộc đời...
          </div>
        }
      >
        <MilestonesContent />
      </Suspense>
    </main>
  );
}
