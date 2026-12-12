"use client";

import { useState } from "react";
import { Trash2 } from "lucide-react";
import {
  AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter,
  AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

export function DeleteStudioDraft({ kind, id, title, code, version, disabled, onDeleted }: {
  kind: "course" | "programme"; id: number; title: string; code: string; version: number;
  disabled?: boolean; onDeleted: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function remove() {
    setBusy(true);
    setError("");
    try {
      const response = await fetch(kind === "course" ? "/api/courses" : "/api/programmes", {
        method: "DELETE", headers: { "content-type": "application/json" },
        body: JSON.stringify({ id, expectedVersion: version }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "The draft could not be deleted.");
      setOpen(false);
      onDeleted();
    } catch (err) {
      setError(err instanceof Error ? err.message : "The draft could not be deleted.");
    } finally { setBusy(false); }
  }

  return <AlertDialog open={open} onOpenChange={value => { if (!busy) { setOpen(value); setError(""); } }}>
    <AlertDialogTrigger asChild>
      <button type="button" className="studio-delete-draft" disabled={disabled}><Trash2 size={15} aria-hidden="true" /> Delete draft</button>
    </AlertDialogTrigger>
    <AlertDialogContent onEscapeKeyDown={event => { if (busy) event.preventDefault(); }}>
      <AlertDialogHeader>
        <AlertDialogTitle>Delete {kind} draft?</AlertDialogTitle>
        <AlertDialogDescription><strong>{title}</strong> ({code}) will be permanently removed from your saved drafts. Published versions and learner records are preserved.</AlertDialogDescription>
      </AlertDialogHeader>
      {error && <p className="studio-delete-error" role="alert">{error}</p>}
      <AlertDialogFooter>
        <AlertDialogCancel disabled={busy}>Keep draft</AlertDialogCancel>
        <button type="button" className="studio-delete-confirm" disabled={busy} onClick={() => void remove()}>{busy ? "Deleting…" : "Delete permanently"}</button>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>;
}
