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
    PostgrestVersion: "17.2"
  }
  graphql_public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      graphql: {
        Args: {
          extensions?: Json
          operationName?: string
          query?: string
          variables?: Json
        }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  public: {
    Tables: {
      books: {
        Row: {
          author: string | null
          cover_color: string
          cover_url: string | null
          created_at: string
          current_page: number
          deleted_at: string | null
          external_url: string | null
          favorite_quotes: string | null
          finished_at: string | null
          google_volume_id: string | null
          id: string
          key_takeaways: string | null
          last_read_at: string | null
          last_synced_at: string | null
          rating: number | null
          started_at: string | null
          status: Database["public"]["Enums"]["book_status"]
          subject_id: string | null
          summary: string | null
          title: string
          total_pages: number | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          author?: string | null
          cover_color?: string
          cover_url?: string | null
          created_at?: string
          current_page?: number
          deleted_at?: string | null
          external_url?: string | null
          favorite_quotes?: string | null
          finished_at?: string | null
          google_volume_id?: string | null
          id?: string
          key_takeaways?: string | null
          last_read_at?: string | null
          last_synced_at?: string | null
          rating?: number | null
          started_at?: string | null
          status?: Database["public"]["Enums"]["book_status"]
          subject_id?: string | null
          summary?: string | null
          title: string
          total_pages?: number | null
          updated_at?: string
          user_id: string
        }
        Update: {
          author?: string | null
          cover_color?: string
          cover_url?: string | null
          created_at?: string
          current_page?: number
          deleted_at?: string | null
          external_url?: string | null
          favorite_quotes?: string | null
          finished_at?: string | null
          google_volume_id?: string | null
          id?: string
          key_takeaways?: string | null
          last_read_at?: string | null
          last_synced_at?: string | null
          rating?: number | null
          started_at?: string | null
          status?: Database["public"]["Enums"]["book_status"]
          subject_id?: string | null
          summary?: string | null
          title?: string
          total_pages?: number | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "books_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id"]
          },
        ]
      }
      google_books_connections: {
        Row: {
          access_token: string
          created_at: string
          expires_at: string
          last_synced_at: string | null
          refresh_token: string | null
          scope: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          access_token: string
          created_at?: string
          expires_at: string
          last_synced_at?: string | null
          refresh_token?: string | null
          scope?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          access_token?: string
          created_at?: string
          expires_at?: string
          last_synced_at?: string | null
          refresh_token?: string | null
          scope?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      study_sessions: {
        Row: {
          client_id: string | null
          created_at: string
          deleted_at: string | null
          difficulties: string | null
          duration_seconds: number
          ended_at: string
          focus_rating: number | null
          id: string
          notes: string | null
          session_type: string
          started_at: string
          subject_id: string
          task_id: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          client_id?: string | null
          created_at?: string
          deleted_at?: string | null
          difficulties?: string | null
          duration_seconds: number
          ended_at: string
          focus_rating?: number | null
          id?: string
          notes?: string | null
          session_type: string
          started_at: string
          subject_id: string
          task_id?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          client_id?: string | null
          created_at?: string
          deleted_at?: string | null
          difficulties?: string | null
          duration_seconds?: number
          ended_at?: string
          focus_rating?: number | null
          id?: string
          notes?: string | null
          session_type?: string
          started_at?: string
          subject_id?: string
          task_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "study_sessions_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "study_sessions_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      subject_groups: {
        Row: {
          created_at: string
          id: string
          name: string
          position: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name: string
          position?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          position?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      subjects: {
        Row: {
          archived: boolean
          color: string
          created_at: string
          group_id: string | null
          icon: string
          id: string
          name: string
          position: number
          updated_at: string
          user_id: string
          weekly_goal_minutes: number
        }
        ComputedFields: never
        Insert: {
          archived?: boolean
          color?: string
          created_at?: string
          group_id?: string | null
          icon?: string
          id?: string
          name: string
          position?: number
          updated_at?: string
          user_id: string
          weekly_goal_minutes?: number
        }
        Update: {
          archived?: boolean
          color?: string
          created_at?: string
          group_id?: string | null
          icon?: string
          id?: string
          name?: string
          position?: number
          updated_at?: string
          user_id?: string
          weekly_goal_minutes?: number
        }
        Relationships: [
          {
            foreignKeyName: "subjects_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "subject_groups"
            referencedColumns: ["id"]
          },
        ]
      }
      tasks: {
        Row: {
          completed_at: string | null
          created_at: string
          deleted_at: string | null
          description: string | null
          due_date: string | null
          estimated_pomodoros: number
          id: string
          position: number
          priority: string
          status: string
          subject_id: string
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          created_at?: string
          deleted_at?: string | null
          description?: string | null
          due_date?: string | null
          estimated_pomodoros?: number
          id?: string
          position?: number
          priority?: string
          status?: string
          subject_id: string
          title: string
          updated_at?: string
          user_id: string
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          deleted_at?: string | null
          description?: string | null
          due_date?: string | null
          estimated_pomodoros?: number
          id?: string
          position?: number
          priority?: string
          status?: string
          subject_id?: string
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tasks_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id"]
          },
        ]
      }
      user_settings: {
        Row: {
          auto_start_break: boolean
          auto_start_focus: boolean
          created_at: string
          cycles_before_long_break: number
          daily_goal_minutes: number
          focus_minutes: number
          long_break_minutes: number
          notifications_enabled: boolean
          short_break_minutes: number
          sound_enabled: boolean
          theme: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          auto_start_break?: boolean
          auto_start_focus?: boolean
          created_at?: string
          cycles_before_long_break?: number
          daily_goal_minutes?: number
          focus_minutes?: number
          long_break_minutes?: number
          notifications_enabled?: boolean
          short_break_minutes?: number
          sound_enabled?: boolean
          theme?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          auto_start_break?: boolean
          auto_start_focus?: boolean
          created_at?: string
          cycles_before_long_break?: number
          daily_goal_minutes?: number
          focus_minutes?: number
          long_break_minutes?: number
          notifications_enabled?: boolean
          short_break_minutes?: number
          sound_enabled?: boolean
          theme?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      create_subject_group_with_subjects: {
        Args: { p_name: string; p_position?: number; p_subject_ids?: string[] }
        Returns: {
          created_at: string
          id: string
          name: string
          position: number
          updated_at: string
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "subject_groups"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      delete_subject_atomic: {
        Args: { p_delete_sessions?: boolean; p_subject_id: string }
        Returns: undefined
      }
      get_dashboard_summary: { Args: { p_timezone?: string }; Returns: Json }
      list_journal_sessions_page: {
        Args: {
          p_limit?: number
          p_offset?: number
          p_period?: string
          p_query?: string
          p_rating?: string
          p_subject_id?: string
          p_timezone?: string
        }
        Returns: Json
      }
      normalize_search_text: { Args: { input_text: string }; Returns: string }
      reorder_subject_groups_atomic: {
        Args: { p_updates: Json }
        Returns: undefined
      }
      reorder_subjects_atomic: { Args: { p_updates: Json }; Returns: undefined }
      reorder_tasks_atomic: { Args: { p_updates: Json }; Returns: undefined }
    }
    Enums: {
      book_status: "to_read" | "reading" | "completed"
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
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      book_status: ["to_read", "reading", "completed"],
    },
  },
} as const
