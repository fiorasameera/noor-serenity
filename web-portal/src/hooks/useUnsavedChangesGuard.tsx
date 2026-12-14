import { useContext, useEffect } from "react";
import { UNSAFE_DataRouterContext, useBlocker } from "react-router";
import { ConfirmDialog } from "../components/StateViews";

function DataRouterBlockerDialog({ when }: { when: boolean }) {
  const blocker = useBlocker(when);

  if (blocker.state !== "blocked") return null;

  return (
    <ConfirmDialog
      open
      title="Perubahan Belum Disimpan"
      description="Anda memiliki perubahan pada halaman ini yang belum disimpan. Jika pindah sekarang, perubahan tersebut akan hilang."
      confirmLabel="Tinggalkan Halaman"
      cancelLabel="Tetap di Halaman Ini"
      danger
      onConfirm={() => blocker.proceed()}
      onCancel={() => blocker.reset()}
    />
  );
}

export function UnsavedChangesPrompt({ when }: { when: boolean }) {
  const dataRouterCtx = useContext(UNSAFE_DataRouterContext);

  useEffect(() => {
    if (!when) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [when]);

  if (!dataRouterCtx) return null;
  return <DataRouterBlockerDialog when={when} />;
}
