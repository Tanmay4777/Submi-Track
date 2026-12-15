export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.17"
  }
  public: {
    Tables: {
      assignments: {
        Row: {
          attachments: NonNullable<Json>
          created_at: string
          deadline: string | null
          description: string
          id: string
          status: Database["public"]["Enums"]["assignment_status"]
          subject: string
          teacher_id: string
          title: string
          total_marks: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          attachments?: NonNullable<Json>
          created_at?: string
          deadline?: string | null
          description?: string
          id?: string
          status?: Database["public"]["Enums"]["assignment_status"]
          subject?: string
          teacher_id: string
          title: string
          total_marks?: number
          updated_at?: string
        }
        Update: {
          attachments?: NonNullable<Json>
          created_at?: string
          deadline?: string | null
          description?: string
          id?: string
          status?: Database["public"]["Enums"]["assignment_status"]
          subject?: string
          teacher_id?: string
          title?: string
          total_marks?: number
          updated_at?: string
        }
        Relationships: []
      }
      audit_logs: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          details: NonNullable<Json>
          id: string
          target_id: string | null
          target_type: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          details?: NonNullable<Json>
          id?: string
          target_id?: string | null
          target_type: string
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          details?: NonNullable<Json>
          id?: string
          target_id?: string | null
          target_type?: string
        }
        Relationships: []
      }
      background_jobs: {
        Row: {
          key: string
          last_error: string | null
          last_run_at: string | null
          locked_until: string | null
          pause_reason: string | null
          paused: boolean
          runs: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          key: string
          last_error?: string | null
          last_run_at?: string | null
          locked_until?: string | null
          pause_reason?: string | null
          paused?: boolean
          runs?: number
          updated_at?: string
        }
        Update: {
          key?: string
          last_error?: string | null
          last_run_at?: string | null
          locked_until?: string | null
          pause_reason?: string | null
          paused?: boolean
          runs?: number
          updated_at?: string
        }
        Relationships: []
      }
      content_reports: {
        Row: {
          created_at: string
          id: string
          reason: string
          reporter_id: string
          resolved_at: string | null
          resolved_by: string | null
          status: Database["public"]["Enums"]["report_status"]
          target_id: string
          target_type: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          reason: string
          reporter_id: string
          resolved_at?: string | null
          resolved_by?: string | null
          status?: Database["public"]["Enums"]["report_status"]
          target_id: string
          target_type: string
        }
        Update: {
          created_at?: string
          id?: string
          reason?: string
          reporter_id?: string
          resolved_at?: string | null
          resolved_by?: string | null
          status?: Database["public"]["Enums"]["report_status"]
          target_id?: string
          target_type?: string
        }
        Relationships: []
      }
      doubt_replies: {
        Row: {
          attachments: NonNullable<Json>
          author_id: string
          body: string
          created_at: string
          doubt_id: string
          hidden_reason: string | null
          id: string
          is_hidden: boolean
          parent_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          attachments?: NonNullable<Json>
          author_id: string
          body: string
          created_at?: string
          doubt_id: string
          hidden_reason?: string | null
          id?: string
          is_hidden?: boolean
          parent_id?: string | null
          updated_at?: string
        }
        Update: {
          attachments?: NonNullable<Json>
          author_id?: string
          body?: string
          created_at?: string
          doubt_id?: string
          hidden_reason?: string | null
          id?: string
          is_hidden?: boolean
          parent_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "doubt_replies_doubt_id_fkey"
            columns: ["doubt_id"]
            isOneToOne: false
            referencedRelation: "doubts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "doubt_replies_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "doubt_replies"
            referencedColumns: ["id"]
          },
        ]
      }
      doubt_reply_votes: {
        Row: {
          created_at: string
          id: string
          reply_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          reply_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          reply_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "doubt_reply_votes_reply_id_fkey"
            columns: ["reply_id"]
            isOneToOne: false
            referencedRelation: "doubt_replies"
            referencedColumns: ["id"]
          },
        ]
      }
      doubts: {
        Row: {
          accepted_reply_id: string | null
          attachments: NonNullable<Json>
          author_id: string
          created_at: string
          description: string
          hidden_reason: string | null
          id: string
          is_hidden: boolean
          is_pinned: boolean
          status: Database["public"]["Enums"]["doubt_status"]
          subject: string
          title: string
          updated_at: string
          view_count: number
        }
        ComputedFields: never
        Insert: {
          accepted_reply_id?: string | null
          attachments?: NonNullable<Json>
          author_id: string
          created_at?: string
          description?: string
          hidden_reason?: string | null
          id?: string
          is_hidden?: boolean
          is_pinned?: boolean
          status?: Database["public"]["Enums"]["doubt_status"]
          subject?: string
          title: string
          updated_at?: string
          view_count?: number
        }
        Update: {
          accepted_reply_id?: string | null
          attachments?: NonNullable<Json>
          author_id?: string
          created_at?: string
          description?: string
          hidden_reason?: string | null
          id?: string
          is_hidden?: boolean
          is_pinned?: boolean
          status?: Database["public"]["Enums"]["doubt_status"]
          subject?: string
          title?: string
          updated_at?: string
          view_count?: number
        }
        Relationships: [
          {
            foreignKeyName: "doubts_accepted_reply_id_fkey"
            columns: ["accepted_reply_id"]
            isOneToOne: false
            referencedRelation: "doubt_replies"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_preferences: {
        Row: {
          announcements: boolean
          assignments: boolean
          community: boolean
          created_at: string
          deadlines: boolean
          grading: boolean
          submissions: boolean
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          announcements?: boolean
          assignments?: boolean
          community?: boolean
          created_at?: string
          deadlines?: boolean
          grading?: boolean
          submissions?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          announcements?: boolean
          assignments?: boolean
          community?: boolean
          created_at?: string
          deadlines?: boolean
          grading?: boolean
          submissions?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      notifications: {
        Row: {
          body: string
          category: Database["public"]["Enums"]["notification_category"]
          created_at: string
          dedupe_key: string | null
          entity_id: string | null
          id: string
          link: string
          read_at: string | null
          title: string
          type: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body?: string
          category: Database["public"]["Enums"]["notification_category"]
          created_at?: string
          dedupe_key?: string | null
          entity_id?: string | null
          id?: string
          link?: string
          read_at?: string | null
          title: string
          type: string
          user_id: string
        }
        Update: {
          body?: string
          category?: Database["public"]["Enums"]["notification_category"]
          created_at?: string
          dedupe_key?: string | null
          entity_id?: string | null
          id?: string
          link?: string
          read_at?: string | null
          title?: string
          type?: string
          user_id?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_url: string | null
          bio: string | null
          created_at: string
          email: string
          full_name: string
          id: string
          institution: string
          is_active: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          bio?: string | null
          created_at?: string
          email?: string
          full_name?: string
          id: string
          institution?: string
          is_active?: boolean
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          bio?: string | null
          created_at?: string
          email?: string
          full_name?: string
          id?: string
          institution?: string
          is_active?: boolean
          updated_at?: string
        }
        Relationships: []
      }
      rate_limits: {
        Row: {
          bucket: string
          hits: number
          user_id: string
          window_start: string
        }
        ComputedFields: never
        Insert: {
          bucket: string
          hits?: number
          user_id: string
          window_start: string
        }
        Update: {
          bucket?: string
          hits?: number
          user_id?: string
          window_start?: string
        }
        Relationships: []
      }
      submission_history: {
        Row: {
          assignment_id: string
          attachments: NonNullable<Json>
          attempt: number
          created_at: string
          id: string
          note: string
          student_id: string
          submission_id: string
          was_late: boolean
        }
        ComputedFields: never
        Insert: {
          assignment_id: string
          attachments?: NonNullable<Json>
          attempt?: number
          created_at?: string
          id?: string
          note?: string
          student_id: string
          submission_id: string
          was_late?: boolean
        }
        Update: {
          assignment_id?: string
          attachments?: NonNullable<Json>
          attempt?: number
          created_at?: string
          id?: string
          note?: string
          student_id?: string
          submission_id?: string
          was_late?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "submission_history_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: false
            referencedRelation: "assignments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "submission_history_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "submissions"
            referencedColumns: ["id"]
          },
        ]
      }
      submissions: {
        Row: {
          assignment_id: string
          attachments: NonNullable<Json>
          created_at: string
          feedback: string | null
          grade: number | null
          id: string
          note: string
          status: Database["public"]["Enums"]["submission_status"]
          student_id: string
          submitted_at: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          assignment_id: string
          attachments?: NonNullable<Json>
          created_at?: string
          feedback?: string | null
          grade?: number | null
          id?: string
          note?: string
          status?: Database["public"]["Enums"]["submission_status"]
          student_id: string
          submitted_at?: string
          updated_at?: string
        }
        Update: {
          assignment_id?: string
          attachments?: NonNullable<Json>
          created_at?: string
          feedback?: string | null
          grade?: number | null
          id?: string
          note?: string
          status?: Database["public"]["Enums"]["submission_status"]
          student_id?: string
          submitted_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "submissions_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: false
            referencedRelation: "assignments"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      can_read_submission_object: { Args: { _name: string }; Returns: boolean }
      check_rate_limit: {
        Args: { _bucket: string; _max: number; _window_seconds: number }
        Returns: boolean
      }
      emit_notification: {
        Args: {
          _body: string
          _category: Database["public"]["Enums"]["notification_category"]
          _dedupe_key: string
          _entity_id: string
          _link: string
          _title: string
          _type: string
          _user_id: string
        }
        Returns: undefined
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      run_deadline_reminders: { Args: { _limit?: number }; Returns: Json }
    }
    Enums: {
      app_role: "student" | "teacher" | "admin"
      assignment_status: "draft" | "published" | "archived"
      doubt_status: "open" | "resolved" | "closed"
      notification_category:
        | "assignments"
        | "deadlines"
        | "submissions"
        | "grading"
        | "community"
        | "announcements"
      report_status: "open" | "resolved" | "dismissed"
      submission_status: "submitted" | "late" | "graded"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["student", "teacher", "admin"],
      assignment_status: ["draft", "published", "archived"],
      doubt_status: ["open", "resolved", "closed"],
      notification_category: [
        "assignments",
        "deadlines",
        "submissions",
        "grading",
        "community",
        "announcements",
      ],
      report_status: ["open", "resolved", "dismissed"],
      submission_status: ["submitted", "late", "graded"],
    },
  },
} as const
