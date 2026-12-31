import { io } from "next/cache";
import { createPublicClient } from "@/src/utils/supabase/public";
import { fetchJournalData } from "@/src/lib/journal-queries";
import type { Pet, PostWithRelations } from "@/src/types/database";
import type { Milestone } from "@/src/types/phase3";

export interface MilestonesPageData {
  pet: Pet | null;
  milestones: Milestone[];
  posts: PostWithRelations[];
  schemaError?: string;
}

export async function fetchMilestonesData(): Promise<MilestonesPageData> {
  await io();
  const journal = await fetchJournalData();

  if (journal.schemaError || !journal.pet) {
    return {
      pet: journal.pet,
      milestones: [],
      posts: journal.posts,
      schemaError: journal.schemaError,
    };
  }

  const supabase = createPublicClient();
  const { data, error } = await supabase
    .from("milestones")
    .select("*")
    .eq("pet_id", journal.pet.id)
    .order("milestone_date", { ascending: false })
    .order("created_at", { ascending: false });

  if (error) {
    return {
      pet: journal.pet,
      milestones: [],
      posts: journal.posts,
      schemaError: error.message,
    };
  }

  return {
    pet: journal.pet,
    milestones: (data ?? []) as Milestone[],
    posts: journal.posts,
  };
}
