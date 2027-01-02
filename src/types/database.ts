import type { Database as GeneratedDatabase } from "./database.generated";

export type { Json } from "./database.generated";

export type TaskPriority = "low" | "medium" | "high";
export type TaskStatus = "pending" | "in_progress" | "completed";
export type SessionType = "pomodoro" | "stopwatch" | "manual";
export type ThemePreference = "system" | "light" | "dark";
export type BookStatus = GeneratedDatabase["public"]["Enums"]["book_status"];

type GeneratedPublicSchema = GeneratedDatabase["public"];
type GeneratedTables = GeneratedPublicSchema["Tables"];
type GeneratedFunctions = GeneratedPublicSchema["Functions"];

type ReplaceFields<
  TBase,
  TOverrides extends Partial<Record<keyof TBase, unknown>>,
> = {
  [K in keyof TBase]: K extends keyof TOverrides ? TOverrides[K] : TBase[K];
};

type NarrowTable<
  TTable extends {
    Row: Record<string, unknown>;
    Insert: Record<string, unknown>;
    Update: Record<string, unknown>;
  },
  TOverrides extends Partial<Record<keyof TTable["Row"], unknown>>,
> = Omit<TTable, "Row" | "Insert" | "Update"> & {
  Row: ReplaceFields<TTable["Row"], TOverrides>;
  Insert: ReplaceFields<
    TTable["Insert"],
    Extract<TOverrides, Partial<Record<keyof TTable["Insert"], unknown>>>
  >;
  Update: ReplaceFields<
    TTable["Update"],
    Extract<TOverrides, Partial<Record<keyof TTable["Update"], unknown>>>
  >;
};

type BookGoogleMetadataColumns = {
  cover_url: string | null;
  google_volume_id: string | null;
  external_url: string | null;
  last_synced_at: string | null;
  last_read_at: string | null;
};

type BooksTableWithGoogleMetadata = Omit<
  GeneratedTables["books"],
  "Row" | "Insert" | "Update"
> & {
  Row: Omit<GeneratedTables["books"]["Row"], keyof BookGoogleMetadataColumns> &
    BookGoogleMetadataColumns;
  Insert: Omit<
    GeneratedTables["books"]["Insert"],
    keyof BookGoogleMetadataColumns
  > &
    Partial<BookGoogleMetadataColumns>;
  Update: Omit<
    GeneratedTables["books"]["Update"],
    keyof BookGoogleMetadataColumns
  > &
    Partial<BookGoogleMetadataColumns>;
};

type GoogleBooksConnectionsTable = {
  Row: {
    user_id: string;
    access_token: string;
    refresh_token: string | null;
    expires_at: string;
    scope: string;
    last_synced_at: string | null;
    created_at: string;
    updated_at: string;
  };
  ComputedFields: never;
  Insert: {
    user_id: string;
    access_token: string;
    refresh_token?: string | null;
    expires_at: string;
    scope?: string;
    last_synced_at?: string | null;
    created_at?: string;
    updated_at?: string;
  };
  Update: {
    user_id?: string;
    access_token?: string;
    refresh_token?: string | null;
    expires_at?: string;
    scope?: string;
    last_synced_at?: string | null;
    created_at?: string;
    updated_at?: string;
  };
  Relationships: [];
};

export interface Database extends Omit<GeneratedDatabase, "public"> {
  public: Omit<GeneratedPublicSchema, "Tables" | "Functions"> & {
    Tables: Omit<
      GeneratedTables,
      | "books"
      | "tasks"
      | "study_sessions"
      | "user_settings"
      | "google_books_connections"
    > & {
      books: BooksTableWithGoogleMetadata;
      google_books_connections: GoogleBooksConnectionsTable;
      tasks: NarrowTable<
        GeneratedTables["tasks"],
        {
          priority: TaskPriority;
          status: TaskStatus;
        }
      >;
      study_sessions: NarrowTable<
        GeneratedTables["study_sessions"],
        {
          session_type: SessionType;
        }
      >;
      user_settings: NarrowTable<
        GeneratedTables["user_settings"],
        {
          theme: ThemePreference;
        }
      >;
    };
    Functions: Omit<GeneratedFunctions, "list_journal_sessions_page"> & {
      list_journal_sessions_page: Omit<
        GeneratedFunctions["list_journal_sessions_page"],
        "Args"
      > & {
        Args: Omit<
          GeneratedFunctions["list_journal_sessions_page"]["Args"],
          "p_subject_id"
        > & {
          p_subject_id?: string | null;
        };
      };
    };
  };
}

export type SubjectGroup = Database["public"]["Tables"]["subject_groups"]["Row"];
export type Subject = Database["public"]["Tables"]["subjects"]["Row"];
export type Task = Database["public"]["Tables"]["tasks"]["Row"];
export type StudySession = Database["public"]["Tables"]["study_sessions"]["Row"];
export type Book = Database["public"]["Tables"]["books"]["Row"];
export type UserSettings = Database["public"]["Tables"]["user_settings"]["Row"];
export type GoogleBooksConnection =
  Database["public"]["Tables"]["google_books_connections"]["Row"];
