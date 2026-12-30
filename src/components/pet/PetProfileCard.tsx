"use client";

import React from "react";
import Link from "next/link";
import { Calendar, Edit3, Fish, Palette, Sparkles, Tag as TagIcon } from "lucide-react";
import type { Pet } from "@/src/types/database";
import { getDriveThumbnailUrl } from "@/src/lib/drive-urls";
import { formatDateVi } from "@/src/lib/date-utils";
import { CatFaceIcon, PawPrintIcon } from "@/src/components/icons/CatIcons";
import { PetCounters } from "@/src/components/pet/PetCounters";

interface PetProfileCardProps {
  pet: Pet;
  isAuthenticated: boolean;
  totalPosts: number;
  totalMedia: number;
}

const GENDER_LABEL: Record<Pet["gender"], string> = {
  male: "Bé trai ♂️",
  female: "Bé gái ♀️",
  unknown: "Chưa rõ",
};

export function PetProfileCard({
  pet,
  isAuthenticated,
  totalPosts,
  totalMedia,
}: PetProfileCardProps) {
  return (
    <section className="bg-white/95 rounded-[36px] border-2 border-[#F5E6DC] p-5 sm:p-7 shadow-[0_12px_36px_rgba(255,181,194,0.16)] relative overflow-hidden">
      {/* Decorative pastel corner paw */}
      <PawPrintIcon className="w-24 h-24 text-[#FFF0E6] absolute -top-4 -right-4 rotate-12 pointer-events-none" />

      <div className="relative flex flex-col sm:flex-row items-center sm:items-start gap-5">
        {/* Avatar */}
        <div className="relative shrink-0">
          <div className="w-28 h-28 sm:w-32 sm:h-32 rounded-[32px] bg-[#FFE4EC] border-4 border-[#FFD1DC] overflow-hidden flex items-center justify-center shadow-md">
            {pet.avatar_drive_id ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={getDriveThumbnailUrl(pet.avatar_drive_id, 500)}
                alt={pet.name}
                className="w-full h-full object-cover"
              />
            ) : (
              <CatFaceIcon className="w-20 h-20" />
            )}
          </div>
          <span className="absolute -bottom-2 -right-2 px-2.5 py-1 rounded-full bg-[#FFE699] border-2 border-white text-xs font-extrabold text-[#4A3B32] shadow-xs">
            {pet.species || "Mèo"}
          </span>
        </div>

        {/* Name & Info */}
        <div className="flex-1 text-center sm:text-left min-w-0 w-full">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-[#4A3B32] tracking-tight">
                {pet.name}
              </h1>
              {pet.nickname && (
                <p className="text-sm font-bold text-[#D96B84] mt-0.5">
                  Biệt danh: “{pet.nickname}”
                </p>
              )}
            </div>

            {isAuthenticated && (
              <Link
                href="/settings"
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-full bg-[#FFF0E6] hover:bg-[#FFE0CC] text-xs font-bold text-[#4A3B32] border border-[#F5D6C3] transition-colors self-center sm:self-start"
              >
                <Edit3 className="w-3.5 h-3.5" />
                Sửa hồ sơ
              </Link>
            )}
          </div>

          {pet.bio && (
            <p className="text-sm sm:text-base text-[#6E5A4F] mt-2.5 leading-relaxed">
              {pet.bio}
            </p>
          )}

          {/* Quick attributes */}
          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 mt-3.5">
            {pet.breed && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FFF5E6] border border-[#FFE0B5] text-xs font-bold text-[#6E5239]">
                <TagIcon className="w-3.5 h-3.5 text-[#E5984E]" />
                {pet.breed}
              </span>
            )}
            {pet.fur_color && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#F3ECFF] border border-[#E2D1FF] text-xs font-bold text-[#5D4585]">
                <Palette className="w-3.5 h-3.5 text-[#9B72E8]" />
                Lông {pet.fur_color}
              </span>
            )}
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#E8FAF3] border border-[#BFEFD9] text-xs font-bold text-[#2F6E56]">
              {GENDER_LABEL[pet.gender]}
            </span>
            {pet.birth_date && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FFF0F3] border border-[#FFD1DC] text-xs font-bold text-[#8A4154]">
                <Calendar className="w-3.5 h-3.5 text-[#E06C88]" />
                Sinh {formatDateVi(pet.birth_date)}
              </span>
            )}
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#F7F3EF] text-xs font-bold text-[#7A6458]">
              {totalPosts} kỷ niệm • {totalMedia} ảnh/video
            </span>
          </div>
        </div>
      </div>

      {/* Personality & Favorite foods */}
      {(pet.personality.length > 0 || pet.favorite_foods.length > 0) && (
        <div className="mt-5 pt-4 border-t border-[#F7EAE1] grid grid-cols-1 sm:grid-cols-2 gap-4">
          {pet.personality.length > 0 && (
            <div>
              <div className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide text-[#9C8275] mb-2">
                <Sparkles className="w-3.5 h-3.5 text-[#E6A23C]" />
                Tính cách
              </div>
              <div className="flex flex-wrap gap-1.5">
                {pet.personality.map((trait) => (
                  <span
                    key={trait}
                    className="px-3 py-1 rounded-full bg-[#FFF8E1] border border-[#FFE699] text-xs font-bold text-[#6E5623]"
                  >
                    ✨ {trait}
                  </span>
                ))}
              </div>
            </div>
          )}

          {pet.favorite_foods.length > 0 && (
            <div>
              <div className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide text-[#9C8275] mb-2">
                <Fish className="w-3.5 h-3.5 text-[#52B788]" />
                Món ăn yêu thích
              </div>
              <div className="flex flex-wrap gap-1.5">
                {pet.favorite_foods.map((food) => (
                  <span
                    key={food}
                    className="px-3 py-1 rounded-full bg-[#E8FAF3] border border-[#A8E6CF] text-xs font-bold text-[#2D6A4F]"
                  >
                    🐟 {food}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Automatic Counters */}
      <PetCounters
        petName={pet.name}
        adoptedDate={pet.adopted_date}
        birthDate={pet.birth_date}
      />
    </section>
  );
}
