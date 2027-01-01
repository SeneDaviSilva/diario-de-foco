import { describe, expect, it, vi } from "vitest";
import { deleteSubject } from "./subjects-service";

describe("deleteSubject", () => {
  it("calls delete_subject_atomic RPC with p_delete_sessions = false by default", async () => {
    const rpc = vi.fn().mockResolvedValue({ data: null, error: null });
    await deleteSubject({ rpc } as never, "sub-1");

    expect(rpc).toHaveBeenCalledTimes(1);
    expect(rpc).toHaveBeenCalledWith("delete_subject_atomic", {
      p_subject_id: "sub-1",
      p_delete_sessions: false,
    });
  });

  it("passes p_delete_sessions = true when requested", async () => {
    const rpc = vi.fn().mockResolvedValue({ data: null, error: null });
    await deleteSubject({ rpc } as never, "sub-2", { deleteSessions: true });

    expect(rpc).toHaveBeenCalledWith("delete_subject_atomic", {
      p_subject_id: "sub-2",
      p_delete_sessions: true,
    });
  });

  it("propagates errors returned by the RPC", async () => {
    const rpcError = {
      code: "PGRST202",
      message: "Could not find the function public.delete_subject_atomic",
    };
    const rpc = vi.fn().mockResolvedValue({ data: null, error: rpcError });

    await expect(deleteSubject({ rpc } as never, "sub-3")).rejects.toBe(
      rpcError,
    );
  });
});
