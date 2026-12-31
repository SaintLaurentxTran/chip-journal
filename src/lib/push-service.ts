import "server-only";
import { sendNotification, setVapidDetails } from "web-push";
import { createAdminClient } from "@/src/utils/supabase/admin";
import type { NotificationType } from "@/src/types/notifications";

let vapidConfigured = false;

function ensureVapidConfigured(): boolean {
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim();
  const privateKey = process.env.VAPID_PRIVATE_KEY?.trim();

  if (!publicKey || !privateKey) {
    return false;
  }

  if (!vapidConfigured) {
    const subject =
      process.env.VAPID_SUBJECT?.trim() || "https://chipthui-journal.vercel.app";
    setVapidDetails(subject, publicKey, privateKey);
    vapidConfigured = true;
  }

  return true;
}

export async function getAllFamilyUserIds(): Promise<string[]> {
  const admin = createAdminClient();
  if (!admin) return [];

  const { data, error } = await admin.auth.admin.listUsers({
    page: 1,
    perPage: 100,
  });

  if (error || !data?.users) return [];
  return data.users.map((u) => u.id);
}

export interface DispatchNotificationInput {
  userIds: string[];
  type: NotificationType;
  title: string;
  body: string;
  url?: string;
  dedupeKey?: string;
  tag?: string;
}

export interface DispatchResult {
  inAppCreated: number;
  pushSent: number;
  pushFailed: number;
  pushErrors?: string[];
  skippedReason?: string;
}

/**
 * Persists in-app notifications (deduplicated if `dedupeKey` is provided) and sends
 * Web Push notifications to all registered devices of the newly notified users.
 */
export async function dispatchNotificationToUsers(
  input: DispatchNotificationInput
): Promise<DispatchResult> {
  const admin = createAdminClient();
  if (!admin) {
    return {
      inAppCreated: 0,
      pushSent: 0,
      pushFailed: 0,
      skippedReason: "Thiếu SUPABASE_SERVICE_ROLE_KEY",
    };
  }

  const uniqueUserIds = Array.from(new Set(input.userIds.filter(Boolean)));
  if (uniqueUserIds.length === 0) {
    return { inAppCreated: 0, pushSent: 0, pushFailed: 0 };
  }

  const targetUrl = input.url || "/";
  const notifiedUserIds: string[] = [];

  // 1. Create in-app notifications (with dedupe check so daily cron never double-notifies)
  for (const userId of uniqueUserIds) {
    if (input.dedupeKey) {
      const { data: existing } = await admin
        .from("notifications")
        .select("id")
        .eq("user_id", userId)
        .eq("dedupe_key", input.dedupeKey)
        .limit(1)
        .maybeSingle();

      if (existing) {
        continue;
      }
    }

    const { error: insErr } = await admin.from("notifications").insert({
      user_id: userId,
      type: input.type,
      title: input.title,
      body: input.body,
      url: targetUrl,
      dedupe_key: input.dedupeKey ?? null,
    });

    if (!insErr) {
      notifiedUserIds.push(userId);
    }
  }

  if (notifiedUserIds.length === 0) {
    return { inAppCreated: 0, pushSent: 0, pushFailed: 0 };
  }

  // 2. Send Web Push to all devices of newly notified users
  if (!ensureVapidConfigured()) {
    return {
      inAppCreated: notifiedUserIds.length,
      pushSent: 0,
      pushFailed: 0,
      skippedReason: "Chưa cấu hình VAPID keys",
    };
  }

  const { data: subs, error: subErr } = await admin
    .from("push_subscriptions")
    .select("id, endpoint, p256dh, auth")
    .in("user_id", notifiedUserIds);

  if (subErr || !subs || subs.length === 0) {
    return {
      inAppCreated: notifiedUserIds.length,
      pushSent: 0,
      pushFailed: 0,
    };
  }

  const payload = JSON.stringify({
    title: input.title,
    body: input.body,
    url: targetUrl,
    tag: input.tag || input.dedupeKey || `${input.type}-${Date.now()}`,
  });

  let pushSent = 0;
  let pushFailed = 0;
  const pushErrors: string[] = [];
  const expiredSubIds: string[] = [];

  await Promise.all(
    subs.map(async (sub) => {
      try {
        await sendNotification(
          {
            endpoint: sub.endpoint,
            keys: {
              p256dh: sub.p256dh,
              auth: sub.auth,
            },
          },
          payload,
          { TTL: 60 * 60 * 12 }
        );
        pushSent += 1;
      } catch (err) {
        pushFailed += 1;
        const statusCode =
          typeof err === "object" && err !== null && "statusCode" in err
            ? Number((err as { statusCode?: number }).statusCode)
            : 0;
        const errBody =
          typeof err === "object" && err !== null && "body" in err
            ? String((err as { body?: string }).body)
            : err instanceof Error
              ? err.message
              : String(err);
        pushErrors.push(`HTTP ${statusCode || "?"}: ${errBody.slice(0, 140)}`);
        if (statusCode === 404 || statusCode === 410) {
          expiredSubIds.push(sub.id);
        }
      }
    })
  );

  // Clean up expired subscriptions automatically
  if (expiredSubIds.length > 0) {
    await admin.from("push_subscriptions").delete().in("id", expiredSubIds);
  }

  return {
    inAppCreated: notifiedUserIds.length,
    pushSent,
    pushFailed,
    ...(pushErrors.length > 0 ? { pushErrors } : {}),
  };
}
