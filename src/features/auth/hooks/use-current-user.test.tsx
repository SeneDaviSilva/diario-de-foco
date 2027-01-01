import * as React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { queryKeys } from "@/lib/query/query-keys";
import { useCurrentUser } from "./use-current-user";

const signOutMock = vi.fn().mockResolvedValue({ error: null });
let authListener: ((event: string, session: unknown) => void) | null = null;

vi.mock("@/lib/supabase/env", () => ({
  isSupabaseConfigured: () => true,
}));

vi.mock("@/lib/supabase/client", () => ({
  createClient: () => ({
    auth: {
      getUser: vi.fn().mockResolvedValue({
        data: { user: { id: "u-1", email: "user@example.com" } },
      }),
      signOut: () => signOutMock(),
      onAuthStateChange: (cb: (event: string, session: unknown) => void) => {
        authListener = cb;
        return {
          data: {
            subscription: {
              unsubscribe: vi.fn(),
            },
          },
        };
      },
    },
  }),
}));

function createWrapper() {
  const queryClient = new QueryClient();
  queryClient.setQueryData(queryKeys.tasks.all, [{ id: "t-1" }]);
  queryClient.setQueryData(queryKeys.subjects.all, [{ id: "s-1" }]);

  function Wrapper({ children }: { children: React.ReactNode }) {
    return (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    );
  }

  return { Wrapper, queryClient };
}

describe("useCurrentUser cache clearing", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    authListener = null;
  });

  it("clears the TanStack Query cache on signOut()", async () => {
    const { Wrapper, queryClient } = createWrapper();
    const { result } = renderHook(() => useCurrentUser(), { wrapper: Wrapper });

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(queryClient.getQueryData(queryKeys.tasks.all)).toHaveLength(1);

    await act(async () => {
      await result.current.signOut();
    });

    expect(signOutMock).toHaveBeenCalledTimes(1);
    expect(queryClient.getQueryData(queryKeys.tasks.all)).toBeUndefined();
    expect(queryClient.getQueryData(queryKeys.subjects.all)).toBeUndefined();
  });

  it("clears the TanStack Query cache on SIGNED_OUT auth event", async () => {
    const { Wrapper, queryClient } = createWrapper();
    const { result } = renderHook(() => useCurrentUser(), { wrapper: Wrapper });

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(authListener).not.toBeNull();

    await act(async () => {
      authListener?.("SIGNED_OUT", null);
    });

    expect(queryClient.getQueryData(queryKeys.tasks.all)).toBeUndefined();
    expect(queryClient.getQueryData(queryKeys.subjects.all)).toBeUndefined();
  });
});
