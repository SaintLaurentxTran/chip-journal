export type HealthScheduleCategory = "vaccine" | "deworm" | "flea" | "other";

export interface WeightLog {
  id: string;
  pet_id: string;
  weight_kg: number;
  measured_at: string; // YYYY-MM-DD
  note: string | null;
  created_by_user_id: string | null;
  created_at: string;
}

export interface HealthSchedule {
  id: string;
  pet_id: string;
  category: HealthScheduleCategory;
  title: string;
  last_done_date: string | null; // YYYY-MM-DD
  next_due_date: string; // YYYY-MM-DD
  interval_days: number | null;
  notes: string | null;
  created_by_user_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface VetAttachment {
  drive_file_id: string;
  file_name: string;
  mime_type: string;
  media_type: "image" | "video";
}

export interface VetVisit {
  id: string;
  pet_id: string;
  visit_date: string; // YYYY-MM-DD
  clinic_name: string | null;
  reason: string;
  diagnosis: string | null;
  treatment: string | null;
  cost_vnd: number | null;
  attachments: VetAttachment[];
  created_by_user_id: string | null;
  created_at: string;
  updated_at: string;
}

export const SCHEDULE_CATEGORY_META: Record<
  HealthScheduleCategory,
  {
    label: string;
    emoji: string;
    bg: string;
    border: string;
    text: string;
    defaultIntervalDays: number;
    placeholderTitle: string;
  }
> = {
  vaccine: {
    label: "Tiêm phòng",
    emoji: "💉",
    bg: "#F3ECFF",
    border: "#D4B5FF",
    text: "#5D4585",
    defaultIntervalDays: 365,
    placeholderTitle: "Ví dụ: Vaccine 4 bệnh (FVRCP) / Tiêm phòng dại",
  },
  deworm: {
    label: "Tẩy giun",
    emoji: "💊",
    bg: "#E8FAF3",
    border: "#A8E6CF",
    text: "#2D6A4F",
    defaultIntervalDays: 90,
    placeholderTitle: "Ví dụ: Tẩy giun định kỳ (Drontal / Milbemax)",
  },
  flea: {
    label: "Nhỏ gáy / Ve rận",
    emoji: "💧",
    bg: "#E8F6FF",
    border: "#BAE6FD",
    text: "#1E5F8A",
    defaultIntervalDays: 30,
    placeholderTitle: "Ví dụ: Nhỏ gáy Revolution / Broadline",
  },
  other: {
    label: "Chăm sóc khác",
    emoji: "🩺",
    bg: "#FFF5E6",
    border: "#FFE0B5",
    text: "#6E5239",
    defaultIntervalDays: 180,
    placeholderTitle: "Ví dụ: Khám tổng quát / Lấy cao răng",
  },
};

export const SCHEDULE_PRESETS: Array<{
  category: HealthScheduleCategory;
  title: string;
  intervalDays: number;
}> = [
  { category: "vaccine", title: "Vaccine 4 bệnh (FVRCP)", intervalDays: 365 },
  { category: "vaccine", title: "Vaccine phòng Dại", intervalDays: 365 },
  { category: "deworm", title: "Tẩy giun định kỳ", intervalDays: 90 },
  { category: "flea", title: "Nhỏ gáy trị ve rận & rận tai", intervalDays: 30 },
  { category: "other", title: "Khám sức khỏe tổng quát", intervalDays: 180 },
];
