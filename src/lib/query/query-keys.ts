export interface JournalQueryFilters {
  subjectId: string;
  period: string;
  rating: string;
  query: string;
}

export const queryKeys = {
  subjects: {
    all: ["subjects"] as const,
  },
  subjectGroups: {
    all: ["subject-groups"] as const,
  },
  tasks: {
    all: ["tasks"] as const,
  },
  studySessions: {
    all: ["study-sessions"] as const,
  },
  dashboard: {
    all: ["dashboard-summary"] as const,
    summary: (timeZone: string) => ["dashboard-summary", timeZone] as const,
  },
  journal: {
    all: ["journal-sessions"] as const,
    list: (filters: JournalQueryFilters, timeZone: string) =>
      ["journal-sessions", filters, timeZone] as const,
  },
  userSettings: {
    all: ["user-settings"] as const,
  },
};
