import { io } from "next/cache";
import { createPublicClient } from "@/src/utils/supabase/public";
import type { Pet } from "@/src/types/database";
import type {
  HealthSchedule,
  VetAttachment,
  VetVisit,
  WeightLog,
} from "@/src/types/health";

export interface HealthBookData {
  pet: Pet | null;
  weightLogs: WeightLog[];
  schedules: HealthSchedule[];
  vetVisits: VetVisit[];
  schemaError?: string;
}

export async function fetchHealthBookData(): Promise<HealthBookData> {
  await io();
  const supabase = createPublicClient();

  const petsRes = await supabase
    .from("pets")
    .select("*")
    .order("is_primary", { ascending: false })
    .order("created_at", { ascending: true })
    .limit(1);

  if (petsRes.error) {
    return {
      pet: null,
      weightLogs: [],
      schedules: [],
      vetVisits: [],
      schemaError: petsRes.error.message,
    };
  }

  const pet = (petsRes.data?.[0] as Pet | undefined) ?? null;
  if (!pet) {
    return { pet: null, weightLogs: [], schedules: [], vetVisits: [] };
  }

  const [weightsRes, schedulesRes, visitsRes] = await Promise.all([
    supabase
      .from("weight_logs")
      .select("*")
      .eq("pet_id", pet.id)
      .order("measured_at", { ascending: true })
      .order("created_at", { ascending: true }),
    supabase
      .from("health_schedules")
      .select("*")
      .eq("pet_id", pet.id)
      .order("next_due_date", { ascending: true }),
    supabase
      .from("vet_visits")
      .select("*")
      .eq("pet_id", pet.id)
      .order("visit_date", { ascending: false })
      .order("created_at", { ascending: false }),
  ]);

  const firstErr = weightsRes.error || schedulesRes.error || visitsRes.error;
  if (firstErr) {
    return {
      pet,
      weightLogs: [],
      schedules: [],
      vetVisits: [],
      schemaError: firstErr.message,
    };
  }

  const weightLogs: WeightLog[] = (weightsRes.data ?? []).map((w) => ({
    ...w,
    weight_kg: Number(w.weight_kg),
  }));

  const schedules = (schedulesRes.data ?? []) as HealthSchedule[];

  const vetVisits: VetVisit[] = (visitsRes.data ?? []).map((v) => ({
    ...v,
    cost_vnd: v.cost_vnd !== null && v.cost_vnd !== undefined ? Number(v.cost_vnd) : null,
    attachments: Array.isArray(v.attachments) ? (v.attachments as VetAttachment[]) : [],
  }));

  return { pet, weightLogs, schedules, vetVisits };
}

/**
 * Lightweight fetch for the Home page reminder banner (fails silently if Phase 2 migration isn't run yet).
 */
export async function fetchPetHealthSchedules(petId: string): Promise<HealthSchedule[]> {
  await io();
  const supabase = createPublicClient();
  const { data, error } = await supabase
    .from("health_schedules")
    .select("*")
    .eq("pet_id", petId)
    .order("next_due_date", { ascending: true });

  if (error || !data) return [];
  return data as HealthSchedule[];
}
