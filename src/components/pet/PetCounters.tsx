"use client";

import React, { useMemo, useSyncExternalStore } from "react";
import { Cake, Heart, PartyPopper } from "lucide-react";
import {
  calculateCalendarDuration,
  calculateNextBirthday,
  formatDateVi,
  formatDurationVi,
} from "@/src/lib/date-utils";

interface PetCountersProps {
  petName: string;
  adoptedDate: string | null;
  birthDate: string | null;
}

const emptySubscribe = () => () => {};

export function PetCounters({
  petName,
  adoptedDate,
  birthDate,
}: PetCountersProps) {
  const isClient = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  const { together, birthday } = useMemo(() => {
    if (!isClient) return { together: null, birthday: null };
    const now = new Date();
    return {
      together: calculateCalendarDuration(adoptedDate, now),
      birthday: calculateNextBirthday(birthDate, now),
    };
  }, [adoptedDate, birthDate, isClient]);

  if (!adoptedDate && !birthDate) return null;

  if (!isClient) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 mt-5">
        {adoptedDate && (
          <div className="h-24 rounded-3xl bg-[#FFF0F3]/70 border border-[#FFCAD4]/60 animate-pulse" />
        )}
        {birthDate && (
          <div className="h-24 rounded-3xl bg-[#F3ECFF]/70 border border-[#D4B5FF]/60 animate-pulse" />
        )}
      </div>
    );
  }

  if (!together && !birthday) return null;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 mt-5">
      {together && (
        <div className="rounded-3xl bg-gradient-to-br from-[#FFF0F3] to-[#FFE4EC] border border-[#FFCAD4] p-4 flex items-start gap-3.5 shadow-xs">
          <div className="w-11 h-11 rounded-2xl bg-white/90 flex items-center justify-center shrink-0 shadow-xs text-[#FF6B8B]">
            <Heart className="w-5 h-5 fill-[#FFB5C2]" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-bold uppercase tracking-wide text-[#B55B70]">
              Bên gia đình từ {formatDateVi(adoptedDate)}
            </p>
            {together.isFuture ? (
              <p className="text-sm sm:text-base font-bold text-[#4A3B32] mt-0.5 leading-snug">
                Còn <span className="font-display font-extrabold text-[#D94A6B]">{together.days} ngày</span> nữa là đón{" "}
                <span className="font-display font-extrabold">{petName}</span> về nhà!
              </p>
            ) : (
              <p className="text-sm sm:text-base font-bold text-[#4A3B32] mt-0.5 leading-snug">
                <span className="font-display font-extrabold">{petName}</span> đã ở bên gia đình được{" "}
                <span className="font-display font-extrabold text-[#D94A6B]">
                  {formatDurationVi(together)}
                </span>
              </p>
            )}
            {!together.isFuture && together.totalDays > 0 && (
              <p className="text-xs font-semibold text-[#9C6673] mt-1">
                Tổng cộng {together.totalDays.toLocaleString("vi-VN")} ngày yêu thương 🐾
              </p>
            )}
          </div>
        </div>
      )}

      {birthday && (
        <div
          className={`rounded-3xl border p-4 flex items-start gap-3.5 shadow-xs ${
            birthday.isBirthdayToday
              ? "bg-gradient-to-br from-[#FFF6D6] to-[#FFE4A3] border-[#FCD34D]"
              : "bg-gradient-to-br from-[#F3ECFF] to-[#E9DDFF] border-[#D4B5FF]"
          }`}
        >
          <div className="w-11 h-11 rounded-2xl bg-white/90 flex items-center justify-center shrink-0 shadow-xs text-[#8B5CF6]">
            {birthday.isBirthdayToday ? (
              <PartyPopper className="w-5 h-5 text-[#D97706]" />
            ) : (
              <Cake className="w-5 h-5 text-[#8B5CF6]" />
            )}
          </div>
          <div className="min-w-0">
            <p className="text-xs font-bold uppercase tracking-wide text-[#7C5BA6]">
              Sinh nhật • {formatDateVi(birthDate)}
            </p>
            {birthday.isBirthdayToday ? (
              <p className="text-sm sm:text-base font-bold text-[#4A3B32] mt-0.5 leading-snug">
                🎉 Chúc mừng sinh nhật lần thứ{" "}
                <span className="font-display font-extrabold text-[#B45309]">
                  {birthday.turningAge}
                </span>{" "}
                của <span className="font-display font-extrabold">{petName}</span>!
              </p>
            ) : (
              <p className="text-sm sm:text-base font-bold text-[#4A3B32] mt-0.5 leading-snug">
                Còn{" "}
                <span className="font-display font-extrabold text-[#7C3AED]">
                  {birthday.daysUntil} ngày
                </span>{" "}
                nữa là sinh nhật{" "}
                {birthday.turningAge > 0 ? `lần thứ ${birthday.turningAge}` : "sắp tới"} của{" "}
                <span className="font-display font-extrabold">{petName}</span> 🎂
              </p>
            )}
            <p className="text-xs font-semibold text-[#7C6899] mt-1">
              {birthday.isBirthdayToday
                ? "Hôm nay thưởng thật nhiều pate nhé!"
                : `Ngày ${String(birthday.nextBirthdayDate.getDate()).padStart(2, "0")}/${String(
                    birthday.nextBirthdayDate.getMonth() + 1
                  ).padStart(2, "0")}/${birthday.nextBirthdayDate.getFullYear()}`}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
