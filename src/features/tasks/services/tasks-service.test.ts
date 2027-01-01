import { describe, expect, it, vi } from "vitest";
import { applyTaskPositionUpdates } from "./tasks-service";

describe("applyTaskPositionUpdates", () => {
  it("skips RPC when updates array is empty", async () => {
    const rpc = vi.fn();
    await applyTaskPositionUpdates({ rpc } as never, []);
    expect(rpc).not.toHaveBeenCalled();
  });

  it("calls reorder_tasks_atomic RPC with the batch payload", async () => {
    const rpc = vi.fn().mockResolvedValue({ data: null, error: null });
    const updates = [
      {
        id: "t-1",
        status: "in_progress" as const,
        position: 0,
        completed_at: null,
      },
      {
        id: "t-2",
        status: "completed" as const,
        position: 0,
        completed_at: "2027-01-01T20:00:00.000Z",
      },
    ];

    await applyTaskPositionUpdates({ rpc } as never, updates);

    expect(rpc).toHaveBeenCalledTimes(1);
    expect(rpc).toHaveBeenCalledWith("reorder_tasks_atomic", {
      p_updates: updates,
    });
  });

  it("propagates errors returned by the RPC", async () => {
    const rpcError = {
      code: "PGRST202",
      message: "Could not find the function public.reorder_tasks_atomic",
    };
    const rpc = vi.fn().mockResolvedValue({ data: null, error: rpcError });

    await expect(
      applyTaskPositionUpdates({ rpc } as never, [
        { id: "t-1", status: "pending", position: 0, completed_at: null },
      ]),
    ).rejects.toBe(rpcError);
  });
});
