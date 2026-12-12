import type { ContestantCategory } from "@/types/database";

export interface AdminContestantRecord {
  id: string;
  personId: string;
  fullName: string;
  registrationRef: string;
  faculty: string;
  department: string;
  level: string;
  title: string;
  category: ContestantCategory;
  contestantPhotoPath: string | null;
  personPhotoPath: string | null;
  previewPhotoUrl: string | null;
  hasAnyPhoto: boolean;
  hasPublicPhoto: boolean;
  displayOrder: number;
  cachedVotes: number;
  isPublished: boolean;
  isActive: boolean;
  promotedByName: string | null;
  promotedAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface PromotablePersonOption {
  id: string;
  fullName: string;
  registrationRef: string;
  faculty: string;
  department: string;
  level: string;
  interest: string;
  hasPhoto: boolean;
  previewPhotoUrl: string | null;
}

export interface AdminContestantsPageData {
  items: AdminContestantRecord[];
  eligiblePeople: PromotablePersonOption[];
}

export const CONTESTANT_CATEGORY_LABELS: Record<ContestantCategory, string> = {
  mr_icon: "Mr ICON",
  miss_icon: "Miss ICON",
};
