import { useState } from "react";

/**
 * State for a list page's "add/edit" and "delete" dialogs.
 * `editing` is undefined when closed, null when adding, the row when editing.
 */
export function useDialogState<T>() {
  const [editing, setEditing] = useState<T | null | undefined>(undefined);
  const [deleting, setDeleting] = useState<T | null>(null);
  return {
    editing,
    deleting,
    openCreate: () => setEditing(null),
    openEdit: (row: T) => setEditing(row),
    closeForm: () => setEditing(undefined),
    askDelete: (row: T) => setDeleting(row),
    closeDelete: () => setDeleting(null),
    formOpen: editing !== undefined,
  };
}
