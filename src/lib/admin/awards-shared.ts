export interface AdminAwardCategoryRecord {
  id: string;
  name: string;
  description: string | null;
  displayOrder: number;
  isPublished: boolean;
  isArchived: boolean;
  totalNominees: number;
  publishedNominees: number;
  totalVotes: number;
  createdAt: string;
  updatedAt: string;
}

export interface AdminCategoriesPageData {
  items: AdminAwardCategoryRecord[];
  nomineesPublished: boolean;
}

export interface AdminAwardNomineeRecord {
  id: string;
  categoryId: string;
  categoryName: string;
  categoryIsPublished: boolean;
  personId: string | null;
  personFullName: string | null;
  personRegistrationRef: string | null;
  displayName: string;
  shortLine: string | null;
  isOrganisation: boolean;
  nomineePhotoPath: string | null;
  personPhotoPath: string | null;
  previewPhotoUrl: string | null;
  hasAnyPhoto: boolean;
  hasPublicPhoto: boolean;
  cachedVotes: number;
  displayOrder: number;
  isPublished: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface NomineePersonOption {
  id: string;
  fullName: string;
  registrationRef: string;
  faculty: string;
  department: string;
  interest: string;
  hasPhoto: boolean;
  existingNomineeCategories: { categoryId: string; categoryName: string }[];
}

export interface AdminNomineesPageData {
  items: AdminAwardNomineeRecord[];
  categories: {
    id: string;
    name: string;
    isPublished: boolean;
    isArchived: boolean;
  }[];
  people: NomineePersonOption[];
  nomineesPublished: boolean;
}
