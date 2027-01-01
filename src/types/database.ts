export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type TaskPriority = "low" | "medium" | "high";
export type TaskStatus = "pending" | "in_progress" | "completed";
export type SessionType = "pomodoro" | "stopwatch" | "manual";
export type ThemePreference = "system" | "light" | "dark";
export type BookStatus = "to_read" | "reading" | "completed";

export interface Database {
  public: {
    Tables: {
      subject_groups: {
        Row: {
          id: string;
          user_id: string;
          name: string;
          position: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          name: string;
          position?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          name?: string;
          position?: number;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      subjects: {
        Row: {
          id: string;
          user_id: string;
          group_id: string | null;
          name: string;
          color: string;
          icon: string;
          weekly_goal_minutes: number;
          position: number;
          archived: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          group_id?: string | null;
          name: string;
          color?: string;
          icon?: string;
          weekly_goal_minutes?: number;
          position?: number;
          archived?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          group_id?: string | null;
          name?: string;
          color?: string;
          icon?: string;
          weekly_goal_minutes?: number;
          position?: number;
          archived?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "subjects_group_id_fkey";
            columns: ["group_id"];
            isOneToOne: false;
            referencedRelation: "subject_groups";
            referencedColumns: ["id"];
          },
        ];
      };
      tasks: {
        Row: {
          id: string;
          user_id: string;
          subject_id: string;
          title: string;
          description: string | null;
          priority: TaskPriority;
          status: TaskStatus;
          due_date: string | null;
          estimated_pomodoros: number;
          position: number;
          completed_at: string | null;
          deleted_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          subject_id: string;
          title: string;
          description?: string | null;
          priority?: TaskPriority;
          status?: TaskStatus;
          due_date?: string | null;
          estimated_pomodoros?: number;
          position?: number;
          completed_at?: string | null;
          deleted_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          subject_id?: string;
          title?: string;
          description?: string | null;
          priority?: TaskPriority;
          status?: TaskStatus;
          due_date?: string | null;
          estimated_pomodoros?: number;
          position?: number;
          completed_at?: string | null;
          deleted_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "tasks_subject_id_fkey";
            columns: ["subject_id"];
            isOneToOne: false;
            referencedRelation: "subjects";
            referencedColumns: ["id"];
          },
        ];
      };
      study_sessions: {
        Row: {
          id: string;
          user_id: string;
          client_id: string | null;
          subject_id: string;
          task_id: string | null;
          session_type: SessionType;
          started_at: string;
          ended_at: string;
          duration_seconds: number;
          notes: string | null;
          difficulties: string | null;
          focus_rating: number | null;
          deleted_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          client_id?: string | null;
          subject_id: string;
          task_id?: string | null;
          session_type: SessionType;
          started_at: string;
          ended_at: string;
          duration_seconds: number;
          notes?: string | null;
          difficulties?: string | null;
          focus_rating?: number | null;
          deleted_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          client_id?: string | null;
          subject_id?: string;
          task_id?: string | null;
          session_type?: SessionType;
          started_at?: string;
          ended_at?: string;
          duration_seconds?: number;
          notes?: string | null;
          difficulties?: string | null;
          focus_rating?: number | null;
          deleted_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "study_sessions_subject_id_fkey";
            columns: ["subject_id"];
            isOneToOne: false;
            referencedRelation: "subjects";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "study_sessions_task_id_fkey";
            columns: ["task_id"];
            isOneToOne: false;
            referencedRelation: "tasks";
            referencedColumns: ["id"];
          },
        ];
      };
      books: {
        Row: {
          id: string;
          user_id: string;
          subject_id: string | null;
          title: string;
          author: string | null;
          status: BookStatus;
          cover_color: string;
          total_pages: number | null;
          current_page: number;
          rating: number | null;
          started_at: string | null;
          finished_at: string | null;
          summary: string | null;
          key_takeaways: string | null;
          favorite_quotes: string | null;
          deleted_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          subject_id?: string | null;
          title: string;
          author?: string | null;
          status?: BookStatus;
          cover_color?: string;
          total_pages?: number | null;
          current_page?: number;
          rating?: number | null;
          started_at?: string | null;
          finished_at?: string | null;
          summary?: string | null;
          key_takeaways?: string | null;
          favorite_quotes?: string | null;
          deleted_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          subject_id?: string | null;
          title?: string;
          author?: string | null;
          status?: BookStatus;
          cover_color?: string;
          total_pages?: number | null;
          current_page?: number;
          rating?: number | null;
          started_at?: string | null;
          finished_at?: string | null;
          summary?: string | null;
          key_takeaways?: string | null;
          favorite_quotes?: string | null;
          deleted_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "books_subject_id_fkey";
            columns: ["subject_id"];
            isOneToOne: false;
            referencedRelation: "subjects";
            referencedColumns: ["id"];
          },
        ];
      };
      user_settings: {
        Row: {
          user_id: string;
          focus_minutes: number;
          short_break_minutes: number;
          long_break_minutes: number;
          cycles_before_long_break: number;
          auto_start_break: boolean;
          auto_start_focus: boolean;
          daily_goal_minutes: number;
          sound_enabled: boolean;
          notifications_enabled: boolean;
          theme: ThemePreference;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          user_id: string;
          focus_minutes?: number;
          short_break_minutes?: number;
          long_break_minutes?: number;
          cycles_before_long_break?: number;
          auto_start_break?: boolean;
          auto_start_focus?: boolean;
          daily_goal_minutes?: number;
          sound_enabled?: boolean;
          notifications_enabled?: boolean;
          theme?: ThemePreference;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          user_id?: string;
          focus_minutes?: number;
          short_break_minutes?: number;
          long_break_minutes?: number;
          cycles_before_long_break?: number;
          auto_start_break?: boolean;
          auto_start_focus?: boolean;
          daily_goal_minutes?: number;
          sound_enabled?: boolean;
          notifications_enabled?: boolean;
          theme?: ThemePreference;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      delete_subject_atomic: {
        Args: {
          p_subject_id: string;
          p_delete_sessions?: boolean;
        };
        Returns: undefined;
      };
      reorder_tasks_atomic: {
        Args: {
          p_updates: Json;
        };
        Returns: undefined;
      };
      reorder_subjects_atomic: {
        Args: {
          p_updates: Json;
        };
        Returns: undefined;
      };
      reorder_subject_groups_atomic: {
        Args: {
          p_updates: Json;
        };
        Returns: undefined;
      };
      create_subject_group_with_subjects: {
        Args: {
          p_name: string;
          p_position?: number;
          p_subject_ids?: string[];
        };
        Returns: Database["public"]["Tables"]["subject_groups"]["Row"];
      };
      get_dashboard_summary: {
        Args: {
          p_timezone?: string;
        };
        Returns: Json;
      };
      list_journal_sessions_page: {
        Args: {
          p_timezone?: string;
          p_subject_id?: string | null;
          p_period?: string;
          p_rating?: string;
          p_query?: string;
          p_limit?: number;
          p_offset?: number;
        };
        Returns: Json;
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}

export type SubjectGroup = Database["public"]["Tables"]["subject_groups"]["Row"];
export type Subject = Database["public"]["Tables"]["subjects"]["Row"];
export type Task = Database["public"]["Tables"]["tasks"]["Row"];
export type StudySession = Database["public"]["Tables"]["study_sessions"]["Row"];
export type Book = Database["public"]["Tables"]["books"]["Row"];
export type UserSettings = Database["public"]["Tables"]["user_settings"]["Row"];
