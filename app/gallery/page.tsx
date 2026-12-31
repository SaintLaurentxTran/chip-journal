import React, { Suspense } from "react";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import { fetchJournalData } from "@/src/lib/journal-queries";
import { flattenPostsToGallery } from "@/src/lib/gallery-utils";
import { GalleryGrid } from "@/src/components/gallery/GalleryGrid";
import { CatFaceIcon } from "@/src/components/icons/CatIcons";

async function GalleryContent() {
  const journal = await fetchJournalData();

  if (!journal.pet) {
    return (
      <div className="bg-white rounded-[32px] border-2 border-[#F5E6DC] p-10 text-center space-y-4">
        <div className="w-16 h-16 rounded-3xl bg-[#FFE4EC] mx-auto flex items-center justify-center">
          <CatFaceIcon className="w-11 h-11" />
        </div>
        <h1 className="font-display text-2xl font-extrabold text-[#4A3B32]">
          Thư viện ảnh đang chờ những bức hình đầu tiên
        </h1>
        <p className="text-sm text-[#8B756A]">
          Hãy tạo hồ sơ bé mèo và đăng bài viết đầu tiên ở trang Nhật ký nhé!
        </p>
        <Link
          href="/"
          className="inline-block px-5 py-2.5 rounded-full bg-[#FFB5C2] text-[#4A3B32] font-display font-extrabold text-sm"
        >
          Về trang Nhật ký
        </Link>
      </div>
    );
  }

  const galleryItems = flattenPostsToGallery(journal.posts);

  return (
    <GalleryGrid
      petName={journal.pet.name}
      items={galleryItems}
      members={journal.members}
      tags={journal.tags}
    />
  );
}

export default function GalleryPage() {
  return (
    <main className="max-w-5xl mx-auto px-4 pt-6 sm:pt-8">
      <Suspense
        fallback={
          <div className="flex items-center justify-center py-20 text-[#9C8275] gap-2 font-bold">
            <Loader2 className="w-5 h-5 animate-spin text-[#FF8FA3]" />
            Đang tải thư viện ảnh...
          </div>
        }
      >
        <GalleryContent />
      </Suspense>
    </main>
  );
}
