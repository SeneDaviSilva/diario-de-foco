"use client";

import * as React from "react";
import {
  Download,
  FileJson,
  FileSpreadsheet,
  FileText,
  Loader2,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { listStudySessions } from "@/features/journal/services/journal-service";
import { listSubjects } from "@/features/subjects/services/subjects-service";
import { listTasks } from "@/features/tasks/services/tasks-service";
import { getLocalDateKey } from "@/lib/date";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { formatSupabaseError } from "@/lib/supabase/errors";
import {
  buildBackupJson,
  buildSessionsCsv,
  triggerFileDownload,
} from "../domain/exporters";
import { buildObsidianAllDaysMarkdown } from "../domain/obsidian-exporter";
import { getFullUserSettings } from "../services/settings-service";

export function DataExportCard() {
  const [exporting, setExporting] = React.useState<
    "csv" | "json" | "obsidian" | null
  >(null);

  const handleExport = async (format: "csv" | "json" | "obsidian") => {
    if (!isSupabaseConfigured()) {
      toast.error("Configure o Supabase para exportar seus dados.");
      return;
    }

    setExporting(format);
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        toast.error("Faça login para exportar seus dados.");
        return;
      }

      const [sessions, subjects, tasks, settings] = await Promise.all([
        listStudySessions(supabase),
        listSubjects(supabase),
        listTasks(supabase),
        getFullUserSettings(supabase, user.id),
      ]);

      const todayKey = getLocalDateKey(new Date());

      if (format === "csv") {
        const subjectMap = new Map(subjects.map((item) => [item.id, item]));
        const taskMap = new Map(tasks.map((item) => [item.id, item]));
        const csv = buildSessionsCsv(sessions, subjectMap, taskMap);
        triggerFileDownload(
          csv,
          `diario-de-foco-sessoes-${todayKey}.csv`,
          "text/csv;charset=utf-8;",
        );
        toast.success(`CSV exportado com ${sessions.length} sessões.`);
      } else if (format === "obsidian") {
        const subjectMap = new Map(subjects.map((item) => [item.id, item]));
        const taskMap = new Map(tasks.map((item) => [item.id, item]));
        const markdown = buildObsidianAllDaysMarkdown({
          sessions,
          subjectMap,
          taskMap,
          exportedAt: new Date().toISOString(),
        });
        triggerFileDownload(
          markdown,
          `diario-de-foco-obsidian-${todayKey}.md`,
          "text/markdown;charset=utf-8;",
        );
        toast.success(
          "Markdown compatível com Obsidian exportado com sucesso!",
        );
      } else {
        const json = buildBackupJson({
          exportedAt: new Date().toISOString(),
          settings,
          subjects,
          tasks,
          sessions,
        });
        triggerFileDownload(
          json,
          `diario-de-foco-backup-${todayKey}.json`,
          "application/json;charset=utf-8;",
        );
        toast.success("Backup completo em JSON exportado.");
      }
    } catch (err) {
      console.error("[export]", err);
      toast.error(
        formatSupabaseError(err, "Não foi possível exportar seus dados."),
      );
    } finally {
      setExporting(null);
    }
  };

  return (
    <Card>
      <CardHeader className="space-y-1">
        <CardTitle className="flex items-center gap-2">
          <Download className="size-4 text-focus-strong" aria-hidden="true" />
          Exportação de dados
        </CardTitle>
        <CardDescription>
          Baixe seu histórico em CSV (Excel), JSON (backup completo) ou Markdown pronto para o seu cofre do Obsidian.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-wrap gap-3">
        <Button
          type="button"
          variant="outline"
          disabled={exporting !== null}
          onClick={() => void handleExport("csv")}
        >
          {exporting === "csv" ? (
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          ) : (
            <FileSpreadsheet className="size-4" aria-hidden="true" />
          )}
          Exportar sessões (CSV)
        </Button>

        <Button
          type="button"
          variant="outline"
          disabled={exporting !== null}
          onClick={() => void handleExport("obsidian")}
        >
          {exporting === "obsidian" ? (
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          ) : (
            <FileText className="size-4" aria-hidden="true" />
          )}
          Exportar para Obsidian (.md)
        </Button>

        <Button
          type="button"
          variant="outline"
          disabled={exporting !== null}
          onClick={() => void handleExport("json")}
        >
          {exporting === "json" ? (
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          ) : (
            <FileJson className="size-4" aria-hidden="true" />
          )}
          Exportar backup completo (JSON)
        </Button>
      </CardContent>
    </Card>
  );
}
