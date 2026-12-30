"use client";

import React, { useMemo, useSyncExternalStore } from "react";
import Link from "next/link";
import { AlertCircle, BellRing, ChevronRight } from "lucide-react";
import {
  SCHEDULE_CATEGORY_META,
  type HealthSchedule,
} from "@/src/types/health";
import { getUrgentSchedules } from "@/src/lib/health-utils";
import { formatDateVi } from "@/src/lib/date-utils";

interface HealthReminderBannerProps {
  petName: string;
  schedules: HealthSchedule[];
}

const emptySubscribe = () => () => {};

export function HealthReminderBanner({
  petName,
  schedules,
}: HealthReminderBannerProps) {
  const isClient = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  const urgent = useMemo(() => {
    if (!isClient || schedules.length === 0) return [];
    return getUrgentSchedules(schedules, new Date(), 7);
  }, [isClient, schedules]);

  if (urgent.length === 0) return null;

  const hasOverdue = urgent.some((u) => u.urgency.status === "overdue");

  return (
    <section
      className={`mt-5 rounded-[28px] border-2 p-4 sm:p-5 shadow-xs ${
        hasOverdue
          ? "bg-gradient-to-r from-[#FFF0F3] to-[#FFE6EB] border-[#FFADBC]"
          : "bg-gradient-to-r from-[#FFF9E6] to-[#FFF0D1] border-[#FCD38D]"
      }`}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div
            className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 shadow-2xs ${
              hasOverdue
                ? "bg-white text-[#D94A6B]"
                : "bg-white text-[#D97706]"
            }`}
          >
            {hasOverdue ? (
              <AlertCircle className="w-5 h-5" />
            ) : (
              <BellRing className="w-5 h-5" />
            )}
          </div>

          <div className="space-y-1.5">
            <p className="font-display font-extrabold text-sm sm:text-base text-[#4A3B32]">
              {hasOverdue
                ? `Nhắc lịch chăm sóc của ${petName} đã đến hạn!`
                : `Sắp đến lịch chăm sóc sức khỏe của ${petName}`}
            </p>
            <div className="flex flex-wrap gap-1.5">
              {urgent.slice(0, 3).map(({ schedule, urgency }) => {
                const cat = SCHEDULE_CATEGORY_META[schedule.category];
                return (
                  <span
                    key={schedule.id}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold border ${
                      urgency.status === "overdue"
                        ? "bg-white/95 border-[#FFB5C2] text-[#B53D56]"
                        : "bg-white/95 border-[#FDE68A] text-[#8C5B12]"
                    }`}
                  >
                    <span>{cat.emoji}</span>
                    <span>{schedule.title}</span>
                    <span className="opacity-75">
                      • {urgency.label} ({formatDateVi(schedule.next_due_date)})
                    </span>
                  </span>
                );
              })}
              {urgent.length > 3 && (
                <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold bg-white/80 text-[#6E5A4F]">
                  +{urgent.length - 3} lịch khác
                </span>
              )}
            </div>
          </div>
        </div>

        <Link
          href="/health"
          className="inline-flex items-center justify-center gap-1 px-4 py-2 rounded-full bg-white hover:bg-[#FFFBF5] border border-[#E8D5C8] text-xs font-extrabold text-[#4A3B32] shadow-2xs transition-colors shrink-0 self-start sm:self-center"
        >
          Mở Sổ sức khỏe
          <ChevronRight className="w-4 h-4" />
        </Link>
      </div>
    </section>
  );
}
