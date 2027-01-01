"use client";

import * as React from "react";
import { useQueryClient } from "@tanstack/react-query";
import type { User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";

interface UseCurrentUserResult {
  user: User | null;
  loading: boolean;
  configured: boolean;
  signOut: () => Promise<void>;
}

export function useCurrentUser(): UseCurrentUserResult {
  const configured = isSupabaseConfigured();
  const queryClient = useQueryClient();
  const [user, setUser] = React.useState<User | null>(null);
  const [loading, setLoading] = React.useState<boolean>(configured);

  React.useEffect(() => {
    if (!configured) {
      return;
    }

    const supabase = createClient();
    let active = true;

    supabase.auth
      .getUser()
      .then(({ data }) => {
        if (!active) return;
        setUser(data.user ?? null);
        setLoading(false);
      })
      .catch(() => {
        if (!active) return;
        setUser(null);
        setLoading(false);
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (!active) return;
      if (event === "SIGNED_OUT") {
        queryClient.clear();
      }
      setUser(session?.user ?? null);
      setLoading(false);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [configured, queryClient]);

  const signOut = React.useCallback(async () => {
    if (!configured) {
      queryClient.clear();
      return;
    }

    const supabase = createClient();
    await supabase.auth.signOut();
    queryClient.clear();
  }, [configured, queryClient]);

  return {
    user,
    loading,
    configured,
    signOut,
  };
}
