export type NotificationType =
  | "health"
  | "birthday"
  | "on_this_day"
  | "new_post"
  | "new_comment"
  | "test";

export interface AppNotification {
  id: string;
  user_id: string;
  type: NotificationType;
  title: string;
  body: string;
  url: string;
  is_read: boolean;
  dedupe_key: string | null;
  created_at: string;
}

export const NOTIFICATION_TYPE_EMOJI: Record<NotificationType, string> = {
  health: "💉",
  birthday: "🎂",
  on_this_day: "✨",
  new_post: "📸",
  new_comment: "💬",
  test: "🔔",
};
