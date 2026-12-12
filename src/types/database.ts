export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type RegistrationInterest =
  | "contestant_mr"
  | "contestant_miss"
  | "award_nominee"
  | "attendee";

export type RecordSource = "homepage" | "register_page" | "admin_created";

export type RegistrationStatus =
  | "new"
  | "reviewed"
  | "contacted"
  | "approved"
  | "rejected";

export type ContestantCategory = "mr_icon" | "miss_icon";

export type VoteTargetType = "contestant" | "award_nominee";

export type VoteTransactionStatus =
  | "pending"
  | "success"
  | "failed"
  | "abandoned"
  | "refunded";

export type AdminRole = "super_admin" | "admin" | "viewer";

export interface Database {
  public: {
    Tables: {
      admin_profiles: {
        Row: {
          id: string;
          display_name: string;
          role: AdminRole;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          display_name: string;
          role?: AdminRole;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          display_name?: string;
          role?: AdminRole;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      award_categories: {
        Row: {
          id: string;
          name: string;
          description: string | null;
          display_order: number;
          is_published: boolean;
          is_archived: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          description?: string | null;
          display_order?: number;
          is_published?: boolean;
          is_archived?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          description?: string | null;
          display_order?: number;
          is_published?: boolean;
          is_archived?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      award_nominees: {
        Row: {
          id: string;
          category_id: string;
          person_id: string | null;
          display_name: string;
          short_line: string | null;
          photo_url: string | null;
          is_organisation: boolean;
          cached_votes: number;
          display_order: number;
          is_published: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          category_id: string;
          person_id?: string | null;
          display_name: string;
          short_line?: string | null;
          photo_url?: string | null;
          is_organisation?: boolean;
          cached_votes?: number;
          display_order?: number;
          is_published?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          category_id?: string;
          person_id?: string | null;
          display_name?: string;
          short_line?: string | null;
          photo_url?: string | null;
          is_organisation?: boolean;
          cached_votes?: number;
          display_order?: number;
          is_published?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "award_nominees_category_id_fkey";
            columns: ["category_id"];
            isOneToOne: false;
            referencedRelation: "award_categories";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "award_nominees_person_id_fkey";
            columns: ["person_id"];
            isOneToOne: false;
            referencedRelation: "people";
            referencedColumns: ["id"];
          },
        ];
      };
      contestants: {
        Row: {
          id: string;
          person_id: string;
          title: string;
          category: ContestantCategory;
          photo_url: string | null;
          display_order: number;
          cached_votes: number;
          is_published: boolean;
          is_active: boolean;
          promoted_by: string | null;
          promoted_at: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          person_id: string;
          title: string;
          category: ContestantCategory;
          photo_url?: string | null;
          display_order?: number;
          cached_votes?: number;
          is_published?: boolean;
          is_active?: boolean;
          promoted_by?: string | null;
          promoted_at?: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          person_id?: string;
          title?: string;
          category?: ContestantCategory;
          photo_url?: string | null;
          display_order?: number;
          cached_votes?: number;
          is_published?: boolean;
          is_active?: boolean;
          promoted_by?: string | null;
          promoted_at?: string;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "contestants_person_id_fkey";
            columns: ["person_id"];
            isOneToOne: true;
            referencedRelation: "people";
            referencedColumns: ["id"];
          },
        ];
      };
      people: {
        Row: {
          id: string;
          full_name: string;
          email: string;
          phone: string;
          phone_clean: string;
          whatsapp_number: string;
          whatsapp_clean: string;
          whatsapp_same_as_phone: boolean;
          faculty: string;
          department: string;
          level: string;
          instagram_handle: string | null;
          photo_url: string | null;
          interest: RegistrationInterest;
          award_category_interest_id: string | null;
          note: string | null;
          source: RecordSource;
          registration_ref: string;
          consent_given: boolean;
          consent_at: string | null;
          status: RegistrationStatus;
          admin_notes: string | null;
          duplicate_attempt_count: number;
          last_duplicate_attempt_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          full_name: string;
          email: string;
          phone: string;
          phone_clean: string;
          whatsapp_number: string;
          whatsapp_clean: string;
          whatsapp_same_as_phone?: boolean;
          faculty: string;
          department: string;
          level: string;
          instagram_handle?: string | null;
          photo_url?: string | null;
          interest: RegistrationInterest;
          award_category_interest_id?: string | null;
          note?: string | null;
          source?: RecordSource;
          registration_ref: string;
          consent_given?: boolean;
          consent_at?: string | null;
          status?: RegistrationStatus;
          admin_notes?: string | null;
          duplicate_attempt_count?: number;
          last_duplicate_attempt_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          full_name?: string;
          email?: string;
          phone?: string;
          phone_clean?: string;
          whatsapp_number?: string;
          whatsapp_clean?: string;
          whatsapp_same_as_phone?: boolean;
          faculty?: string;
          department?: string;
          level?: string;
          instagram_handle?: string | null;
          photo_url?: string | null;
          interest?: RegistrationInterest;
          award_category_interest_id?: string | null;
          note?: string | null;
          source?: RecordSource;
          registration_ref?: string;
          consent_given?: boolean;
          consent_at?: string | null;
          status?: RegistrationStatus;
          admin_notes?: string | null;
          duplicate_attempt_count?: number;
          last_duplicate_attempt_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "people_award_category_interest_id_fkey";
            columns: ["award_category_interest_id"];
            isOneToOne: false;
            referencedRelation: "award_categories";
            referencedColumns: ["id"];
          },
        ];
      };
      site_settings: {
        Row: {
          id: number;
          voting_open_contestants: boolean;
          voting_open_awards: boolean;
          nominees_published: boolean;
          registration_open: boolean;
          price_per_vote_naira: number;
          show_vote_counts: boolean;
          show_leaders: boolean;
          voting_opens_at: string | null;
          voting_closes_at: string | null;
          finale_date_text: string | null;
          venue_text: string | null;
          voting_coming_soon_message: string;
          nominees_coming_soon_message: string;
          sticky_bar_text: string;
          updated_by: string | null;
          updated_at: string;
        };
        Insert: {
          id?: number;
          voting_open_contestants?: boolean;
          voting_open_awards?: boolean;
          nominees_published?: boolean;
          registration_open?: boolean;
          price_per_vote_naira?: number;
          show_vote_counts?: boolean;
          show_leaders?: boolean;
          voting_opens_at?: string | null;
          voting_closes_at?: string | null;
          finale_date_text?: string | null;
          venue_text?: string | null;
          voting_coming_soon_message?: string;
          nominees_coming_soon_message?: string;
          sticky_bar_text?: string;
          updated_by?: string | null;
          updated_at?: string;
        };
        Update: {
          id?: number;
          voting_open_contestants?: boolean;
          voting_open_awards?: boolean;
          nominees_published?: boolean;
          registration_open?: boolean;
          price_per_vote_naira?: number;
          show_vote_counts?: boolean;
          show_leaders?: boolean;
          voting_opens_at?: string | null;
          voting_closes_at?: string | null;
          finale_date_text?: string | null;
          venue_text?: string | null;
          voting_coming_soon_message?: string;
          nominees_coming_soon_message?: string;
          sticky_bar_text?: string;
          updated_by?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      vote_adjustments: {
        Row: {
          id: string;
          target_type: VoteTargetType;
          contestant_id: string | null;
          nominee_id: string | null;
          quantity_delta: number;
          reason: string;
          admin_id: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          target_type: VoteTargetType;
          contestant_id?: string | null;
          nominee_id?: string | null;
          quantity_delta: number;
          reason: string;
          admin_id: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          target_type?: VoteTargetType;
          contestant_id?: string | null;
          nominee_id?: string | null;
          quantity_delta?: number;
          reason?: string;
          admin_id?: string;
          created_at?: string;
        };
        Relationships: [];
      };
      vote_transactions: {
        Row: {
          id: string;
          reference: string;
          paystack_reference: string | null;
          voter_name: string;
          voter_email: string;
          voter_phone: string;
          target_type: VoteTargetType;
          contestant_id: string | null;
          nominee_id: string | null;
          quantity: number;
          unit_price_kobo: number;
          amount_kobo: number;
          status: VoteTransactionStatus;
          paystack_status: string | null;
          channel: string | null;
          paid_at: string | null;
          webhook_received_at: string | null;
          votes_applied_at: string | null;
          metadata: Json | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          reference: string;
          paystack_reference?: string | null;
          voter_name: string;
          voter_email: string;
          voter_phone: string;
          target_type: VoteTargetType;
          contestant_id?: string | null;
          nominee_id?: string | null;
          quantity: number;
          unit_price_kobo: number;
          amount_kobo: number;
          status?: VoteTransactionStatus;
          paystack_status?: string | null;
          channel?: string | null;
          paid_at?: string | null;
          webhook_received_at?: string | null;
          votes_applied_at?: string | null;
          metadata?: Json | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          reference?: string;
          paystack_reference?: string | null;
          voter_name?: string;
          voter_email?: string;
          voter_phone?: string;
          target_type?: VoteTargetType;
          contestant_id?: string | null;
          nominee_id?: string | null;
          quantity?: number;
          unit_price_kobo?: number;
          amount_kobo?: number;
          status?: VoteTransactionStatus;
          paystack_status?: string | null;
          channel?: string | null;
          paid_at?: string | null;
          webhook_received_at?: string | null;
          votes_applied_at?: string | null;
          metadata?: Json | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      audit_log: {
        Row: {
          id: string;
          admin_id: string | null;
          action: string;
          target_type: string;
          target_id: string | null;
          details: Json | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          admin_id?: string | null;
          action: string;
          target_type: string;
          target_id?: string | null;
          details?: Json | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          admin_id?: string | null;
          action?: string;
          target_type?: string;
          target_id?: string | null;
          details?: Json | null;
          created_at?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      public_site_settings: {
        Row: {
          voting_open_contestants: boolean;
          voting_open_awards: boolean;
          nominees_published: boolean;
          registration_open: boolean;
          price_per_vote_naira: number;
          show_vote_counts: boolean;
          show_leaders: boolean;
          voting_opens_at: string | null;
          voting_closes_at: string | null;
          finale_date_text: string | null;
          venue_text: string | null;
          voting_coming_soon_message: string;
          nominees_coming_soon_message: string;
          sticky_bar_text: string;
        };
        Relationships: [];
      };
      public_contestants: {
        Row: {
          id: string;
          name: string;
          title: string;
          category: ContestantCategory;
          photo_url: string;
          display_order: number;
          votes: number | null;
        };
        Relationships: [];
      };
      public_award_nominees: {
        Row: {
          id: string;
          category_id: string;
          display_name: string;
          short_line: string | null;
          photo_url: string;
          is_organisation: boolean;
          display_order: number;
          votes: number | null;
        };
        Relationships: [];
      };
    };
    Functions: {
      current_admin_role: {
        Args: Record<PropertyKey, never>;
        Returns: AdminRole | null;
      };
      is_active_admin: {
        Args: Record<PropertyKey, never>;
        Returns: boolean;
      };
      can_edit_admin_data: {
        Args: Record<PropertyKey, never>;
        Returns: boolean;
      };
      is_super_admin: {
        Args: Record<PropertyKey, never>;
        Returns: boolean;
      };
      apply_verified_vote_transaction: {
        Args: {
          p_reference: string;
          p_paystack_status: string;
          p_channel: string;
          p_paid_at: string;
          p_webhook_received_at: string | null;
          p_paid_amount_kobo: number;
          p_gateway_metadata?: Json;
        };
        Returns: Json;
      };
      mark_stale_pending_votes_abandoned: {
        Args: Record<PropertyKey, never>;
        Returns: number;
      };
    };
    Enums: {
      registration_interest: RegistrationInterest;
      record_source: RecordSource;
      registration_status: RegistrationStatus;
      contestant_category: ContestantCategory;
      vote_target_type: VoteTargetType;
      vote_transaction_status: VoteTransactionStatus;
      admin_role: AdminRole;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
}
