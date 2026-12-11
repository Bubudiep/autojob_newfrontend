/**
 * Factory tạo client REST chuẩn cho 1 resource backend (/api/<key>/) + React Query hooks.
 * Query key luôn bắt đầu bằng `key` → socket nhận "<key>.updated" chỉ cần invalidate [key].
 */
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
  type UseQueryOptions,
} from "@tanstack/react-query";

import { http, type Query } from "./http";
import type { ID, Paginated } from "./types";

export type ListParams = Query & { page?: number; page_size?: number; search?: string; ordering?: string };

export type ResourceClient<T> = {
  key: string;
  list: (params?: ListParams) => Promise<Paginated<T>>;
  all: (params?: ListParams) => Promise<T[]>;
  get: (id: ID) => Promise<T>;
  create: (data: Partial<T> | FormData) => Promise<T>;
  update: (id: ID, data: Partial<T> | FormData) => Promise<T>;
  remove: (id: ID) => Promise<void>;
};

export function createResource<T extends { id: ID }>(key: string, basePath = `/api/${key}/`): ResourceClient<T> {
  const list = (params?: ListParams) => http<Paginated<T>>(basePath, { query: params });
  return {
    key,
    list,
    /** Lấy hết các trang (dùng cho dropdown / báo cáo nhỏ). */
    async all(params) {
      const out: T[] = [];
      for (let page = 1; page < 50; page++) {
        const res = await list({ page_size: 500, ...params, page });
        out.push(...res.results);
        if (!res.next) break;
      }
      return out;
    },
    get: (id) => http<T>(`${basePath}${id}/`),
    create: (data) => http<T>(basePath, { method: "POST", body: data }),
    update: (id, data) => http<T>(`${basePath}${id}/`, { method: "PATCH", body: data }),
    remove: (id) => http<void>(`${basePath}${id}/`, { method: "DELETE" }),
  };
}

// --- Hooks ----------------------------------------------------------------------
type QOpts<R> = Omit<UseQueryOptions<R>, "queryKey" | "queryFn">;

export function useList<T>(res: ResourceClient<T>, params: ListParams = {}, opts?: QOpts<Paginated<T>>) {
  return useQuery({
    queryKey: [res.key, "list", params],
    queryFn: () => res.list(params),
    placeholderData: keepPreviousData,
    ...opts,
  });
}

export function useAll<T>(res: ResourceClient<T>, params: ListParams = {}, opts?: QOpts<T[]>) {
  return useQuery({ queryKey: [res.key, "all", params], queryFn: () => res.all(params), staleTime: 60_000, ...opts });
}

export function useItem<T>(res: ResourceClient<T>, id: ID | null | undefined, opts?: QOpts<T>) {
  return useQuery({
    queryKey: [res.key, "item", id],
    queryFn: () => res.get(id as ID),
    enabled: id !== null && id !== undefined,
    ...opts,
  });
}

export function useSave<T>(res: ResourceClient<T>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id?: ID | null; data: Partial<T> | FormData }) =>
      id ? res.update(id, data) : res.create(data),
    onSuccess: () => qc.invalidateQueries({ queryKey: [res.key] }),
  });
}

export function useRemove<T>(res: ResourceClient<T>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: ID) => res.remove(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: [res.key] }),
  });
}
