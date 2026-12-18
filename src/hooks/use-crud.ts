import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { CrudResource } from "@/api/resources";
import { toast } from "@/stores/toast-store";

/** Query keys of data that changes when a sale, a stock movement or a refund happens. */
export const SALES_KEYS = ["products", "invoices", "stock", "reports", "customers", "tables"];

/**
 * Create, update and delete for one REST resource, with cache refresh and a toast for each.
 * `invalidates` lists other query keys that depend on this resource.
 */
export function useCrudMutations<T, Input>(
  resource: CrudResource<T, Input, object>,
  options: { key: string; noun: string; invalidates?: string[] },
) {
  const qc = useQueryClient();
  const refresh = () => {
    for (const key of [options.key, ...(options.invalidates ?? [])]) {
      void qc.invalidateQueries({ queryKey: [key] });
    }
  };
  const create = useMutation({
    mutationFn: (input: Input) => resource.create(input),
    onSuccess: () => {
      refresh();
      toast.success(`Đã thêm ${options.noun}`);
    },
    onError: toast.error,
  });
  const update = useMutation({
    mutationFn: ({ id, input }: { id: number; input: Input }) => resource.update(id, input),
    onSuccess: () => {
      refresh();
      toast.success(`Đã cập nhật ${options.noun}`);
    },
    onError: toast.error,
  });
  const remove = useMutation({
    mutationFn: (id: number) => resource.remove(id),
    onSuccess: () => {
      refresh();
      toast.success(`Đã xóa ${options.noun}`);
    },
    onError: toast.error,
  });
  return { create, update, remove };
}

/** Saves with create or update depending on whether an id is given. */
export async function saveWith<T, Input>(
  mutations: ReturnType<typeof useCrudMutations<T, Input>>,
  id: number | null,
  input: Input,
): Promise<T> {
  return id === null
    ? mutations.create.mutateAsync(input)
    : mutations.update.mutateAsync({ id, input });
}
