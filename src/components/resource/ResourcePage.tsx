import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { LuArrowDown, LuArrowUp, LuChevronLeft, LuChevronRight, LuPencil, LuPlus, LuSearch, LuTrash2 } from "react-icons/lu";

import { useList, useRemove, useSave, type ID, type ListParams, type ResourceClient } from "@/api";
import { Button, Card, EmptyState, ErrorBox, Input, Modal, PageHeader, Select, Spinner } from "@/components/ui";
import { cn } from "@/lib/cn";

import { RelationSelect } from "./RelationSelect";
import { ResourceForm } from "./ResourceForm";
import type { Column, FilterDef, FormField } from "./types";

type Row = { id: ID } & Record<string, unknown>;

export type ResourcePageProps<T extends Row> = {
  title: string;
  description?: string;
  resource: ResourceClient<T>;
  columns: Column<T>[];
  fields?: FormField[];
  filters?: FilterDef[];
  searchable?: boolean;
  searchPlaceholder?: string;
  params?: ListParams;
  defaultOrdering?: string;
  canCreate?: boolean;
  canEdit?: boolean | ((row: T) => boolean);
  canDelete?: boolean | ((row: T) => boolean);
  createLabel?: string;
  createDefaults?: Record<string, unknown>;
  rowActions?: (row: T) => ReactNode;
  onRowClick?: (row: T) => void;
  headerActions?: ReactNode;
  /** Nội dung chèn giữa tiêu đề trang và bảng (thẻ thống kê…) */
  top?: ReactNode;
  emptyText?: string;
  formSize?: "md" | "lg" | "xl";
  /** Không bọc PageHeader (dùng làm tab trong trang khác) */
  embedded?: boolean;
};

const MIN_PAGE_SIZE = 10;
const ROW_H = 33; // chiều cao ước lượng 1 dòng trước khi đo được
const estimatePageSize = () =>
  typeof window === "undefined" ? MIN_PAGE_SIZE : Math.max(MIN_PAGE_SIZE, Math.floor((window.innerHeight - 260) / ROW_H));
const allow = <T,>(v: boolean | ((row: T) => boolean) | undefined, row: T) => (typeof v === "function" ? v(row) : !!v);

export function ResourcePage<T extends Row>(props: ResourcePageProps<T>) {
  const {
    title, description, resource, columns, fields, filters = [], searchable = true, searchPlaceholder = "Tìm kiếm…",
    params: baseParams, defaultOrdering = "-created_at", canCreate, canEdit, canDelete, createLabel = "Thêm mới",
    createDefaults, rowActions, onRowClick, headerActions, top, emptyText = "Chưa có dữ liệu", formSize = "lg", embedded,
  } = props;

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  const [ordering, setOrdering] = useState(defaultOrdering);
  const [filterValues, setFilterValues] = useState<Record<string, string>>({});
  const [editing, setEditing] = useState<T | "new" | null>(null);
  const [pageSize, setPageSize] = useState(estimatePageSize);
  const cardRef = useRef<HTMLDivElement>(null);
  const pageSizeRef = useRef(pageSize);
  pageSizeRef.current = pageSize;

  useEffect(() => {
    const t = setTimeout(() => setDebounced(search), 300);
    return () => clearTimeout(t);
  }, [search]);
  useEffect(() => setPage(1), [debounced, filterValues, ordering, pageSize]);

  const params: ListParams = { ...baseParams, ...filterValues, page, page_size: pageSize, ordering, search: debounced };
  const list = useList(resource, params);
  const save = useSave(resource);
  const remove = useRemove(resource);

  const totalPages = Math.max(1, Math.ceil((list.data?.count ?? 0) / pageSize));
  const rowCount = list.data?.results.length ?? 0;

  /** Số dòng / trang = vừa khít phần màn hình còn lại dưới bảng (tối thiểu MIN_PAGE_SIZE). */
  const fitPageSize = useCallback(() => {
    const card = cardRef.current;
    if (!card) return;
    const tbody = card.querySelector("tbody");
    if (!tbody || rowCount === 0) return; // chưa có dòng thật → giữ ước lượng ban đầu
    const rowH = Math.max(tbody.getBoundingClientRect().height / rowCount, 24);
    const main = card.closest("main");
    const bottomPad = main ? parseFloat(getComputedStyle(main).paddingBottom) || 0 : 20;
    // Đo thẳng đáy thẻ bảng (gồm thead, pager, viền, thanh cuộn ngang…) rồi quy đổi phần dư/thiếu ra số dòng.
    // Nếu trang chưa đầy (ít dòng hơn pageSize) thì cộng phần dòng còn thiếu để ra đáy "khi đầy".
    const bottom = card.getBoundingClientRect().bottom + window.scrollY + (pageSizeRef.current - rowCount) * rowH;
    const room = window.innerHeight - bottomPad - bottom;
    const next = Math.max(MIN_PAGE_SIZE, pageSizeRef.current + Math.floor(room / rowH));
    setPageSize((cur) => (cur === next ? cur : next));
  }, [rowCount]);

  // đo lại khi có dữ liệu lần đầu (biết chiều cao dòng thật) và khi đổi kích thước cửa sổ
  const measured = rowCount > 0;
  useEffect(() => {
    fitPageSize();
    let t: ReturnType<typeof setTimeout>;
    const onResize = () => {
      clearTimeout(t);
      t = setTimeout(fitPageSize, 200);
    };
    window.addEventListener("resize", onResize);
    return () => {
      clearTimeout(t);
      window.removeEventListener("resize", onResize);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [measured]);
  const showActions = !!fields && (canEdit || canDelete) || !!rowActions;
  const initial = useMemo(
    () => (editing === "new" ? { ...createDefaults } : ((editing ?? {}) as Record<string, unknown>)),
    [editing, createDefaults],
  );

  function toggleSort(col: Column<T>) {
    const f = col.sortField ?? col.key;
    setOrdering((o) => (o === f ? `-${f}` : f));
  }

  const content = (
    <>
      {(searchable || filters.length > 0 || (embedded && fields && canCreate)) && (
        <div data-ui="FilterBar" className="mb-3 flex flex-wrap items-center gap-2 sm:flex-nowrap">
          {embedded && fields && canCreate && (
            <Button icon={<LuPlus />} onClick={() => setEditing("new")} className="order-last sm:ml-auto">
              {createLabel}
            </Button>
          )}
          {searchable && (
            <div className="relative w-full sm:w-auto sm:min-w-48 sm:max-w-sm sm:flex-1">
              <LuSearch className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-slate-400" />
              <Input className="pl-8" placeholder={searchPlaceholder} value={search} onChange={(e) => setSearch(e.target.value)} />
            </div>
          )}
          {filters.map((f) =>
            "options" in f ? (
              <Select
                key={f.name}
                className="min-w-0 flex-1 sm:w-40 sm:flex-none"
                value={filterValues[f.name] ?? ""}
                onChange={(e) => setFilterValues((s) => ({ ...s, [f.name]: e.target.value }))}
              >
                <option value="">{f.label}: tất cả</option>
                {f.options.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </Select>
            ) : (
              <RelationSelect
                key={f.name}
                className="min-w-0 flex-1 sm:w-44 sm:flex-none"
                resource={f.resource}
                optionLabel={f.optionLabel}
                value={filterValues[f.name] ?? ""}
                placeholder={`${f.label}: tất cả`}
                onChange={(v) => setFilterValues((s) => ({ ...s, [f.name]: v }))}
              />
            ),
          )}
        </div>
      )}

      <div ref={cardRef}>
      <Card className="overflow-hidden">
        <ErrorBox error={list.error} />
        <div className="overflow-x-auto">
          <table data-ui="ResourceTable" className="w-full text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-left text-xs text-slate-500">
              <tr>
                {columns.map((c) => {
                  const f = c.sortField ?? c.key;
                  return (
                    <th key={c.key} className={cn("px-2.5 py-2 font-semibold", c.className)}>
                      {c.sortable ? (
                        <button className="inline-flex items-center gap-1 hover:text-slate-800" onClick={() => toggleSort(c)}>
                          {c.header}
                          {ordering === f && <LuArrowUp className="size-3" />}
                          {ordering === `-${f}` && <LuArrowDown className="size-3" />}
                        </button>
                      ) : (
                        c.header
                      )}
                    </th>
                  );
                })}
                {showActions && <th className="px-2.5 py-2" />}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e6e8ec]">
              {list.isLoading ? (
                <tr>
                  <td colSpan={columns.length + 1} className="py-10 text-center">
                    <Spinner className="mx-auto" />
                  </td>
                </tr>
              ) : list.data?.results.length ? (
                list.data.results.map((row) => (
                  <tr
                    key={row.id}
                    className={cn("transition-colors hover:bg-slate-50", onRowClick && "cursor-pointer")}
                    onClick={() => onRowClick?.(row)}
                  >
                    {columns.map((c) => (
                      <td key={c.key} data-label={c.header} className={cn("px-2.5 py-1.5 align-middle text-slate-700", c.className)}>
                        {c.render ? c.render(row) : String(row[c.key] ?? "—") || "—"}
                      </td>
                    ))}
                    {showActions && (
                      <td data-ui="RowActions" className="whitespace-nowrap px-2.5 py-1 text-right" onClick={(e) => e.stopPropagation()}>
                        <div className="inline-flex gap-1">
                          {rowActions?.(row)}
                          {fields && allow(canEdit, row) && (
                            <Button size="sm" variant="ghost" icon={<LuPencil />} onClick={() => setEditing(row)}>
                              Sửa
                            </Button>
                          )}
                          {allow(canDelete, row) && (
                            <Button
                              size="sm"
                              variant="ghost"
                              className="text-[#c9372c] hover:bg-[#ffeceb] hover:text-[#ae2e24]"
                              icon={<LuTrash2 />}
                              loading={remove.isPending && remove.variables === row.id}
                              onClick={() => confirm("Xoá bản ghi này? Quản trị vẫn khôi phục được trong mục Đã xoá.") && remove.mutate(row.id)}
                            />
                          )}
                        </div>
                      </td>
                    )}
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={columns.length + 1}>
                    <EmptyState title={emptyText} />
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <div data-ui="Pager" className="flex items-center justify-between border-t border-slate-200 px-2.5 py-1.5 text-xs text-slate-500 mobile:px-3 mobile:py-2">
          <span>
            {list.data?.count ?? 0} bản ghi {list.isFetching && !list.isLoading && "· đang cập nhật…"}
          </span>
          <div className="flex items-center gap-1">
            <Button size="sm" variant="ghost" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} icon={<LuChevronLeft />} />
            <span className="tabular-nums">
              {page} / {totalPages}
            </span>
            <Button size="sm" variant="ghost" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)} icon={<LuChevronRight />} />
          </div>
        </div>
      </Card>
      </div>
      {remove.error && <div className="mt-2"><ErrorBox error={remove.error} /></div>}

      {fields && (
        <Modal
          open={editing !== null}
          onClose={() => setEditing(null)}
          title={editing === "new" ? createLabel : `Sửa ${title.toLowerCase()}`}
          size={formSize}
          footer={
            <>
              <Button variant="secondary" onClick={() => setEditing(null)}>
                Huỷ
              </Button>
              <Button type="submit" form="resource-form" loading={save.isPending}>
                Lưu
              </Button>
            </>
          }
        >
          <ResourceForm
            id="resource-form"
            fields={fields}
            initial={initial}
            isEdit={editing !== "new"}
            onSubmit={async (payload) => {
              await save.mutateAsync({ id: editing === "new" ? null : (editing as T).id, data: payload as Partial<T> });
              setEditing(null);
            }}
          />
        </Modal>
      )}
    </>
  );

  if (embedded) return content;
  return (
    <div>
      <PageHeader
        title={title}
        description={description}
        actions={
          <>
            {headerActions}
            {fields && canCreate && (
              <Button icon={<LuPlus />} onClick={() => setEditing("new")}>
                {createLabel}
              </Button>
            )}
          </>
        }
      />
      {top}
      {content}
    </div>
  );
}
