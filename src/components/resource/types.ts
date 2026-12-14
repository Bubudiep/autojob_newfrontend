import type { ReactNode } from "react";

import type { ListParams, ResourceClient } from "@/api";

export type Option = { value: string; label: string };
/** `params`: query gửi lên API thay cho `?<tên filter>=<value>` (khi 1 lựa chọn ứng với nhiều field) */
export type FilterOption = Option & { params?: ListParams };

export type Column<T> = {
  key: string;
  header: string;
  render?: (row: T) => ReactNode;
  className?: string;
  /** field dùng cho ?ordering= (mặc định = key) */
  sortField?: string;
  sortable?: boolean;
};

export type FieldType = "text" | "number" | "money" | "date" | "textarea" | "select" | "checkbox" | "relation" | "email" | "password";

export type FormField = {
  name: string;
  label: string;
  type?: FieldType;
  options?: Option[];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  resource?: ResourceClient<any>;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  optionLabel?: (row: any) => string;
  relationParams?: ListParams;
  required?: boolean;
  /** chiếm cả 2 cột */
  wide?: boolean;
  hint?: string;
  placeholder?: string;
  /** gợi ý cho ô text (datalist) — vẫn nhập tự do được */
  suggestions?: string[];
  /** chỉ hiện khi tạo mới / khi sửa */
  only?: "create" | "edit";
};

export type FilterDef =
  | { name: string; label: string; options: FilterOption[] }
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  | { name: string; label: string; resource: ResourceClient<any>; optionLabel?: (row: any) => string };
