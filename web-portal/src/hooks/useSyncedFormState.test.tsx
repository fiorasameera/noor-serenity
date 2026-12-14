import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useForm } from "react-hook-form";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ToastViewport } from "../components/ToastViewport";
import { useSyncedFormState } from "../hooks/useSyncedFormState";
import { showToast, useToastStore } from "../store/useToastStore";

afterEach(() => {
  cleanup();
  useToastStore.getState().clearAll();
});

function TestSyncedForm({
  snapshotKey,
  remoteTitle,
}: {
  snapshotKey: string;
  remoteTitle: string;
}) {
  const { register, reset, formState } = useForm<{ title: string }>({
    defaultValues: { title: remoteTitle },
  });

  const { remoteUpdatedWhileDirty, markSelfSaved, reloadFromRemote } = useSyncedFormState({
    snapshotKey,
    values: { title: remoteTitle },
    isDirty: formState.isDirty,
    reset,
  });

  return (
    <div>
      <input aria-label="Judul" {...register("title")} />
      <button type="button" onClick={markSelfSaved}>
        Tandai Simpan
      </button>
      {remoteUpdatedWhileDirty ? (
        <div>
          <span>Data berubah di server</span>
          <button type="button" onClick={reloadFromRemote}>
            Muat Ulang
          </button>
        </div>
      ) : null}
    </div>
  );
}

describe("useSyncedFormState & ToastViewport", () => {
  it("preserves dirty form edits when remote snapshot updates and allows explicit reload", () => {
    const { rerender } = render(<TestSyncedForm snapshotKey="v1" remoteTitle="Awal" />);
    const input = screen.getByLabelText("Judul") as HTMLInputElement;
    expect(input.value).toBe("Awal");

    // Clean form updates automatically when remote changes
    rerender(<TestSyncedForm snapshotKey="v2" remoteTitle="Dari Server" />);
    expect(input.value).toBe("Dari Server");

    // User makes form dirty
    fireEvent.change(input, { target: { value: "Ketikan Pengguna" } });
    expect(input.value).toBe("Ketikan Pengguna");

    // Another admin updates server -> dirty input MUST NOT be overwritten
    rerender(<TestSyncedForm snapshotKey="v3" remoteTitle="Update Admin Lain" />);
    expect(input.value).toBe("Ketikan Pengguna");
    expect(screen.getByText("Data berubah di server")).toBeTruthy();

    // User clicks Muat Ulang -> adopts latest server value
    fireEvent.click(screen.getByRole("button", { name: "Muat Ulang" }));
    expect(input.value).toBe("Update Admin Lain");
    expect(screen.queryByText("Data berubah di server")).toBeNull();
  });

  it("renders ToastViewport with action button (Urungkan) and dismisses properly", async () => {
    const undoFn = vi.fn();
    render(<ToastViewport />);

    act(() => {
      showToast.success("Data tersimpan", { label: "Urungkan", onClick: undoFn });
    });

    expect(screen.getByText("Data tersimpan")).toBeTruthy();
    const undoBtn = screen.getByRole("button", { name: "Urungkan" });
    await act(async () => {
      fireEvent.click(undoBtn);
    });
    expect(undoFn).toHaveBeenCalledTimes(1);
    expect(useToastStore.getState().toasts).toHaveLength(0);
    await waitFor(() => expect(screen.queryByText("Data tersimpan")).toBeNull());
  });
});
