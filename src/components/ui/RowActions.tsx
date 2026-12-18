import { Pencil, Trash2 } from "lucide-react";
import { IconButton } from "./primitives";

/** Edit and delete buttons at the end of a table row. Clicks do not reach the row. */
export function RowActions({
  onEdit,
  onDelete,
  editLabel = "Sửa",
  deleteLabel = "Xóa",
}: {
  onEdit?: () => void;
  onDelete?: () => void;
  editLabel?: string;
  deleteLabel?: string;
}) {
  return (
    <div className="flex justify-end gap-0.5" onClick={(e) => e.stopPropagation()}>
      {onEdit ? (
        <IconButton label={editLabel} onClick={onEdit}>
          <Pencil size={14} />
        </IconButton>
      ) : null}
      {onDelete ? (
        <IconButton label={deleteLabel} onClick={onDelete} className="hover:text-danger">
          <Trash2 size={14} />
        </IconButton>
      ) : null}
    </div>
  );
}
