export type ReactionType = "paw" | "heart" | "laugh";

export interface ReactionCounts {
  paw: number;
  heart: number;
  laugh: number;
}

export const REACTION_META: Array<{
  type: ReactionType;
  emoji: string;
  label: string;
  activeBg: string;
  activeBorder: string;
}> = [
  {
    type: "paw",
    emoji: "🐾",
    label: "Dễ thương",
    activeBg: "#FFE8D6",
    activeBorder: "#FFB88C",
  },
  {
    type: "heart",
    emoji: "❤️",
    label: "Yêu thích",
    activeBg: "#FFE4EC",
    activeBorder: "#FF8FA3",
  },
  {
    type: "laugh",
    emoji: "😂",
    label: "Mắc cười",
    activeBg: "#FFF6D6",
    activeBorder: "#FCD34D",
  },
];

export interface PostComment {
  id: string;
  post_id: string;
  author_name: string;
  author_emoji: string;
  content: string;
  is_family: boolean;
  author_user_id: string | null;
  is_hidden: boolean;
  created_at: string;
}

export interface Milestone {
  id: string;
  pet_id: string;
  title: string;
  milestone_date: string; // YYYY-MM-DD
  icon_emoji: string;
  badge_color: string;
  description: string | null;
  linked_post_id: string | null;
  created_by_user_id: string | null;
  created_at: string;
  updated_at: string;
}

export const MILESTONE_EMOJI_PRESETS = [
  "🏆",
  "🏠",
  "🛁",
  "💉",
  "⚖️",
  "🎂",
  "✂️",
  "✈️",
  "🐟",
  "🧶",
  "⭐",
  "💖",
];

export const MILESTONE_COLORS = [
  { label: "Vàng bơ", value: "#FFF0B3" },
  { label: "Hồng đào", value: "#FFD1DC" },
  { label: "Xanh bạc hà", value: "#C7F2E3" },
  { label: "Tím oải hương", value: "#E4D4FF" },
  { label: "Cam mơ", value: "#FFE0B5" },
  { label: "Xanh trời", value: "#CBEAFF" },
];

export const MILESTONE_PRESETS: Array<{
  title: string;
  icon_emoji: string;
  badge_color: string;
  description: string;
}> = [
  {
    title: "Ngày đầu tiên về nhà mới",
    icon_emoji: "🏠",
    badge_color: "#FFD1DC",
    description: "Chính thức trở thành thành viên nhỏ của gia đình!",
  },
  {
    title: "Lần đầu tiên đi tắm",
    icon_emoji: "🛁",
    badge_color: "#CBEAFF",
    description: "Trải nghiệm tắm gội sạch thơm lần đầu trong đời.",
  },
  {
    title: "Hoàn thành mũi vaccine đầu tiên",
    icon_emoji: "💉",
    badge_color: "#E4D4FF",
    description: "Dũng cảm đi gặp bác sĩ thú y tiêm phòng khỏe mạnh.",
  },
  {
    title: "Đạt mốc cân nặng mới",
    icon_emoji: "⚖️",
    badge_color: "#C7F2E3",
    description: "Lớn phổng phao và mũm mĩm hơn hẳn!",
  },
  {
    title: "Hoàn thành triệt sản",
    icon_emoji: "✂️",
    badge_color: "#FFE0B5",
    description: "Vượt qua ca tiểu phẫu an toàn để sống khỏe dài lâu.",
  },
  {
    title: "Sinh nhật tròn tuổi",
    icon_emoji: "🎂",
    badge_color: "#FFF0B3",
    description: "Thêm một tuổi mới thật nhiều pate và đồ chơi!",
  },
];
