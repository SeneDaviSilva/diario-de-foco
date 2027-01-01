import { describe, expect, it, vi } from "vitest";
import {
  applySubjectGroupPositions,
  applySubjectOrderUpdates,
  createSubjectGroup,
  deleteSubject,
} from "./subjects-service";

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

describe("atomic reorder and group creation RPCs", () => {
  it("applySubjectOrderUpdates skips empty array and calls reorder_subjects_atomic", async () => {
    const rpc = vi.fn().mockResolvedValue({ data: null, error: null });
    await applySubjectOrderUpdates({ rpc } as never, []);
    expect(rpc).not.toHaveBeenCalled();

    const updates = [{ id: "s-1", group_id: "g-1", position: 0 }];
    await applySubjectOrderUpdates({ rpc } as never, updates);
    expect(rpc).toHaveBeenCalledWith("reorder_subjects_atomic", {
      p_updates: updates,
    });
  });

  it("applySubjectGroupPositions skips empty array and calls reorder_subject_groups_atomic", async () => {
    const rpc = vi.fn().mockResolvedValue({ data: null, error: null });
    await applySubjectGroupPositions({ rpc } as never, []);
    expect(rpc).not.toHaveBeenCalled();

    const updates = [
      { id: "g-2", position: 0 },
      { id: "g-1", position: 1 },
    ];
    await applySubjectGroupPositions({ rpc } as never, updates);
    expect(rpc).toHaveBeenCalledWith("reorder_subject_groups_atomic", {
      p_updates: updates,
    });
  });

  it("createSubjectGroup calls create_subject_group_with_subjects and returns the created group", async () => {
    const createdGroup = {
      id: "g-new",
      user_id: "u-1",
      name: "Back-End",
      position: 2,
      created_at: "2027-01-01T20:00:00.000Z",
      updated_at: "2027-01-01T20:00:00.000Z",
    };
    const rpc = vi.fn().mockResolvedValue({ data: createdGroup, error: null });

    const result = await createSubjectGroup({ rpc } as never, "  Back-End  ", 2, [
      "s-1",
      "s-2",
    ]);

    expect(rpc).toHaveBeenCalledWith("create_subject_group_with_subjects", {
      p_name: "Back-End",
      p_position: 2,
      p_subject_ids: ["s-1", "s-2"],
    });
    expect(result).toEqual(createdGroup);
  });

  it("createSubjectGroup propagates RPC errors", async () => {
    const rpcError = {
      code: "PGRST202",
      message:
        "Could not find the function public.create_subject_group_with_subjects",
    };
    const rpc = vi.fn().mockResolvedValue({ data: null, error: rpcError });

    await expect(
      createSubjectGroup({ rpc } as never, "Idiomas", 0),
    ).rejects.toBe(rpcError);
  });
});
