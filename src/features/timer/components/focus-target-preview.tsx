"use client";

import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import type { Subject, Task } from "@/types/database";

interface LoadedTarget {
  taskId: string | null;
  subjectId: string | null;
  task: Task | null;
  subject: Subject | null;
}

export function FocusTargetPreview() {
  const searchParams = useSearchParams();
  const taskId = searchParams.get("tarefa");
  const subjectId = searchParams.get("materia");
  const configured = isSupabaseConfigured();

  const [loaded, setLoaded] = React.useState<LoadedTarget | null>(null);

  React.useEffect(() => {
    if (!configured || (!taskId && !subjectId)) {
      return;
    }

    let active = true;
    const supabase = createClient();

    async function load() {
      let task: Task | null = null;
      let subject: Subject | null = null;

      if (taskId) {
        const { data } = await supabase
          .from("tasks")
          .select("*")
          .eq("id", taskId)
          .is("deleted_at", null)
          .maybeSingle();
        task = data;
      }

      const resolvedSubjectId = task?.subject_id ?? subjectId;
      if (resolvedSubjectId) {
        const { data } = await supabase
          .from("subjects")
          .select("*")
          .eq("id", resolvedSubjectId)
          .maybeSingle();
        subject = data;
      }

      if (!active) return;
      setLoaded({ taskId, subjectId, task, subject });
    }

    void load();

    return () => {
      active = false;
    };
  }, [configured, taskId, subjectId]);

  const currentMatch =
    loaded && loaded.taskId === taskId && loaded.subjectId === subjectId
      ? loaded
      : null;

  if (!taskId && !subjectId) {
    return (
      <div className="w-full max-w-sm rounded-xl border border-dashed border-border bg-card/80 px-4 py-3 text-center">
        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
          Estudando agora
        </p>
        <p className="mt-1 text-sm text-foreground">
          Escolha uma tarefa para iniciar vinculada
        </p>
        <Link
          href="/tarefas"
          className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-focus-strong underline-offset-4 hover:underline"
        >
          Ir para tarefas
          <ArrowRight className="size-3" aria-hidden="true" />
        </Link>
      </div>
    );
  }

  return (
    <div className="w-full max-w-sm rounded-xl border border-border bg-card px-4 py-3 text-center shadow-[0_1px_2px_rgba(30,34,48,0.04)]">
      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
        Estudando agora
      </p>
      {currentMatch ? (
        <div className="mt-1.5 space-y-1">
          {currentMatch.subject ? (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface-subtle px-2.5 py-0.5 text-xs font-medium text-foreground">
              <span
                className="size-2 rounded-full"
                style={{ backgroundColor: currentMatch.subject.color }}
                aria-hidden="true"
              />
              {currentMatch.subject.name}
            </span>
          ) : null}
          <p className="text-sm font-semibold text-foreground">
            {currentMatch.task?.title ?? "Tarefa vinculada não encontrada"}
          </p>
        </div>
      ) : (
        <p className="mt-1 text-sm text-muted-foreground">
          Carregando tarefa selecionada...
        </p>
      )}
      <Link
        href="/tarefas"
        className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
      >
        Trocar tarefa
      </Link>
    </div>
  );
}
