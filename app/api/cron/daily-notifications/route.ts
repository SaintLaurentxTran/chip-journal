import { NextResponse } from "next/server";
import { io } from "next/cache";
import { createAdminClient } from "@/src/utils/supabase/admin";
import {
  dispatchNotificationToUsers,
  getAllFamilyUserIds,
} from "@/src/lib/push-service";
import { getVietnamDate, getVietnamDateISO } from "@/src/lib/vietnam-time";
import { calculateNextBirthday, formatDateVi } from "@/src/lib/date-utils";
import { getUrgentSchedules } from "@/src/lib/health-utils";
import { findOnThisDayMemories } from "@/src/lib/on-this-day";
import {
  SCHEDULE_CATEGORY_META,
  type HealthSchedule,
} from "@/src/types/health";
import type { Pet, PostWithRelations } from "@/src/types/database";

export async function GET(request: Request) {
  await io();

  const cronSecret = process.env.CRON_SECRET?.trim();
  const authHeader = request.headers.get("authorization");

  if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const admin = createAdminClient();
  if (!admin) {
    return NextResponse.json(
      { error: "Missing SUPABASE_SERVICE_ROLE_KEY" },
      { status: 500 }
    );
  }

  const vnNow = getVietnamDate();
  const todayVN = getVietnamDateISO();
  const familyUserIds = await getAllFamilyUserIds();

  if (familyUserIds.length === 0) {
    return NextResponse.json({ ok: true, todayVN, message: "No family users" });
  }

  const { data: pets } = await admin
    .from("pets")
    .select("*")
    .order("is_primary", { ascending: false })
    .order("created_at", { ascending: true })
    .limit(1);

  const pet = (pets?.[0] as Pet | undefined) ?? null;
  if (!pet) {
    return NextResponse.json({ ok: true, todayVN, message: "No pet found" });
  }

  const summary = {
    todayVN,
    healthSent: 0,
    birthdaySent: 0,
    onThisDaySent: 0,
  };

  // 1. Check urgent health schedules (overdue or due within 7 days)
  const { data: schedulesData } = await admin
    .from("health_schedules")
    .select("*")
    .eq("pet_id", pet.id);

  const urgentSchedules = getUrgentSchedules(
    (schedulesData ?? []) as HealthSchedule[],
    vnNow,
    7
  );

  for (const { schedule, urgency } of urgentSchedules) {
    const meta = SCHEDULE_CATEGORY_META[schedule.category];
    const res = await dispatchNotificationToUsers({
      userIds: familyUserIds,
      type: "health",
      title: `${meta.emoji} Nhắc lịch của ${pet.name}: ${schedule.title}`,
      body: `${urgency.label} (Hạn ${formatDateVi(schedule.next_due_date)}). Bấm để mở Sổ sức khỏe.`,
      url: "/health#schedules",
      dedupeKey: `health:${schedule.id}:${todayVN}`,
    });
    summary.healthSent += res.inAppCreated;
  }

  // 2. Check pet birthday today
  const birthday = calculateNextBirthday(pet.birth_date, vnNow);
  if (birthday?.isBirthdayToday) {
    const res = await dispatchNotificationToUsers({
      userIds: familyUserIds,
      type: "birthday",
      title: `🎂 Chúc mừng sinh nhật lần thứ ${birthday.turningAge} của ${pet.name}!`,
      body: `Hôm nay là ngày đặc biệt của ${pet.name}. Nhớ thưởng thật nhiều pate và chụp ảnh lưu kỷ niệm nhé!`,
      url: "/",
      dedupeKey: `birthday:${pet.id}:${todayVN}`,
    });
    summary.birthdaySent += res.inAppCreated;
  }

  // 3. Check On This Day (yearly & monthly memories)
  const { data: postsData } = await admin
    .from("posts")
    .select("id, pet_id, caption, memory_date, created_at, updated_at, author_member_id, created_by_user_id")
    .eq("pet_id", pet.id);

  const minimalPosts: PostWithRelations[] = (postsData ?? []).map((p) => ({
    ...p,
    author: null,
    media: [],
    tags: [],
    reactions: { paw: 0, heart: 0, laugh: 0 },
    comments: [],
  }));

  const onThisDay = findOnThisDayMemories(minimalPosts, vnNow);
  if (onThisDay.length > 0) {
    const first = onThisDay[0];
    const bodyText =
      onThisDay.length === 1
        ? first.post.caption?.slice(0, 100) ||
          `Xem lại khoảnh khắc đáng yêu của ${pet.name} ngày ${formatDateVi(first.post.memory_date)}!`
        : `Có ${onThisDay.length} kỷ niệm cũ của ${pet.name} vào đúng ngày này — bấm để xem lại nhé!`;

    const res = await dispatchNotificationToUsers({
      userIds: familyUserIds,
      type: "on_this_day",
      title: `✨ ${first.label} của ${pet.name}`,
      body: bodyText,
      url: `/#post-${first.post.id}`,
      dedupeKey: `on_this_day:${pet.id}:${todayVN}`,
    });
    summary.onThisDaySent += res.inAppCreated;
  }

  return NextResponse.json({ ok: true, summary });
}
