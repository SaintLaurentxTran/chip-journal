import React, { Suspense } from "react";
import { redirect } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Loader2 } from "lucide-react";
import { createClient } from "@/src/utils/supabase/server";
import { fetchJournalData } from "@/src/lib/journal-queries";
import { PetProfileForm } from "@/src/components/settings/PetProfileForm";
import { FamilyMembersManager } from "@/src/components/settings/FamilyMembersManager";
import { PwaInstallCard } from "@/src/components/pwa/PwaInstallCard";
import { PushNotificationCard } from "@/src/components/pwa/PushNotificationCard";

async function SettingsContent() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { pet, members, schemaError } = await fetchJournalData();

  return (
    <div className="space-y-6">
      {schemaError && (
        <div className="p-4 rounded-3xl bg-[#FFF0F3] border border-[#FFB5C2] text-sm font-bold text-[#B53D56]">
          Chưa tìm thấy bảng dữ liệu trên Supabase ({schemaError}). Hãy chạy file{" "}
          <code>supabase/migrations/001_initial_schema.sql</code> trong Supabase SQL Editor trước nhé!
        </div>
      )}

      <PetProfileForm initialPet={pet} currentUserId={user.id} />
      <FamilyMembersManager initialMembers={members} currentUserId={user.id} />
      <PushNotificationCard />
      <PwaInstallCard />
    </div>
  );
}

export default function SettingsPage() {
  return (
    <main className="max-w-3xl mx-auto px-4 pt-6 sm:pt-8">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#8B756A] hover:text-[#4A3B32] mb-2 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Quay lại Nhật ký
          </Link>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#4A3B32]">
            Cài đặt Gia đình & Bé mèo
          </h1>
        </div>
      </div>

      <Suspense
        fallback={
          <div className="flex items-center justify-center py-20 text-[#9C8275] gap-2 font-bold">
            <Loader2 className="w-5 h-5 animate-spin" />
            Đang tải cài đặt...
          </div>
        }
      >
        <SettingsContent />
      </Suspense>
    </main>
  );
}
